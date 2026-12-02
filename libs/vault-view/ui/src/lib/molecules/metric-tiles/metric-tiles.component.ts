import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface MetricTileItem {
  value: string | number;
  label: string;
  wide?: boolean;
}

@Component({
  selector: 'vault-metric-tiles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="vault-tiles">
      @for (tile of tiles(); track tile.label) {
        <div class="tile" [class.wide]="tile.wide">
          <b>{{ tile.value }}</b>
          <span>{{ tile.label }}</span>
        </div>
      }
    </div>
  `,
  styleUrl: './metric-tiles.component.css',
})
export class MetricTilesMoleculeComponent {
  public readonly tiles = input.required<readonly MetricTileItem[]>();
}
