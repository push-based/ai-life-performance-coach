import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'vault-eyebrow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="vault-eyebrow">
      <i class="dot" aria-hidden="true" [style.background]="color()"></i>
      {{ label() }}
    </span>
  `,
  styleUrl: './eyebrow.component.css',
})
export class EyebrowAtomComponent {
  public readonly label = input.required<string>();
  public readonly color = input<string>('var(--accent)');
}
