import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import {
  GraphLegendMoleculeComponent,
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import {
  GRAPH_LENSES,
  type BookConceptLayoutMode,
  type GraphLensKey,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-graph-canvas-controls',
  imports: [GraphLegendMoleculeComponent, SegmentedGroupMoleculeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-canvas-controls.component.html',
  styleUrl: './graph-canvas-controls.component.css',
})
export class GraphCanvasControlsCompositeComponent {
  public readonly statusText = input.required<string>();
  public readonly activeLens = input<GraphLensKey>('all');
  public readonly conceptLayout = input<BookConceptLayoutMode>('side-by-side');
  public readonly filtersOpen = input<boolean>(false);

  public readonly zoomIn = output<void>();
  public readonly zoomOut = output<void>();
  public readonly fitAll = output<void>();
  public readonly lensChange = output<GraphLensKey>();
  public readonly conceptLayoutChange = output<BookConceptLayoutMode>();

  public readonly lensOptions: readonly SegmentedOption<GraphLensKey>[] =
    GRAPH_LENSES.map(([value, label]) => ({ value, label }));

  public readonly layoutOptions: readonly SegmentedOption<BookConceptLayoutMode>[] =
    [
      { value: 'side-by-side', label: 'Side-by-side' },
      { value: 'orbital', label: 'Orbital' },
    ];

  public onLensChange(lens: string): void {
    if (lens === 'all' || lens === 'learning' || lens === 'execution') {
      this.lensChange.emit(lens);
    }
  }

  public onLayoutChange(mode: string): void {
    if (mode === 'orbital' || mode === 'side-by-side') {
      this.conceptLayoutChange.emit(mode);
    }
  }
}
