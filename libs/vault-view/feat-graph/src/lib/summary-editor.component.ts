import {
  Component,
  effect,
  type ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'vault-summary-editor',
  template: `
    <div class="summary-edit">
      @if (editing()) {
        <div class="summary-box editing">
          <b>{{ title() }}</b>
          <textarea
            #areaEl
            rows="4"
            [placeholder]="hint()"
            [value]="draft()"
            [disabled]="saving()"
            (input)="draft.set($any($event.target).value)"
            (keydown)="onTextareaKeydown($event)"
          ></textarea>
          <div class="actions">
            <button
              type="button"
              class="btn primary"
              [disabled]="saving()"
              (click)="commit(draft())"
            >
              Save
            </button>
            <button
              type="button"
              class="btn"
              [disabled]="saving()"
              (click)="cancel()"
            >
              Cancel
            </button>
            @if (value()) {
              <button
                type="button"
                class="btn"
                [disabled]="saving()"
                (click)="commit('')"
              >
                Remove
              </button>
            }
          </div>
          <small class="muted">⌘↵ to save · Esc to cancel</small>
        </div>
      } @else if (value(); as current) {
        <div class="summary-box">
          <b>{{ title() }}</b>
          <div class="summary-text">{{ current }}</div>
          <button type="button" class="link-btn" (click)="startEdit()">
            Edit
          </button>
        </div>
      } @else {
        <button type="button" class="add-summary" (click)="startEdit()">
          <span>+</span>
          {{ emptyLabel() }}
        </button>
      }
    </div>
  `,
  styleUrl: './summary-editor.component.css',
})
export class SummaryEditorComponent {
  public readonly title = input.required<string>();
  public readonly hint = input.required<string>();
  public readonly value = input<string | null>(null);
  public readonly emptyLabel = input.required<string>();
  public readonly saveFn = input.required<(text: string) => Promise<boolean>>();

  public readonly editing = signal(false);
  public readonly saving = signal(false);
  public readonly draft = signal('');

  private readonly areaRef =
    viewChild<ElementRef<HTMLTextAreaElement>>('areaEl');

  constructor() {
    effect(() => {
      if (this.editing()) {
        setTimeout(() => this.areaRef()?.nativeElement.focus(), 0);
      }
    });
  }

  public startEdit(): void {
    this.draft.set(this.value() ?? '');
    this.editing.set(true);
  }

  public cancel(): void {
    this.editing.set(false);
  }

  public async commit(text: string): Promise<void> {
    this.saving.set(true);
    const ok = await this.saveFn()(text);
    this.saving.set(false);
    if (ok) this.editing.set(false);
  }

  public onTextareaKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) {
      ev.preventDefault();
      void this.commit(this.draft());
    } else if (ev.key === 'Escape') {
      ev.stopPropagation();
      this.cancel();
    }
  }
}
