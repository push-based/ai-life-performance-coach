import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { LearningViewDto } from './learning.dto.js';

@Injectable({ providedIn: 'root' })
export class LearningApiService {
  private readonly http = inject(HttpClient);

  public getLearning(): Observable<LearningViewDto> {
    return this.http.get<LearningViewDto>('/learning.json');
  }
}
