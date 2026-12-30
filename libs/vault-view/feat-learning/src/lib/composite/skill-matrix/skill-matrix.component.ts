import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type { LearningTrackGroup } from '@askesis/vault-view-data-access';
import {
  SectionCardAtomComponent,
  TagAtomComponent,
} from '@askesis/vault-view-ui';

@Component({
  selector: 'vault-learning-skill-matrix',
  imports: [SectionCardAtomComponent, TagAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skill-matrix.component.html',
  styleUrl: './skill-matrix.component.css',
})
export class LearningSkillMatrixCompositeComponent {
  public readonly trackGroups = input.required<readonly LearningTrackGroup[]>();
  public readonly selectedSkillPath = input<string | null>(null);
  public readonly highlightedPrereqPath = input<string | null>(null);
  public readonly totalSkills = input<number>(0);

  public readonly selectSkill = output<string>();
  public readonly hoverPrereq = output<string | null>();

  public masteryTierColor(mastery: number): string {
    if (mastery >= 80) return 'var(--done-ink)';
    if (mastery >= 40) return 'var(--bold-ink)';
    if (mastery >= 1) return 'var(--courses)';
    return 'var(--muted)';
  }

  public masteryBarColor(mastery: number): string {
    if (mastery >= 80) return 'var(--done)';
    if (mastery >= 40) return 'var(--bold)';
    if (mastery >= 1) return 'var(--courses)';
    return 'transparent';
  }

  public levelLabel(level: string): string {
    return level.charAt(0).toUpperCase() + level.slice(1);
  }

  public onPrereqClick(ev: MouseEvent, path: string): void {
    ev.stopPropagation();
    this.selectSkill.emit(path);
  }
}
