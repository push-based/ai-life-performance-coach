import {
  ChangeDetectionStrategy,
  Component,
  effect,
  type ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonAtomComponent } from '@ai-coach/vault-view-ui';

@Component({
  selector: 'vault-summary-editor',
  imports: [ButtonAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './summary-editor.component.html',
  styleUrl: './summary-editor.component.css',
})
export class SummaryEditorCompositeComponent {
  public readonly title = input.required<string>();
  public readonly hint = input.required<string>();
  public readonly value = input<string | null>(null);
  public readonly emptyLabel = input.required<string>();
  public readonly saveFn = input.required<(text: string) => Promise<boolean>>();
  public readonly contextKey = input<string | null>(null);
  public readonly spacious = input(false);

  public readonly editing = signal(false);
  public readonly saving = signal(false);
  public readonly draft = signal('');

  private lastContextKey: string | null | undefined = undefined;

  private readonly areaRef =
    viewChild<ElementRef<HTMLTextAreaElement>>('areaEl');

  constructor() {
    effect(() => {
      this.syncContext(this.contextKey());
    });

    effect(() => {
      if (this.editing()) {
        setTimeout(() => this.areaRef()?.nativeElement.focus(), 0);
      }
    });
  }

  public syncContext(key: string | null): void {
    if (this.lastContextKey !== undefined && key !== this.lastContextKey) {
      this.editing.set(false);
      this.draft.set('');
    }
    this.lastContextKey = key;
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
