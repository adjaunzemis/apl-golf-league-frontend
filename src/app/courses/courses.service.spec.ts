import { HttpTestingController } from '@angular/common/http/testing';

import { CoursesService } from './courses.service';
import { api, collect, expectLoadEmits, setupServiceTest } from '../testing/service-testing';

describe('CoursesService', () => {
  let service: CoursesService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(CoursesService)));
  afterEach(() => http.verify());

  it('getCourses: GET courses/ (active only by default) and emit courses with a count', () => {
    const emitted = collect(service.getCoursesUpdateListener());
    service.getCourses();
    http.expectOne(api('courses/?include_inactive=false')).flush([{ id: 1 }, { id: 2 }]);
    expect(emitted).toEqual([{ courses: [{ id: 1 }, { id: 2 }], courseCount: 2 }]);
  });

  it('getCourses(true): include inactive courses', () => {
    service.getCourses(true);
    http.expectOne(api('courses/?include_inactive=true')).flush([]);
  });

  it('getCourse: GET courses/:id and emit the selected course', () =>
    expectLoadEmits(
      service,
      http,
      {
        name: 'getCourse',
        load: (s) => s.getCourse(3),
        listener: (s) => s.getSelectedCourseUpdateListener(),
        url: 'courses/3',
      },
      { id: 3, tracks: [] },
    ));
});
