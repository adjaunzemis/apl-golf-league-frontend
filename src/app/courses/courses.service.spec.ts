import { HttpTestingController } from '@angular/common/http/testing';

import { CoursesService, courseTeeOptions } from './courses.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { Course } from '../shared/course.model';

describe('CoursesService', () => {
  let service: CoursesService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(CoursesService)));
  afterEach(() => http.verify());

  it('getCourses: GET courses/ (active only by default) and hold the list', () => {
    service.getCourses();
    expect(service.courses.loading()).toBe(true);
    http.expectOne(api('courses/?include_inactive=false')).flush([{ id: 1 }, { id: 2 }]);
    expect(service.courses.value()).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('getCourses(true): include inactive courses', () => {
    service.getCourses(true);
    http.expectOne(api('courses/?include_inactive=true')).flush([]);
  });

  it('getCourses: keeps the current list while refreshing', () => {
    service.getCourses();
    http.expectOne(api('courses/?include_inactive=false')).flush([{ id: 1 }]);
    service.getCourses();
    expect(service.courses.value()).toEqual([{ id: 1 }]);
    http.expectOne(api('courses/?include_inactive=false')).flush([{ id: 1 }]);
  });

  it('getCourse: GET courses/:id and hold the course', () => {
    service.getCourse(3);
    http.expectOne(api('courses/3')).flush({ id: 3, tracks: [] });
    expect(service.course.value()).toEqual({ id: 3, tracks: [] });
  });

  it('getCourse: flags an error when the request fails', () => {
    service.getCourse(3);
    http.expectOne(api('courses/3')).flush('down', { status: 500, statusText: 'Error' });
    expect(service.course.error()).toBe(true);
  });
});

describe('courseTeeOptions', () => {
  it('lists every tee on every track, named by track, tee and color', () => {
    const course = {
      tracks: [
        { name: 'Front', tees: [{ id: 1, name: 'Blue', color: 'Blue' }] },
        { name: 'Back', tees: [{ id: 2, name: 'Red', color: 'Red' }] },
      ],
    } as unknown as Course;
    expect(courseTeeOptions(course).map((t) => [t.id, t.name])).toEqual([
      [1, 'Front - Blue (Blue)'],
      [2, 'Back - Red (Red)'],
    ]);
  });
});
