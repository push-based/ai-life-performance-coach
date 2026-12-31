import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ShellStore } from '../shell/shell.store.js';
import { LearningApiService } from './learning-api.service.js';
import type {
  LearningCourseDto,
  LearningCourseStatusDto,
  LearningSkillDto,
  LearningSkillRefDto,
  LearningViewDto,
} from './learning.dto.js';

export type LearningTab = 'overview' | 'skills' | 'courses';
export type LearningCourseStatusFilter = 'all' | LearningCourseStatusDto;

export type LearningSelection =
  { kind: 'skill'; path: string } | { kind: 'course'; path: string } | null;

export interface LearningTrackGroup {
  track: string;
  skills: LearningSkillDto[];
}

export interface LearningCourseStatusGroup {
  status: LearningCourseStatusDto;
  label: string;
  courses: LearningCourseDto[];
}

const COURSE_STATUS_ORDER: readonly {
  status: LearningCourseStatusDto;
  label: string;
}[] = [
  { status: 'active', label: 'Active' },
  { status: 'planned', label: 'Planned' },
  { status: 'completed', label: 'Completed' },
  { status: 'paused', label: 'Paused' },
];

function topologicalSortTrack(
  skills: readonly LearningSkillDto[],
): LearningSkillDto[] {
  const byPath = new Map(skills.map((s) => [s.path, s]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const s of skills) {
    inDegree.set(s.path, 0);
    dependents.set(s.path, []);
  }
  for (const s of skills) {
    for (const dep of s.dependsOn) {
      if (!byPath.has(dep.path)) continue;
      inDegree.set(s.path, (inDegree.get(s.path) ?? 0) + 1);
      dependents.get(dep.path)!.push(s.path);
    }
  }
  const ready = skills
    .filter((s) => (inDegree.get(s.path) ?? 0) === 0)
    .sort((a, b) => a.title.localeCompare(b.title));
  const ordered: LearningSkillDto[] = [];
  const visited = new Set<string>();

  while (ready.length > 0) {
    const next = ready.shift()!;
    if (visited.has(next.path)) continue;
    visited.add(next.path);
    ordered.push(next);
    const unlocked = (dependents.get(next.path) ?? [])
      .map((p) => byPath.get(p)!)
      .filter(Boolean);
    for (const child of unlocked) {
      const deg = (inDegree.get(child.path) ?? 1) - 1;
      inDegree.set(child.path, deg);
      if (deg === 0) {
        ready.push(child);
        ready.sort((a, b) => a.title.localeCompare(b.title));
      }
    }
  }

  for (const s of [...skills].sort((a, b) => a.title.localeCompare(b.title))) {
    if (!visited.has(s.path)) ordered.push(s);
  }
  return ordered;
}

@Injectable()
export class LearningStore {
  private readonly api = inject(LearningApiService);
  private readonly shell = inject(ShellStore);

  public readonly loading = signal<boolean>(true);
  public readonly error = signal<string | null>(null);
  public readonly data = signal<LearningViewDto | null>(null);
  public readonly activeTab = signal<LearningTab>('overview');
  public readonly courseStatusFilter =
    signal<LearningCourseStatusFilter>('all');
  public readonly trackFilter = signal<string>('all');
  public readonly searchQuery = signal<string>('');
  public readonly selection = signal<LearningSelection>(null);
  public readonly highlightedPrereq = signal<string | null>(null);

  public readonly vaultName = computed(() => this.data()?.vaultName ?? '');
  public readonly profile = computed(() => this.data()?.profile ?? null);
  public readonly skills = computed(() => this.data()?.skills ?? []);
  public readonly courses = computed(() => this.data()?.courses ?? []);

  public readonly skillByPath = computed(() => {
    return new Map(this.skills().map((s) => [s.path, s]));
  });

  public readonly courseByPath = computed(() => {
    return new Map(this.courses().map((c) => [c.path, c]));
  });

  public readonly unlocksByPath = computed(() => {
    const map = new Map<string, LearningSkillRefDto[]>();
    for (const s of this.skills()) map.set(s.path, []);
    for (const s of this.skills()) {
      for (const dep of s.dependsOn) {
        const list = map.get(dep.path);
        if (list) {
          list.push({
            path: s.path,
            title: s.title,
            track: s.track,
            mastery: s.mastery,
            level: s.level,
            targetLevel: s.targetLevel,
          });
        }
      }
    }
    return map;
  });

  public readonly tracks = computed<string[]>(() => {
    const priorities = this.profile()?.priorities ?? [];
    const priorityRank = new Map(
      priorities.map((p, idx) => [p.toLowerCase(), idx]),
    );
    const set = new Set(this.skills().map((s) => s.track || 'General'));
    return [...set].sort((a, b) => {
      const ra = priorityRank.get(a.toLowerCase());
      const rb = priorityRank.get(b.toLowerCase());
      if (ra !== undefined && rb !== undefined && ra !== rb) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return a.localeCompare(b);
    });
  });

  public readonly filteredSkills = computed<LearningSkillDto[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const track = this.trackFilter();
    return this.skills().filter((s) => {
      if (track !== 'all' && (s.track || 'General') !== track) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.track.toLowerCase().includes(q) ||
        s.targetLevel.toLowerCase().includes(q) ||
        s.linkedCourses.some((c) => c.title.toLowerCase().includes(q))
      );
    });
  });

  public readonly trackGroups = computed<LearningTrackGroup[]>(() => {
    const byTrack = new Map<string, LearningSkillDto[]>();
    for (const s of this.filteredSkills()) {
      const key = s.track || 'General';
      const list = byTrack.get(key) ?? [];
      list.push(s);
      byTrack.set(key, list);
    }
    return this.tracks()
      .filter((t) => byTrack.has(t))
      .map((track) => ({
        track,
        skills: topologicalSortTrack(byTrack.get(track)!),
      }));
  });

  public readonly filteredCourses = computed<LearningCourseDto[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const status = this.courseStatusFilter();
    return this.courses().filter((c) => {
      if (status !== 'all' && c.status !== status) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.platform ?? '').toLowerCase().includes(q) ||
        (c.targetPeriod ?? '').toLowerCase().includes(q) ||
        c.linkedSkills.some((s) => s.title.toLowerCase().includes(q))
      );
    });
  });

  public readonly courseStatusCounts = computed<
    Record<LearningCourseStatusFilter, number>
  >(() => {
    const counts: Record<LearningCourseStatusFilter, number> = {
      all: this.courses().length,
      active: 0,
      planned: 0,
      completed: 0,
      paused: 0,
    };
    for (const c of this.courses()) counts[c.status] += 1;
    return counts;
  });

  public readonly courseStatusGroups = computed<LearningCourseStatusGroup[]>(
    () => {
      const filter = this.courseStatusFilter();
      const filtered = this.filteredCourses();
      const statuses =
        filter === 'all'
          ? COURSE_STATUS_ORDER
          : COURSE_STATUS_ORDER.filter((g) => g.status === filter);
      return statuses
        .map(({ status, label }) => {
          const list = filtered
            .filter((c) => c.status === status)
            .sort((a, b) => {
              if (status === 'planned') {
                const pa = a.targetPeriod ?? '9999';
                const pb = b.targetPeriod ?? '9999';
                if (pa !== pb) return pa.localeCompare(pb);
              }
              return a.title.localeCompare(b.title);
            });
          return { status, label, courses: list };
        })
        .filter((g) => g.courses.length > 0);
    },
  );

  public readonly selectedSkill = computed<LearningSkillDto | null>(() => {
    const sel = this.selection();
    if (!sel || sel.kind !== 'skill') return null;
    return this.skillByPath().get(sel.path) ?? null;
  });

  public readonly selectedCourse = computed<LearningCourseDto | null>(() => {
    const sel = this.selection();
    if (!sel || sel.kind !== 'course') return null;
    return this.courseByPath().get(sel.path) ?? null;
  });

  public readonly skillsMasteredCount = computed(
    () => this.skills().filter((s) => s.mastery >= 80).length,
  );

  public readonly averageMastery = computed(() => {
    const list = this.skills();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, s) => acc + s.mastery, 0);
    return Math.round(sum / list.length);
  });

  public readonly activeCoursesCount = computed(
    () => this.courses().filter((c) => c.status === 'active').length,
  );

  public readonly conceptsDistilledCount = computed(() => {
    const seen = new Set<string>();
    for (const s of this.skills()) {
      for (const c of s.linkedConcepts) seen.add(c.path);
    }
    for (const c of this.courses()) {
      for (const concept of c.concepts) seen.add(concept.path);
    }
    return seen.size;
  });

  public readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.courseStatusFilter() !== 'all' ||
      this.trackFilter() !== 'all',
  );

  constructor() {
    effect(() => {
      this.shell.refreshCount();
      void this.refresh();
    });
  }

  public async refresh(opts?: { silent?: boolean }): Promise<void> {
    if (!opts?.silent) {
      this.loading.set(true);
    }
    this.error.set(null);
    try {
      const dto = await firstValueFrom(this.api.getLearning());
      this.data.set(dto);
      const sel = this.selection();
      if (
        sel?.kind === 'skill' &&
        !dto.skills.some((s) => s.path === sel.path)
      ) {
        this.selection.set(null);
      }
      if (
        sel?.kind === 'course' &&
        !dto.courses.some((c) => c.path === sel.path)
      ) {
        this.selection.set(null);
      }
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Failed to load learning area',
      );
    } finally {
      this.loading.set(false);
    }
  }

  public setActiveTab(tab: string): void {
    if (tab === 'overview' || tab === 'skills' || tab === 'courses') {
      this.activeTab.set(tab);
    }
  }

  public setCourseStatusFilter(status: LearningCourseStatusFilter): void {
    this.courseStatusFilter.set(status);
  }

  public setTrackFilter(track: string): void {
    this.trackFilter.set(track);
  }

  public setSearchQuery(query: string): void {
    this.searchQuery.set(query);
  }

  public clearFilters(): void {
    this.searchQuery.set('');
    this.courseStatusFilter.set('all');
    this.trackFilter.set('all');
  }

  public selectSkill(path: string): void {
    this.selection.set({ kind: 'skill', path });
  }

  public selectCourse(path: string): void {
    this.selection.set({ kind: 'course', path });
  }

  public clearSelection(): void {
    this.selection.set(null);
  }

  public setHighlightedPrereq(path: string | null): void {
    this.highlightedPrereq.set(path);
  }
}
