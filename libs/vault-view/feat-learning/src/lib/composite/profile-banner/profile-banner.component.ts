import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { LearningProfileDto } from '@askesis/vault-view-data-access';
import {
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  TagAtomComponent,
} from '@askesis/vault-view-ui';

@Component({
  selector: 'vault-learning-profile-banner',
  imports: [EyebrowAtomComponent, NoteLinksMoleculeComponent, TagAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-banner.component.html',
  styleUrl: './profile-banner.component.css',
})
export class LearningProfileBannerCompositeComponent {
  public readonly profile = input<LearningProfileDto | null>(null);
  public readonly vaultName = input.required<string>();
  public readonly skillsMastered = input<number>(0);
  public readonly skillsTotal = input<number>(0);
  public readonly averageMastery = input<number>(0);
  public readonly activeCourses = input<number>(0);
  public readonly conceptsDistilled = input<number>(0);

  public readonly visiblePriorities = computed(
    () => this.profile()?.priorities.slice(0, 5) ?? [],
  );

  public readonly extraPrioritiesCount = computed(() =>
    Math.max(0, (this.profile()?.priorities.length ?? 0) - 5),
  );

  public readonly platformsLabel = computed(() =>
    (this.profile()?.preferredPlatforms ?? []).join(' · '),
  );
}
