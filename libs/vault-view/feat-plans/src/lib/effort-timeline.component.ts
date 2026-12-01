import { Component, input, output } from '@angular/core';
import type {
  GoalNodeDto,
  PlanColumnDto,
  PlanRowDto,
} from '@ai-coach/vault-view-data-access';
import {
  columnShortLabel,
  pluralize,
  worstGoalStatus,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-effort-timeline',
  template: `
    <table class="vault-timeline">
      <thead>
        <tr>
          <th class="name"></th>
          @for (col of columns(); track col.period) {
            <th
              [class.current]="col.current"
              [title]="columnTitle(col)"
              (click)="columnZoom.emit(col)"
            >
              {{ columnLabel(col) }}
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of rows(); track row.id; let idx = $index) {
          <tr
            [class]="rowClass(row, idx)"
            [class.lit]="litRowIds().has(row.id)"
            [class.selected]="selectedRow() === row"
          >
            <th
              class="name"
              [title]="row.status ? row.name + ' · ' + row.status : row.name"
              (click)="rowSelect.emit({ row })"
            >
              {{ row.name }}
            </th>
            @for (cell of row.cells; track $index; let ci = $index) {
              @let col = columns()[ci];
              @let pins = pinsResolver()(row.id, col);
              <td [class.current]="col.current">
                <div
                  class="vault-cell"
                  [class.planned]="cell.planned > 0"
                  [style.background]="cellBackground(cell.done)"
                  [title]="
                    cellTitle(row, col, cell.done, cell.planned, pins.length)
                  "
                  (click)="rowSelect.emit({ row, column: ci })"
                >
                  {{
                    cell.done
                      ? cell.done
                      : cell.planned
                        ? '+' + cell.planned
                        : ''
                  }}
                  @if (pins.length) {
                    <span class="pin" [class]="pinStatus(pins)"></span>
                  }
                  @if (hasSlippedOpen(row, ci)) {
                    <span class="slip">↻</span>
                  }
                </div>
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
  styleUrl: './effort-timeline.component.css',
})
export class EffortTimelineComponent {
  public readonly columns = input.required<readonly PlanColumnDto[]>();
  public readonly rows = input.required<readonly PlanRowDto[]>();
  public readonly maxDoneWeight = input.required<number>();
  public readonly litRowIds = input.required<ReadonlySet<string>>();
  public readonly selectedRow = input<PlanRowDto | null>(null);
  public readonly pinsResolver =
    input.required<(rowId: string, col: PlanColumnDto) => GoalNodeDto[]>();

  public readonly columnZoom = output<PlanColumnDto>();
  public readonly rowSelect = output<{ row: PlanRowDto; column?: number }>();

  public columnLabel(col: PlanColumnDto): string {
    return columnShortLabel(col);
  }

  public columnTitle(col: PlanColumnDto): string {
    return `${col.start} to ${col.end}${col.level !== 'day' ? ' · click to zoom in' : ''}`;
  }

  public rowClass(row: PlanRowDto, index: number): string {
    const prev = index > 0 ? this.rows()[index - 1] : null;
    const sep =
      prev !== null &&
      row.kind !== 'workstream' &&
      (row.kind !== prev.kind || row.kind === 'project');
    return [row.kind, row.archived ? 'archived' : '', sep ? 'sep' : '']
      .filter(Boolean)
      .join(' ');
  }

  public cellBackground(done: number): string | null {
    if (!done) return null;
    const alpha = 0.18 + 0.72 * Math.min(1, done / this.maxDoneWeight());
    return `rgba(var(--done-rgb), ${alpha.toFixed(2)})`;
  }

  public cellTitle(
    row: PlanRowDto,
    col: PlanColumnDto,
    done: number,
    planned: number,
    pinCount: number,
  ): string {
    return `${row.name} · ${columnShortLabel(col)}: ${done} done${planned ? `, ${planned} planned` : ''}${pinCount ? ` · ${pluralize(pinCount, 'goal')}` : ''}`;
  }

  public pinStatus(pins: readonly GoalNodeDto[]): string {
    return worstGoalStatus(pins.map((p) => p.status));
  }

  public hasSlippedOpen(row: PlanRowDto, columnIndex: number): boolean {
    return row.tasks.some(
      (t) =>
        t.column === columnIndex && t.state === 'open' && t.slipped.length > 0,
    );
  }
}
