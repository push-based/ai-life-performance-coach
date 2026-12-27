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

  public imageUrl(path: string, retry = 0): string {
    const base = `/raw-image?path=${encodeURIComponent(path)}`;
    return retry > 0 ? `${base}&retry=${retry}` : base;
  }
}
