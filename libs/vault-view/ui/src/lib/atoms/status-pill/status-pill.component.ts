import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'vault-status-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="vault-pill"
      [style.color]="color()"
      [style.border-color]="color()"
      [style.background]="
        'color-mix(in srgb, ' + color() + ' 12%, transparent)'
      "
    >
      {{ label() }}
    </span>
  `,
  styleUrl: './status-pill.component.css',
})
export class StatusPillAtomComponent {
  public readonly label = input.required<string>();
  public readonly color = input<string>('var(--accent)');
}
