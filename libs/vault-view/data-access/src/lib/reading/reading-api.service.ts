import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { ReadingViewDto } from './reading.dto.js';

@Injectable({ providedIn: 'root' })
export class ReadingApiService {
  private readonly http = inject(HttpClient);

  public getReading(): Observable<ReadingViewDto> {
    return this.http.get<ReadingViewDto>('/reading.json');
  }
}
