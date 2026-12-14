import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';

export interface OpenObsidianRequestDto {
  note: string;
}

export interface OpenObsidianResponseDto {
  opened: boolean;
  uri?: string;
  error?: string;
}

export interface OpenObsidianOutcome {
  ok: boolean;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class ObsidianApi {
  private readonly http = inject(HttpClient);

  public openNote(note: string): Observable<OpenObsidianResponseDto> {
    const body: OpenObsidianRequestDto = { note };
    return this.http.post<OpenObsidianResponseDto>('/api/open-obsidian', body);
  }

  public async open(
    notePath: string,
    obsidianHref: string,
  ): Promise<OpenObsidianOutcome> {
    try {
      const res = await firstValueFrom(this.openNote(notePath));
      return res.opened ? { ok: true } : { ok: false, error: res.error };
    } catch {
      globalThis.location?.assign(obsidianHref);
      return { ok: true };
    }
  }
}
