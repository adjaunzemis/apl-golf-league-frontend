import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from 'src/environments/environment';
import {
  Highlight,
  HighlightCreate,
  HighlightQuery,
  HighlightUpdate,
} from '../shared/highlight.model';
import { LoadOptions, RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class HighlightsService {
  private http = inject(HttpClient);

  private readonly _highlights = new RequestState<Highlight[]>();
  /** The highlights of the page showing them (a flight, golfer, team or the league), newest first. */
  readonly highlights = this._highlights.asReadonly();

  private lastQuery?: HighlightQuery;

  getHighlights(query: HighlightQuery, options: LoadOptions = {}): void {
    this.lastQuery = query;
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        params = params.set(key, String(value));
      }
    }
    this._highlights.load(
      () => this.http.get<Highlight[]>(environment.apiUrl + 'highlights/', { params }),
      options,
    );
  }

  /** Reloads the last list, keeping it on screen: after an officer adds, hides or deletes one. */
  refresh(): void {
    if (this.lastQuery) {
      this.getHighlights(this.lastQuery, { keepValue: true });
    }
  }

  createHighlight(highlight: HighlightCreate): Observable<Highlight> {
    return this.http.post<Highlight>(environment.apiUrl + 'highlights/', highlight);
  }

  updateHighlight(id: number, update: HighlightUpdate): Observable<Highlight> {
    return this.http.patch<Highlight>(environment.apiUrl + `highlights/${id}`, update);
  }

  deleteHighlight(id: number): Observable<void> {
    return this.http.delete<void>(environment.apiUrl + `highlights/${id}`);
  }
}
