import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { GraphStore } from '@ai-coach/vault-view-data-access';
import { parseNoteBlocks, type NoteBlock } from '@ai-coach/vault-view-util';
import { NoteBlocksCompositeComponent } from '../../composite/note-blocks/note-blocks.component.js';

@Component({
  selector: 'vault-note-reader-smart',
  imports: [NoteBlocksCompositeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="vault-reader">
      @if (loading()) {
        <div class="skeleton w-100"></div>
        <div class="skeleton w-92"></div>
        <div class="skeleton w-96"></div>
        <div class="skeleton w-70"></div>
      } @else if (failed()) {
        <p class="muted">Could not load the note.</p>
      } @else if (!blocks().length) {
        <p class="muted">This note is empty.</p>
      } @else {
        <vault-note-blocks
          [blocks]="blocks()"
          [targetExists]="checkTarget"
          (linkSelect)="onLinkSelect($event)"
        />
      }
    </div>
  `,
  styleUrl: './note-skeleton.component.css',
})
export class NoteReaderSmartComponent {
  private readonly store = inject(GraphStore);
  public readonly noteId = input.required<string>();

  public readonly loading = signal(true);
  public readonly failed = signal(false);
  public readonly blocks = signal<NoteBlock[]>([]);

  public readonly checkTarget = (target: string) =>
    Boolean(this.store.resolveTarget(target));

  constructor() {
    effect(() => {
      const id = this.noteId();
      void this.load(id);
    });
  }

  public onLinkSelect(target: string): void {
    const resolved = this.store.resolveTarget(target);
    if (resolved) this.store.select(resolved.id);
  }

  private async load(noteId: string): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    const body = await this.store.fetchNoteBody(noteId);
    if (this.noteId() !== noteId) return;
    this.loading.set(false);
    if (!body) {
      this.failed.set(true);
      this.blocks.set([]);
      return;
    }
    const stripped = body.text.replace(/^\s*#\s+.*\n/, '');
    this.blocks.set(stripped.trim() ? parseNoteBlocks(stripped) : []);
  }
}
