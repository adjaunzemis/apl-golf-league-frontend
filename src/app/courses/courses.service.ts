import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from './../../environments/environment';
import { Course, CourseData } from '../shared/course.model';
import { Tee } from '../shared/tee.model';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class CoursesService {
  private http = inject(HttpClient);

  private readonly _courses = new RequestState<Course[]>();
  /** The course list from `getCourses()`. */
  readonly courses = this._courses.asReadonly();

  private readonly _course = new RequestState<Course>();
  /** The course most recently requested with `getCourse()`, with its tracks and tees. */
  readonly course = this._course.asReadonly();

  /** Loads the course list, keeping the current list on screen meanwhile. */
  getCourses(include_inactive = false): void {
    this._courses.load(
      () =>
        this.http.get<Course[]>(
          environment.apiUrl + `courses/?include_inactive=${include_inactive}`,
        ),
      { keepValue: true },
    );
  }

  getCourse(id: number): void {
    this._course.load(() => this.http.get<Course>(environment.apiUrl + 'courses/' + id));
  }

  createCourse(courseData: CourseData): Observable<Course> {
    return this.http.post<Course>(environment.apiUrl + 'courses/', courseData);
  }

  updateCourse(courseData: CourseData): Observable<Course> {
    return this.http.put<Course>(environment.apiUrl + `courses/${courseData.id}`, courseData);
  }
}

/** Every tee on a course, named "Track - Tee (Color)", for a tee picker. */
export function courseTeeOptions(course: Course): Tee[] {
  return course.tracks.flatMap((track) =>
    track.tees.map((tee) => ({ ...tee, name: `${track.name} - ${tee.name} (${tee.color})` })),
  );
}
