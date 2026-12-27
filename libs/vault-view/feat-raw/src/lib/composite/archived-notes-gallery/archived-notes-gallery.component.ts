import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  RawHandwrittenNoteDto,
  RawMonthGroup,
} from '@ai-coach/vault-view-data-access';
import { EyebrowAtomComponent } from '@ai-coach/vault-view-ui';

@Component({
  selector: 'vault-archived-notes-gallery',
  imports: [EyebrowAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './archived-notes-gallery.component.html',
  styleUrl: './archived-notes-gallery.component.css',
})
export class ArchivedNotesGalleryCompositeComponent {
  public readonly groups = input.required<readonly RawMonthGroup[]>();
  public readonly selectedId = input<string | null>(null);
  public readonly compact = input<boolean>(false);
  public readonly imageSrc = input.required<(path: string) => string>();

  public readonly selected = output<string>();

  public readonly brokenPaths = signal<ReadonlySet<string>>(new Set());

  constructor() {
    effect(() => {
      this.groups();
      this.brokenPaths.set(new Set());
    });
  }

  public onImageError(path: string): void {
    this.brokenPaths.update((prev) => {
      const next = new Set(prev);
      next.add(path);
      return next;
    });
  }

  public isBroken(path: string): boolean {
    return this.brokenPaths().has(path);
  }

  public coverPath(note: RawHandwrittenNoteDto): string | null {
    return note.pages[0]?.path ?? null;
  }

  public cardAriaLabel(note: RawHandwrittenNoteDto): string {
    const pages = `${note.pages.length} ${note.pages.length === 1 ? 'page' : 'pages'}`;
    const links = `${note.distilledLinks.length} distilled ${note.distilledLinks.length === 1 ? 'note' : 'notes'}`;
    return `${note.date}, ${pages}, ${links}`;
  }
}
