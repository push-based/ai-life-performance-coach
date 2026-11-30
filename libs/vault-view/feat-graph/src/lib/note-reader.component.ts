import {
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { GraphStore } from '@ai-coach/vault-view-data-access';
import {
  parseNoteBlocks,
  type InlineToken,
  type NoteBlock,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-note-blocks',
  template: `
    @for (block of blocks(); track $index) {
      @switch (block.kind) {
        @case ('paragraph') {
          <p>
            @for (tok of block.tokens; track $index) {
              @if (tok.kind === 'wikilink') {
                @if (hasTarget(tok.target)) {
                  <button
                    type="button"
                    class="wl"
                    (click)="linkSelect.emit(tok.target)"
                  >
                    {{ tok.label }}
                  </button>
                } @else {
                  <span class="wl missing">{{ tok.label }}</span>
                }
              } @else if (tok.bold || tok.highlight) {
                <span [class.mk-b]="tok.bold" [class.mk-h]="tok.highlight">
                  {{ tok.text }}
                </span>
              } @else {
                {{ tok.text }}
              }
            }
          </p>
        }
        @case ('heading') {
          <h4 class="nh">
            @for (tok of block.tokens; track $index) {
              @if (tok.kind === 'wikilink') {
                <span class="wl">{{ tok.label }}</span>
              } @else {
                {{ tok.text }}
              }
            }
          </h4>
        }
        @case ('code') {
          <pre class="code">{{ block.code }}</pre>
        }
        @case ('quote') {
          <div [class]="block.callout ? 'summary-box' : 'quote'">
            @if (block.callout) {
              <b>{{ block.callout }}</b>
            }
            <vault-note-blocks
              [blocks]="block.blocks"
              [targetExists]="targetExists()"
              (linkSelect)="linkSelect.emit($event)"
            />
          </div>
        }
        @case ('list-item') {
          <div class="li" [style.padding-left.px]="block.depth * 18 + 18">
            <span class="bullet">{{ block.mark }}</span>
            @for (tok of block.tokens; track $index) {
              @if (tok.kind === 'wikilink') {
                @if (hasTarget(tok.target)) {
                  <button
                    type="button"
                    class="wl"
                    (click)="linkSelect.emit(tok.target)"
                  >
                    {{ tok.label }}
                  </button>
                } @else {
                  <span class="wl missing">{{ tok.label }}</span>
                }
              } @else if (tok.bold || tok.highlight) {
                <span [class.mk-b]="tok.bold" [class.mk-h]="tok.highlight">
                  {{ tok.text }}
                </span>
              } @else {
                {{ tok.text }}
              }
            }
          </div>
        }
      }
    }
  `,
  styleUrl: './note-reader.component.css',
})
export class NoteBlocksComponent {
  public readonly blocks = input.required<readonly NoteBlock[]>();
  public readonly targetExists = input.required<(target: string) => boolean>();
  public readonly linkSelect = output<string>();

  public hasTarget(target: string): boolean {
    return this.targetExists()(target);
  }
}

@Component({
  selector: 'vault-note-reader',
  imports: [NoteBlocksComponent],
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
export class NoteReaderComponent {
  private readonly _store = inject(GraphStore);
  public readonly noteId = input.required<string>();

  public readonly loading = signal(true);
  public readonly failed = signal(false);
  public readonly blocks = signal<NoteBlock[]>([]);

  public readonly checkTarget = (target: string) =>
    Boolean(this._store.resolveTarget(target));

  constructor() {
    effect(() => {
      const id = this.noteId();
      void this.load(id);
    });
  }

  public onLinkSelect(target: string): void {
    const resolved = this._store.resolveTarget(target);
    if (resolved) this._store.select(resolved.id);
  }

  private async load(noteId: string): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    const body = await this._store.fetchNoteBody(noteId);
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

export type { InlineToken };
