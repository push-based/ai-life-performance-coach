import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  PlansStore,
  type GoalNodeDto,
  type PlanColumnDto,
  type PlanRowDto,
  type PlansViewDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import { isGlobalShortcut, PLAN_ZOOM_OPTIONS } from '@ai-coach/vault-view-util';
import { EffortTimelineCompositeComponent } from './composite/effort-timeline/effort-timeline.component.js';
import { GoalTreeCompositeComponent } from './composite/goal-tree/goal-tree.component.js';
import { PlansDetailPanelCompositeComponent } from './composite/plans-detail-panel/plans-detail-panel.component.js';

@Component({
  selector: 'vault-plans-feature',
  imports: [
    ButtonAtomComponent,
    SegmentedGroupMoleculeComponent,
    GoalTreeCompositeComponent,
    EffortTimelineCompositeComponent,
    PlansDetailPanelCompositeComponent,
  ],
  providers: [PlansStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
    '(window:hashchange)': 'onHashChange()',
  },
  templateUrl: './plans.component.html',
  styleUrl: './plans.component.css',
})
export class PlansFeatureComponent {
  public readonly store = inject(PlansStore);
  public readonly zoomSegmentedOptions: readonly SegmentedOption[] =
    PLAN_ZOOM_OPTIONS.map((opt) => ({
      value: opt.level,
      label: opt.label,
      title: `${opt.label} by ${opt.by}`,
    }));

  public readonly resolvePins = (rowId: string, col: PlanColumnDto) =>
    this.store.pinsFor(rowId, col);

  public onZoomSelect(level: string, view: PlansViewDto): void {
    const opt = PLAN_ZOOM_OPTIONS.find((o) => o.level === level);
    if (!opt) return;
    this.store.go(view.focusAt[opt.level], opt.by);
  }

  public selectedGoal(): GoalNodeDto | null {
    const sel = this.store.selected();
    return sel?.kind === 'goal' ? sel.goal : null;
  }

  public selectedRow(): PlanRowDto | null {
    const sel = this.store.selected();
    return sel?.kind === 'row' ? sel.row : null;
  }

  public onGoalSelect(goal: GoalNodeDto): void {
    this.store.select({ kind: 'goal', goal });
  }

  public onRowSelect(ev: { row: PlanRowDto; column?: number }): void {
    this.store.select({ kind: 'row', row: ev.row, column: ev.column });
  }

  public onHashChange(): void {
    this.store.syncFromHash();
  }

  public onKeydown(ev: KeyboardEvent): void {
    if (!isGlobalShortcut(ev)) return;
    if (ev.key === 'ArrowLeft') this.store.goPrevious();
    else if (ev.key === 'ArrowRight') this.store.goNext();
    else if (ev.key === 't' || ev.key === 'T') this.store.goToday();
    else if (ev.key === 'a' || ev.key === 'A') this.store.toggleArchived();
    else if (ev.key === 'Escape' && this.store.selected()) {
      this.store.select(null);
    }
  }
}
