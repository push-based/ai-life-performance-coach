import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  ReadingViewDto,
  UpdateReadingItemRequestDto,
  UpdateReadingItemResponseDto,
} from './reading.dto.js';

@Injectable({ providedIn: 'root' })
export class ReadingApiService {
  private readonly http = inject(HttpClient);

  public getReading(): Observable<ReadingViewDto> {
    return this.http.get<ReadingViewDto>('/reading.json');
  }

  public updateReading(
    body: UpdateReadingItemRequestDto,
  ): Observable<UpdateReadingItemResponseDto> {
    return this.http.post<UpdateReadingItemResponseDto>(
      '/api/reading-update',
      body,
    );
  }
}
