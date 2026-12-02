import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ButtonAtomComponent } from '../../atoms/button/button.component.js';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  title?: string;
}

@Component({
  selector: 'vault-segmented-group',
  imports: [ButtonAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="vault-segmented-group"
      role="group"
      [attr.aria-label]="ariaLabel() || null"
    >
      @for (opt of options(); track opt.value) {
        <vault-button
          [pressed]="opt.value === value()"
          [title]="opt.title ?? ''"
          (clicked)="select(opt.value)"
        >
          {{ opt.label }}
        </vault-button>
      }
    </div>
  `,
  styleUrl: './segmented-group.component.css',
})
export class SegmentedGroupMoleculeComponent {
  public readonly options = input.required<readonly SegmentedOption[]>();
  public readonly value = input<string | null>(null);
  public readonly ariaLabel = input<string>('');

  public readonly valueChange = output<string>();

  public select(next: string): void {
    this.valueChange.emit(next);
  }
}
