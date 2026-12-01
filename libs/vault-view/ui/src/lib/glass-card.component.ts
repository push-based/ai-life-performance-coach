import { Component, input } from '@angular/core';

@Component({
  selector: 'vault-glass-card',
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
export class GlassCardComponent {
  public readonly heading = input<string>('');
}
