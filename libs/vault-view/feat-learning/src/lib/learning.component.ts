import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import {
  type LearningCourseStatusFilter,
  LearningStore,
} from '@askesis/vault-view-data-access';
import {
  ButtonAtomComponent,
  SectionCardAtomComponent,
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@askesis/vault-view-ui';
import { isGlobalShortcut } from '@askesis/vault-view-util';
import { LearningCourseInspectorCompositeComponent } from './composite/course-inspector/course-inspector.component.js';
import { LearningCourseRoadmapCompositeComponent } from './composite/course-roadmap/course-roadmap.component.js';
import { LearningEmptyStateCompositeComponent } from './composite/empty-state/empty-state.component.js';
import { LearningProfileBannerCompositeComponent } from './composite/profile-banner/profile-banner.component.js';
import { LearningSkillInspectorCompositeComponent } from './composite/skill-inspector/skill-inspector.component.js';
import { LearningSkillMatrixCompositeComponent } from './composite/skill-matrix/skill-matrix.component.js';

const COURSE_STATUS_CHIPS: readonly {
  value: LearningCourseStatusFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'planned', label: 'Planned' },
  { value: 'completed', label: 'Completed' },
  { value: 'paused', label: 'Paused' },
];

@Component({
  selector: 'vault-learning-feature',
  providers: [LearningStore],
  imports: [
    ButtonAtomComponent,
    LearningCourseInspectorCompositeComponent,
    LearningCourseRoadmapCompositeComponent,
    LearningEmptyStateCompositeComponent,
    LearningProfileBannerCompositeComponent,
    LearningSkillInspectorCompositeComponent,
    LearningSkillMatrixCompositeComponent,
    SectionCardAtomComponent,
    SegmentedGroupMoleculeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  templateUrl: './learning.component.html',
  styleUrl: './learning.component.css',
})
export class LearningFeatureComponent {
  public readonly store = inject(LearningStore);
  private readonly doc = inject(DOCUMENT);

  private readonly searchInput =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly statusChips = COURSE_STATUS_CHIPS;

  public readonly tabOptions = computed<readonly SegmentedOption[]>(() => [
    { value: 'overview', label: 'Overview' },
    { value: 'skills', label: `Skills (${this.store.skills().length})` },
    { value: 'courses', label: `Courses (${this.store.courses().length})` },
  ]);

  public readonly isCompletelyEmpty = computed(
    () =>
      !this.store.loading() &&
      !this.store.error() &&
      this.store.profile() === null &&
      this.store.skills().length === 0 &&
      this.store.courses().length === 0,
  );

  public readonly hasSelection = computed(
    () =>
      this.store.selectedSkill() !== null ||
      this.store.selectedCourse() !== null,
  );

  public readonly selectedSkillPath = computed(
    () => this.store.selectedSkill()?.path ?? null,
  );

  public readonly selectedCoursePath = computed(
    () => this.store.selectedCourse()?.path ?? null,
  );

  public readonly selectedSkillUnlocks = computed(() => {
    const sk = this.store.selectedSkill();
    if (!sk) return [];
    return this.store.unlocksByPath().get(sk.path) ?? sk.unlocks;
  });

  public readonly showSkillsSection = computed(
    () =>
      this.store.activeTab() === 'overview' ||
      this.store.activeTab() === 'skills',
  );

  public readonly showCoursesSection = computed(
    () =>
      this.store.activeTab() === 'overview' ||
      this.store.activeTab() === 'courses',
  );

  public readonly noFilterMatches = computed(() => {
    if (!this.store.hasActiveFilters()) return false;
    const noSkills =
      !this.showSkillsSection() || this.store.filteredSkills().length === 0;
    const noCourses =
      !this.showCoursesSection() || this.store.filteredCourses().length === 0;
    return noSkills && noCourses;
  });

  public onSearchInput(ev: Event): void {
    const target = ev.target as HTMLInputElement | null;
    this.store.setSearchQuery(target?.value ?? '');
  }

  public onKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      const activeEl = this.doc.activeElement;
      const inputEl = this.searchInput()?.nativeElement;
      if (activeEl === inputEl && this.store.searchQuery()) {
        ev.preventDefault();
        this.store.setSearchQuery('');
        return;
      }
      if (this.hasSelection()) {
        ev.preventDefault();
        this.store.clearSelection();
      }
      return;
    }

    if (ev.key === '/' && isGlobalShortcut(ev)) {
      const inputEl = this.searchInput()?.nativeElement;
      if (inputEl) {
        ev.preventDefault();
        inputEl.focus();
      }
    }
  }
}
