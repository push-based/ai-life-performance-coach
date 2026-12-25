import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import {
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import type { BookConceptLayoutMode } from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-graph-canvas-controls',
  imports: [SegmentedGroupMoleculeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-canvas-controls.component.html',
  styleUrl: './graph-canvas-controls.component.css',
})
export class GraphCanvasControlsCompositeComponent {
  public readonly statusText = input.required<string>();
  public readonly conceptLayout = input<BookConceptLayoutMode>('side-by-side');
  public readonly filtersOpen = input<boolean>(false);

  public readonly zoomIn = output<void>();
  public readonly zoomOut = output<void>();
  public readonly fitAll = output<void>();
  public readonly conceptLayoutChange = output<BookConceptLayoutMode>();

  public readonly layoutOptions: readonly SegmentedOption<BookConceptLayoutMode>[] =
    [
      { value: 'side-by-side', label: 'Side-by-side' },
      { value: 'orbital', label: 'Orbital' },
    ];

  public onLayoutChange(mode: string): void {
    if (mode === 'orbital' || mode === 'side-by-side') {
      this.conceptLayoutChange.emit(mode);
    }
  }
}
