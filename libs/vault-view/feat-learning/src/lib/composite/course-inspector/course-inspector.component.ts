import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type {
  LearningCourseDto,
  LearningCourseStatusDto,
} from '@askesis/vault-view-data-access';
import {
  ButtonAtomComponent,
  DetailDrawerMoleculeComponent,
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  TagAtomComponent,
} from '@askesis/vault-view-ui';
import { graphNoteHref } from '@askesis/vault-view-util';

@Component({
  selector: 'vault-learning-course-inspector',
  imports: [
    ButtonAtomComponent,
    DetailDrawerMoleculeComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
    TagAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-inspector.component.html',
  styleUrl: './course-inspector.component.css',
})
export class LearningCourseInspectorCompositeComponent {
  public readonly course = input.required<LearningCourseDto>();
  public readonly vaultName = input.required<string>();

  public readonly closed = output<void>();
  public readonly selectSkill = output<string>();

  public readonly lessonPercent = computed(() => {
    const c = this.course();
    if (c.lessonCount === 0) return c.status === 'completed' ? 100 : 0;
    return Math.round((c.lessonsComplete / c.lessonCount) * 100);
  });

  public statusColor(status: LearningCourseStatusDto): string {
    switch (status) {
      case 'active':
        return 'var(--bold-ink)';
      case 'planned':
        return 'var(--courses)';
      case 'completed':
        return 'var(--done-ink)';
      case 'paused':
        return 'var(--ws-draft)';
    }
  }

  public statusLabel(status: LearningCourseStatusDto): string {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  public graphHref(path: string): string {
    return graphNoteHref(path);
  }

  public climbHref(path: string): string {
    return `/climb#note=${encodeURIComponent(path)}`;
  }
}
