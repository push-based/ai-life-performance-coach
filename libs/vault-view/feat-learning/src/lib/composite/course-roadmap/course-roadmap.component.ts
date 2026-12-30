import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type {
  LearningCourseDto,
  LearningCourseStatusDto,
  LearningCourseStatusGroup,
} from '@askesis/vault-view-data-access';
import {
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  TagAtomComponent,
} from '@askesis/vault-view-ui';
import { graphNoteHref } from '@askesis/vault-view-util';

@Component({
  selector: 'vault-learning-course-roadmap',
  imports: [
    SectionCardAtomComponent,
    StatusPillAtomComponent,
    TagAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-roadmap.component.html',
  styleUrl: './course-roadmap.component.css',
})
export class LearningCourseRoadmapCompositeComponent {
  public readonly statusGroups =
    input.required<readonly LearningCourseStatusGroup[]>();
  public readonly selectedCoursePath = input<string | null>(null);
  public readonly totalCourses = input<number>(0);

  public readonly selectCourse = output<string>();
  public readonly selectSkill = output<string>();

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

  public lessonPercent(course: LearningCourseDto): number {
    if (course.lessonCount === 0) {
      return course.status === 'completed' ? 100 : 0;
    }
    return Math.round((course.lessonsComplete / course.lessonCount) * 100);
  }

  public graphHref(path: string): string {
    return graphNoteHref(path);
  }

  public onSkillClick(ev: MouseEvent, path: string): void {
    ev.stopPropagation();
    this.selectSkill.emit(path);
  }
}
