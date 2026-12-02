import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type {
  GoalNodeDto,
  PlanColumnDto,
  PlansSelection,
} from '@ai-coach/vault-view-data-access';
import { DetailDrawerMoleculeComponent } from '@ai-coach/vault-view-ui';
import type { GoalStatusName } from '@ai-coach/vault-view-util';
import { PlansGoalDetailCompositeComponent } from '../plans-goal-detail/plans-goal-detail.component.js';
import { PlansRowDetailCompositeComponent } from '../plans-row-detail/plans-row-detail.component.js';

@Component({
  selector: 'vault-plans-detail-panel',
  imports: [
    DetailDrawerMoleculeComponent,
    PlansGoalDetailCompositeComponent,
    PlansRowDetailCompositeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vault-detail-drawer
      surface="panel"
      [closable]="true"
      ariaLabel="Plan details"
      (closed)="closed.emit()"
    >
      @if (selection(); as sel) {
        @if (sel.kind === 'goal') {
          <vault-plans-goal-detail
            [goal]="sel.goal"
            [vaultName]="vaultName()"
            [descendants]="descendants()"
            [statusCounts]="statusCounts()"
          />
        } @else {
          <vault-plans-row-detail
            [row]="sel.row"
            [column]="sel.column"
            [vaultName]="vaultName()"
            [spanPeriod]="spanPeriod()"
            [columns]="columns()"
          />
        }
      }
    </vault-detail-drawer>
  `,
  styleUrl: './plans-detail-panel.component.css',
})
export class PlansDetailPanelCompositeComponent {
  public readonly selection = input.required<PlansSelection>();
  public readonly vaultName = input.required<string>();
  public readonly spanPeriod = input.required<string>();
  public readonly columns = input.required<readonly PlanColumnDto[]>();
  public readonly descendants = input<readonly GoalNodeDto[]>([]);
  public readonly statusCounts = input<
    readonly { status: GoalStatusName; count: number }[]
  >([]);

  public readonly closed = output<void>();
}
