import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

@Component({
  selector: 'vault-graph-canvas-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-canvas-controls.component.html',
  styleUrl: './graph-canvas-controls.component.css',
})
export class GraphCanvasControlsCompositeComponent {
  public readonly statusText = input.required<string>();

  public readonly zoomIn = output<void>();
  public readonly zoomOut = output<void>();
  public readonly fitAll = output<void>();
}
