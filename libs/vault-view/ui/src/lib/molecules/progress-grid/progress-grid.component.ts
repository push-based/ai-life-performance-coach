import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

export type ProgressGridCellTone = 'filled' | 'untouched' | 'empty';

export interface ProgressGridCell {
  id: string;
  label: string;
  title: string;
  background: string;
  tone?: ProgressGridCellTone;
  marked?: boolean;
  selected?: boolean;
}

@Component({
  selector: 'vault-progress-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="cells"
      [class.large]="size() === 'lg'"
      role="group"
      [attr.aria-label]="ariaLabel()"
    >
      @for (cell of cells(); track cell.id) {
        <button
          type="button"
          class="cell"
          [class.filled]="cell.tone === 'filled'"
          [class.empty]="cell.tone === 'empty'"
          [class.marked]="!!cell.marked"
          [class.selected]="!!cell.selected"
          [title]="cell.title"
          [attr.aria-label]="cell.title"
          [attr.aria-current]="cell.selected ? 'page' : null"
          [style.background]="
            cell.tone === 'empty' ? 'transparent' : cell.background
          "
          (click)="selectCell.emit(cell.id)"
        >
          {{ cell.label }}
        </button>
      }
    </div>
  `,
  styleUrl: './progress-grid.component.css',
})
export class ProgressGridMoleculeComponent {
  public readonly cells = input.required<readonly ProgressGridCell[]>();
  public readonly ariaLabel = input<string>('Progress grid');
  public readonly size = input<'md' | 'lg'>('md');

  public readonly selectCell = output<string>();
}
