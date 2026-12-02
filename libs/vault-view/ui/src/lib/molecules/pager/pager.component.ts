import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ButtonAtomComponent } from '../../atoms/button/button.component.js';

@Component({
  selector: 'vault-pager',
  imports: [ButtonAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="vault-pager" [attr.aria-label]="ariaLabel()">
      <vault-button
        [disabled]="!hasPrev()"
        [title]="prevTitle()"
        (clicked)="prev.emit()"
      >
        {{ prevLabel() }}
      </vault-button>
      <span class="label">{{ label() }}</span>
      <vault-button
        [disabled]="!hasNext()"
        [title]="nextTitle()"
        (clicked)="next.emit()"
      >
        {{ nextLabel() }}
      </vault-button>
    </nav>
  `,
  styleUrl: './pager.component.css',
})
export class PagerMoleculeComponent {
  public readonly label = input.required<string>();
  public readonly hasPrev = input<boolean>(false);
  public readonly hasNext = input<boolean>(false);
  public readonly prevLabel = input<string>('← Prev');
  public readonly nextLabel = input<string>('Next →');
  public readonly prevTitle = input<string>('Previous page (←)');
  public readonly nextTitle = input<string>('Next page (→)');
  public readonly ariaLabel = input<string>('Page navigation');

  public readonly prev = output<void>();
  public readonly next = output<void>();
}
