import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type {
  ReadingKpiCounts,
  ReadingProfileDto,
} from '@askesis/vault-view-data-access';
import {
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  TagAtomComponent,
} from '@askesis/vault-view-ui';

const MAX_VISIBLE_PRIORITIES = 5;

@Component({
  selector: 'vault-reading-profile-banner',
  imports: [EyebrowAtomComponent, NoteLinksMoleculeComponent, TagAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-banner.component.html',
  styleUrl: './profile-banner.component.css',
})
export class ReadingProfileBannerCompositeComponent {
  public readonly profile = input<ReadingProfileDto | null>(null);
  public readonly vaultName = input.required<string>();
  public readonly kpis = input.required<ReadingKpiCounts>();

  public readonly visiblePriorities = computed(() =>
    (this.profile()?.priorities ?? []).slice(0, MAX_VISIBLE_PRIORITIES),
  );

  public readonly overflowCount = computed(() =>
    Math.max(
      0,
      (this.profile()?.priorities.length ?? 0) - MAX_VISIBLE_PRIORITIES,
    ),
  );

  public readonly preferenceSummary = computed(() => {
    const p = this.profile();
    if (!p) return '';
    const parts = [...p.preferredPlatforms, ...p.preferences];
    return parts.join(' · ');
  });
}
