import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type {
  PlanColumnDto,
  PlanRowDto,
  PlanTaskRefDto,
} from '@ai-coach/vault-view-data-access';
import {
  NoteLinksMoleculeComponent,
  TagAtomComponent,
} from '@ai-coach/vault-view-ui';
import { stripWikilinks } from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-plans-row-detail',
  imports: [NoteLinksMoleculeComponent, TagAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plans-row-detail.component.html',
  styleUrl: './plans-row-detail.component.css',
})
export class PlansRowDetailCompositeComponent {
  public readonly row = input.required<PlanRowDto>();
  public readonly column = input<number | undefined>(undefined);
  public readonly vaultName = input.required<string>();
  public readonly spanPeriod = input.required<string>();
  public readonly columns = input.required<readonly PlanColumnDto[]>();

  public readonly filteredTasks = computed<PlanTaskRefDto[]>(() => {
    const col = this.column();
    return this.row().tasks.filter(
      (t) => col === undefined || t.column === col,
    );
  });

  public readonly doneTasks = computed(() =>
    this.filteredTasks().filter((t) => t.state === 'done'),
  );

  public readonly openTasks = computed(() =>
    this.filteredTasks().filter((t) => t.state === 'open'),
  );

  public readonly doneWeight = computed(() =>
    this.doneTasks().reduce((sum, t) => sum + t.weight, 0),
  );

  public readonly openWeight = computed(() =>
    this.openTasks().reduce((sum, t) => sum + t.weight, 0),
  );

  public readonly rowSubtitle = computed(() => {
    const r = this.row();
    const colIdx = this.column();
    const col = colIdx === undefined ? null : (this.columns()[colIdx] ?? null);
    return [
      r.kind,
      r.archived ? 'archived' : null,
      r.status,
      col ? `${col.period} (${col.start} to ${col.end})` : this.spanPeriod(),
    ]
      .filter(Boolean)
      .join(' · ');
  });

  public readonly rowDeadlineText = computed(() => {
    const r = this.row();
    return [
      r.deadline ? `deadline ${r.deadline}` : null,
      r.doneWhen ? `done when: ${r.doneWhen}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  });

  public plainText(text: string): string {
    return stripWikilinks(text);
  }
}
