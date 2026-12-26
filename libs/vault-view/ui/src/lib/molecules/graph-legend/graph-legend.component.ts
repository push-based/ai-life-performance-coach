import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core';

@Component({
  selector: 'vault-graph-legend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-legend.component.html',
  styleUrl: './graph-legend.component.css',
})
export class GraphLegendMoleculeComponent {
  public readonly ariaLabel = input<string>('Graph entity legend');
  public readonly open = signal(false);

  public toggle(): void {
    this.open.update((v) => !v);
  }
}
