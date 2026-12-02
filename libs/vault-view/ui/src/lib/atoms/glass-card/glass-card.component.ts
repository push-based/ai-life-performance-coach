import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'vault-glass-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="glass vault-card">
      @if (heading()) {
        <h3>{{ heading() }}</h3>
      }
      <ng-content />
    </section>
  `,
  styleUrl: './glass-card.component.css',
})
export class GlassCardAtomComponent {
  public readonly heading = input<string>('');
}
