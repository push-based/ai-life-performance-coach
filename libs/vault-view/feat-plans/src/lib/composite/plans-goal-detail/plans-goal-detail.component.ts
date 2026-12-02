import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { GoalNodeDto } from '@ai-coach/vault-view-data-access';
import {
  NoteLinksMoleculeComponent,
  TagAtomComponent,
} from '@ai-coach/vault-view-ui';
import {
  goalDisplayText,
  type GoalStatusName,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-plans-goal-detail',
  imports: [NoteLinksMoleculeComponent, TagAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plans-goal-detail.component.html',
  styleUrl: './plans-goal-detail.component.css',
})
export class PlansGoalDetailCompositeComponent {
  public readonly goal = input.required<GoalNodeDto>();
  public readonly vaultName = input.required<string>();
  public readonly descendants = input<readonly GoalNodeDto[]>([]);
  public readonly statusCounts = input<
    readonly { status: GoalStatusName; count: number }[]
  >([]);

  public readonly statusSummary = computed(() =>
    this.statusCounts()
      .map((c) => `${c.count} ${c.status}`)
      .join(' · '),
  );

  public goalWords(text: string): string {
    return goalDisplayText(text);
  }

  public ownerOf(g: GoalNodeDto): string | null {
    return g.owner.workstream || g.owner.project || g.owner.area || null;
  }
}
