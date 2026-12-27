import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  RawViewDto,
  UploadInboxImageRequestDto,
  UploadInboxImageResponseDto,
} from './raw.dto.js';

@Injectable({ providedIn: 'root' })
export class RawApi {
  private readonly http = inject(HttpClient);

  public getRaw(): Observable<RawViewDto> {
    return this.http.get<RawViewDto>('/raw.json');
  }

  public uploadInboxImage(
    body: UploadInboxImageRequestDto,
  ): Observable<UploadInboxImageResponseDto> {
    return this.http.post<UploadInboxImageResponseDto>('/api/raw-upload', body);
  }

  public imageUrl(path: string, retry = 0, page?: number): string {
    const params = [`path=${encodeURIComponent(path)}`];
    if (page !== undefined && page > 0) params.push(`page=${page}`);
    if (retry > 0) params.push(`retry=${retry}`);
    return `/raw-image?${params.join('&')}`;
  }
}
