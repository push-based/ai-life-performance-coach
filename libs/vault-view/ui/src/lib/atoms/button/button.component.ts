import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

export type ButtonVariant = 'default' | 'primary';
export type ButtonSize = 'md' | 'sm';

@Component({
  selector: 'vault-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (href(); as url) {
      <a
        class="vault-btn"
        [class.primary]="variant() === 'primary'"
        [class.sm]="size() === 'sm'"
        [href]="url"
        [attr.title]="title() || null"
        [attr.aria-label]="ariaLabel() || null"
      >
        <ng-content />
      </a>
    } @else {
      <button
        class="vault-btn"
        [class.primary]="variant() === 'primary'"
        [class.sm]="size() === 'sm'"
        [type]="type()"
        [disabled]="disabled()"
        [attr.aria-pressed]="pressed()"
        [attr.title]="title() || null"
        [attr.aria-label]="ariaLabel() || null"
        (click)="onClick($event)"
      >
        <ng-content />
      </button>
    }
  `,
  styleUrl: './button.component.css',
})
export class ButtonAtomComponent {
  public readonly variant = input<ButtonVariant>('default');
  public readonly size = input<ButtonSize>('md');
  public readonly type = input<'button' | 'submit'>('button');
  public readonly disabled = input<boolean>(false);
  public readonly pressed = input<boolean | null>(null);
  public readonly href = input<string | null>(null);
  public readonly title = input<string>('');
  public readonly ariaLabel = input<string>('');

  public readonly clicked = output<MouseEvent>();

  public onClick(ev: MouseEvent): void {
    if (!this.disabled()) {
      this.clicked.emit(ev);
    }
  }
}
