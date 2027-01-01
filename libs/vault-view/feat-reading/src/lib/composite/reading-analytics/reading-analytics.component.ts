import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type {
  ReadingAnalyticsBucketDto,
  ReadingAnalyticsDto,
  ReadingYearFilter,
} from '@askesis/vault-view-data-access';
import { EyebrowAtomComponent } from '@askesis/vault-view-ui';

interface BarRow {
  key: string;
  label: string;
  count: number;
  percent: number;
  clickable: boolean;
}

@Component({
  selector: 'vault-reading-analytics',
  imports: [EyebrowAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reading-analytics.component.html',
  styleUrl: './reading-analytics.component.css',
})
export class ReadingAnalyticsCompositeComponent {
  public readonly analytics = input.required<ReadingAnalyticsDto>();
  public readonly activeBucket = input<ReadingAnalyticsBucketDto | null>(null);
  public readonly yearFilter = input<ReadingYearFilter>('all');
  public readonly expanded = input<boolean>(true);

  public readonly toggleExpanded = output<void>();
  public readonly selectYear = output<string>();
  public readonly selectCategory = output<string>();

  public readonly isSingleYear = computed(() => {
    const yf = this.yearFilter();
    return yf !== 'all' && yf !== 'unscheduled';
  });

  public readonly eyebrowLabel = computed(() => {
    const yf = this.yearFilter();
    if (yf === 'all') return 'YEARLY RECAP · ALL YEARS';
    if (yf === 'unscheduled') return 'YEARLY RECAP · UNSCHEDULED';
    return `YEARLY RECAP · ${yf}`;
  });

  public readonly formatCaption = computed(() => {
    const bucket = this.activeBucket();
    if (!bucket || bucket.finishedCount === 0) return 'No finished items';
    const parts: string[] = [];
    if (bucket.byFormat.book > 0) {
      parts.push(
        `${bucket.byFormat.book} ${bucket.byFormat.book === 1 ? 'book' : 'books'}`,
      );
    }
    if (bucket.byFormat.article > 0) {
      parts.push(
        `${bucket.byFormat.article} ${bucket.byFormat.article === 1 ? 'article' : 'articles'}`,
      );
    }
    if (bucket.byFormat.comic > 0) {
      parts.push(
        `${bucket.byFormat.comic} ${bucket.byFormat.comic === 1 ? 'comic' : 'comics'}`,
      );
    }
    return parts.join(' · ');
  });

  public readonly avgRatingText = computed(() => {
    const bucket = this.activeBucket();
    if (!bucket || bucket.averageRating === null) return '—';
    return `${bucket.averageRating.toFixed(2)} ★`;
  });

  public readonly distillPercentText = computed(() => {
    const bucket = this.activeBucket();
    if (!bucket || bucket.distillCandidates === 0) return 'No candidates';
    const pct = Math.round(
      (bucket.distillConverted / bucket.distillCandidates) * 100,
    );
    return `${pct}% distilled`;
  });

  public readonly growthPercent = computed(() => {
    const bucket = this.activeBucket();
    if (!bucket || bucket.finishedCount === 0) return 0;
    return Math.round((bucket.byTrack.growth / bucket.finishedCount) * 100);
  });

  public readonly funPercent = computed(() => {
    const bucket = this.activeBucket();
    if (!bucket || bucket.finishedCount === 0) return 0;
    return 100 - this.growthPercent();
  });

  public readonly topCategories = computed<BarRow[]>(() => {
    const bucket = this.activeBucket();
    if (!bucket || bucket.categoryBreakdown.length === 0) return [];
    const top = bucket.categoryBreakdown.slice(0, 3);
    const max = top[0].count || 1;
    return top.map((entry) => ({
      key: entry.category,
      label: entry.category,
      count: entry.count,
      percent: Math.max(8, Math.round((entry.count / max) * 100)),
      clickable: true,
    }));
  });

  public readonly thirdColumnRows = computed<BarRow[]>(() => {
    const bucket = this.activeBucket();
    if (!bucket) return [];
    if (this.isSingleYear()) {
      const formats: { key: string; label: string; count: number }[] = [
        { key: 'book', label: 'Books', count: bucket.byFormat.book },
        { key: 'article', label: 'Articles', count: bucket.byFormat.article },
        { key: 'comic', label: 'Comics', count: bucket.byFormat.comic },
      ];
      const max = Math.max(1, ...formats.map((f) => f.count));
      return formats.map((f) => ({
        ...f,
        percent:
          f.count > 0 ? Math.max(8, Math.round((f.count / max) * 100)) : 0,
        clickable: false,
      }));
    }

    const years = this.analytics().byYear.slice(0, 3);
    if (years.length === 0) return [];
    const max = Math.max(1, ...years.map((y) => y.finishedCount));
    return years.map((y) => ({
      key: String(y.year),
      label: String(y.year),
      count: y.finishedCount,
      percent:
        y.finishedCount > 0
          ? Math.max(8, Math.round((y.finishedCount / max) * 100))
          : 0,
      clickable: true,
    }));
  });
}
