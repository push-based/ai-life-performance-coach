import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { PlansViewDto } from './plans.dto.js';

export interface PlansQueryParams {
  span?: string | null;
  by?: string | null;
}

@Injectable({ providedIn: 'root' })
export class PlansApi {
  private readonly http = inject(HttpClient);

  public getPlans(query: PlansQueryParams = {}): Observable<PlansViewDto> {
    let params = new HttpParams();
    if (query.span) params = params.set('span', query.span);
    if (query.by) params = params.set('by', query.by);
    return this.http.get<PlansViewDto>('/plans.json', { params });
  }
}
