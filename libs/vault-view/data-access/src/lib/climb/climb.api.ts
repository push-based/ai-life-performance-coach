import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  ClimbViewDto,
  GenerateRequestDto,
  GenerateResultDto,
  RevealRequestDto,
  RevealResultDto,
  SketchRequestDto,
  SketchResultDto,
  StructureDto,
  StructurePreviewDto,
  StructureRequestDto,
} from './climb.dto.js';

@Injectable({ providedIn: 'root' })
export class ClimbApi {
  private readonly http = inject(HttpClient);

  public getClimb(): Observable<ClimbViewDto> {
    return this.http.get<ClimbViewDto>('/climb.json');
  }

  public getStructure(book: string): Observable<StructureDto> {
    const params = new HttpParams().set('book', book);
    return this.http.get<StructureDto>('/structure.json', { params });
  }

  public postStructure(
    body: StructureRequestDto,
  ): Observable<StructurePreviewDto> {
    return this.http.post<StructurePreviewDto>('/api/structure', body);
  }

  public postReveal(body: RevealRequestDto): Observable<RevealResultDto> {
    return this.http.post<RevealResultDto>('/api/reveal', body);
  }

  public postGenerate(body: GenerateRequestDto): Observable<GenerateResultDto> {
    return this.http.post<GenerateResultDto>('/api/generate', body);
  }

  public postSketch(body: SketchRequestDto): Observable<SketchResultDto> {
    return this.http.post<SketchResultDto>('/api/sketch', body);
  }
}
