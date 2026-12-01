import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  BookPageDto,
  DistillMutationResultDto,
  MarkPassageRequestDto,
  SaveSummaryRequestDto,
  VaultGraphDto,
  VaultNoteBodyDto,
} from './graph.dto.js';

@Injectable({ providedIn: 'root' })
export class GraphApi {
  private readonly http = inject(HttpClient);

  public getGraph(): Observable<VaultGraphDto> {
    return this.http.get<VaultGraphDto>('/graph.json');
  }

  public getNoteBody(noteId: string): Observable<VaultNoteBodyDto> {
    const params = new HttpParams().set('note', noteId);
    return this.http.get<VaultNoteBodyDto>('/note.json', { params });
  }

  public getPage(chapterId: string, page: number): Observable<BookPageDto> {
    const params = new HttpParams()
      .set('note', chapterId)
      .set('page', String(page));
    return this.http.get<BookPageDto>('/page.json', { params });
  }

  public markPassage(
    body: MarkPassageRequestDto,
  ): Observable<DistillMutationResultDto> {
    return this.http.post<DistillMutationResultDto>('/api/mark', body);
  }

  public saveSummary(
    body: SaveSummaryRequestDto,
  ): Observable<DistillMutationResultDto> {
    return this.http.post<DistillMutationResultDto>('/api/summary', body);
  }
}
