import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type {
  LearningSkillDto,
  LearningSkillRefDto,
} from '@askesis/vault-view-data-access';
import {
  DetailDrawerMoleculeComponent,
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  TagAtomComponent,
} from '@askesis/vault-view-ui';
import { graphNoteHref } from '@askesis/vault-view-util';

@Component({
  selector: 'vault-learning-skill-inspector',
  imports: [
    DetailDrawerMoleculeComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    SectionCardAtomComponent,
    TagAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skill-inspector.component.html',
  styleUrl: './skill-inspector.component.css',
})
export class LearningSkillInspectorCompositeComponent {
  public readonly skill = input.required<LearningSkillDto>();
  public readonly unlocks = input<readonly LearningSkillRefDto[]>([]);
  public readonly vaultName = input.required<string>();

  public readonly closed = output<void>();
  public readonly selectSkill = output<string>();
  public readonly selectCourse = output<string>();

  public levelLabel(level: string): string {
    return level.charAt(0).toUpperCase() + level.slice(1);
  }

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

  public graphHref(path: string): string {
    return graphNoteHref(path);
  }

  public climbHref(path: string): string {
    return `/climb#note=${encodeURIComponent(path)}`;
  }
}
