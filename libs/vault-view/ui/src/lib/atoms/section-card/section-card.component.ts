import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'vault-section-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section-card">
      @if (heading()) {
        <div class="card-head">
          <h3>{{ heading() }}</h3>
          <ng-content select="[vaultCardHeaderEnd]" />
        </div>
      }
      <ng-content />
    </section>
  `,
  styleUrl: './section-card.component.css',
})
export class SectionCardAtomComponent {
  public readonly heading = input<string>('');
}
