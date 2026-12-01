import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UrlHashService {
  private readonly doc = inject(DOCUMENT);

  public readHash(): string {
    return this.doc.defaultView?.location?.hash ?? '';
  }

  public readParam(name: string): string | null {
    const raw = this.readHash();
    const query = raw.startsWith('#') ? raw.slice(1) : raw;
    return new URLSearchParams(query).get(name);
  }

  public replaceHash(hash: string): void {
    this.doc.defaultView?.history?.replaceState?.(null, '', hash);
  }
}
