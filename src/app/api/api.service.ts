import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

import { APIInfo } from './../shared/api.model';
import { environment } from './../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class APIService {
  private http = inject(HttpClient);

  private readonly _info = signal<APIInfo | null>(null);
  /** API info (title, version); null until `getInfo()` has loaded it. */
  readonly info = this._info.asReadonly();

  getInfo(): void {
    this.http.get<APIInfo>(environment.apiUrl).subscribe((result) => this._info.set(result));
  }
}
