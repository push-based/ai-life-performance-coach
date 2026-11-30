import {
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import type { ClimbConceptDto } from '@ai-coach/vault-view-data-access';
import {
  CLIMB_STEP_HEADERS,
  CLIMB_STEPS,
  obsidianUri,
  stairBox,
  type ClimbStepName,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-climb-stairs-tab',
  template: `
    <div class="vault-stairs-tab">
      <div class="list">
        <h2>Concepts</h2>
        <table>
          <thead>
            <tr>
              <th>Concept</th>
              @for (h of headers; track h.step) {
                <th [title]="h.label">{{ h.short }}</th>
              }
              <th>Next</th>
            </tr>
          </thead>
          <tbody>
            @for (section of groupedConcepts(); track section.group) {
              @if (showGroupHeaders()) {
                <tr class="group-row">
                  <td colspan="9">{{ section.group }}</td>
                </tr>
              }
              @for (c of section.items; track c.path) {
                <tr
                  class="concept"
                  [class.selected]="c.path === selectedPath()"
                  (click)="conceptSelect.emit(c.path)"
                >
                  <td>{{ c.title }}</td>
                  @for (s of steps; track s) {
                    <td class="cell" [title]="pipTitle(c, s)">
                      <span [class]="pipClass(c, s)"></span>
                    </td>
                  }
                  <td class="next">
                    {{ c.next ? 'next: ' + c.next : 'done' }}
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
        @if (!concepts().length) {
          <p class="empty faint">
            No concept notes yet. create_concept writes them.
          </p>
        }
      </div>

      <div class="stage">
        @if (selectedConcept(); as c) {
          <h3>{{ c.title }}</h3>
          <p class="muted">{{ stageSubtitle(c) }}</p>
          <svg
            class="stair"
            viewBox="0 0 760 420"
            role="img"
            [attr.aria-label]="chartLabel(c)"
          >
            @for (s of steps; track s; let i = $index) {
              @let box = boxAt(i);
              @let done = c.steps[s];
              <g [class]="stepClass(c, s, i)">
                <title>{{ stepTooltip(c, s) }}</title>
                <rect
                  [attr.x]="box.x"
                  [attr.y]="box.y"
                  [attr.width]="box.width"
                  [attr.height]="box.height"
                  rx="8"
                />
                <text
                  [attr.x]="box.centerX"
                  [attr.y]="box.y + 26"
                  text-anchor="middle"
                >
                  {{ s.toUpperCase() }}
                </text>
                @if (done) {
                  <text
                    class="date"
                    [attr.x]="box.centerX"
                    [attr.y]="box.y + 44"
                    text-anchor="middle"
                  >
                    {{ done.date }}
                  </text>
                }
              </g>
            }
            <g class="labels">
              <text x="4" y="412">fluency</text>
              <text x="756" y="412" text-anchor="end">mastery</text>
            </g>
          </svg>

          <dl class="facts">
            <dt>Next</dt>
            <dd>{{ c.next || 'all seven steps done' }}</dd>
            @if (c.skipped.length) {
              <dt>Skipped</dt>
              <dd>{{ c.skipped.join(', ') }}</dd>
            }
            <dt>Teach</dt>
            <dd>
              {{
                c.steps.teach
                  ? 'done ' + c.steps.teach.date
                  : c.teach.ok
                    ? 'unlocked'
                    : c.teach.reason
              }}
            </dd>
            @if (c.books && c.books.length > 1) {
              <dt>Books</dt>
              <dd>{{ booksSummary(c) }}</dd>
            }
            <dt>Summary</dt>
            <dd>
              {{
                c.current
                  ? 'climb: matches the evidence'
                  : 'climb: differs from the evidence; run rebuild_climb'
              }}
            </dd>
            <dt>Note</dt>
            <dd>
              <a [href]="obsidianHref(c.path)">{{ c.path }}</a>
            </dd>
          </dl>
        } @else {
          <p class="faint">Pick a concept.</p>
        }
      </div>
    </div>
  `,
  styleUrl: './climb-stairs-tab.component.css',
})
export class ClimbStairsTabComponent {
  public readonly concepts = input.required<readonly ClimbConceptDto[]>();
  public readonly selectedConcept = input<ClimbConceptDto | null>(null);
  public readonly selectedPath = input<string | null>(null);
  public readonly book = input<string | null>(null);
  public readonly vaultName = input.required<string>();
  public readonly animateTick = input<number>(0);

  public readonly conceptSelect = output<string>();

  public readonly steps = CLIMB_STEPS;
  public readonly headers = CLIMB_STEP_HEADERS;
  private readonly revealedSteps = signal<number>(CLIMB_STEPS.length);
  private timers: ReturnType<typeof setTimeout>[] = [];

  public readonly groupedConcepts = computed(() => {
    const byGroup = new Map<string, ClimbConceptDto[]>();
    const currentBook = this.book();
    for (const c of this.concepts()) {
      const key = (currentBook && c.groups?.[currentBook]) || 'No group';
      const list = byGroup.get(key) ?? [];
      list.push(c);
      byGroup.set(key, list);
    }
    return [...byGroup.entries()].map(([group, items]) => ({ group, items }));
  });

  public readonly showGroupHeaders = computed(() => {
    const groups = this.groupedConcepts();
    return groups.length > 1 || (groups[0] && groups[0].group !== 'No group');
  });

  constructor() {
    effect(() => {
      const tick = this.animateTick();
      this.clearTimers();
      if (tick === 0) {
        this.revealedSteps.set(CLIMB_STEPS.length);
        return;
      }
      this.revealedSteps.set(0);
      CLIMB_STEPS.forEach((_, i) => {
        const timer = setTimeout(
          () => {
            this.revealedSteps.set(i + 1);
          },
          350 + i * 650,
        );
        this.timers.push(timer);
      });
    });
  }

  public boxAt(index: number) {
    return stairBox(index);
  }

  public pipClass(c: ClimbConceptDto, step: ClimbStepName): string {
    if (c.steps[step]) return step === 'teach' ? 'pip teach' : 'pip done';
    return c.skipped.includes(step) ? 'pip skipped' : 'pip';
  }

  public pipTitle(c: ClimbConceptDto, step: ClimbStepName): string {
    const done = c.steps[step];
    if (done) return `${step}: ${done.date} · ${done.evidence}`;
    return c.skipped.includes(step) ? `${step}: skipped` : `${step}: open`;
  }

  public stepClass(
    c: ClimbConceptDto,
    step: ClimbStepName,
    index: number,
  ): string {
    const done = Boolean(c.steps[step]);
    return [
      'step',
      step === 'teach' ? 'teach' : '',
      done ? 'done' : '',
      !done && c.skipped.includes(step) ? 'skipped' : '',
      index >= this.revealedSteps() ? 'hide' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  public stepTooltip(c: ClimbConceptDto, step: ClimbStepName): string {
    const done = c.steps[step];
    if (done) return `${step} · ${done.date}\n${done.evidence}`;
    return c.skipped.includes(step) ? `${step} · skipped` : `${step} · open`;
  }

  public chartLabel(c: ClimbConceptDto): string {
    const count = CLIMB_STEPS.filter((s) => Boolean(c.steps[s])).length;
    return `${c.title}: ${count} of 7 steps done`;
  }

  public stageSubtitle(c: ClimbConceptDto): string {
    const current = this.book();
    const book =
      current && (c.books ?? []).includes(current) ? current : c.book;
    return [book, (book && c.groups?.[book]) || null]
      .filter(Boolean)
      .join(' · ');
  }

  public booksSummary(c: ClimbConceptDto): string {
    return (c.books ?? [])
      .map((b) => `${b}: ${c.groups?.[b] || 'not grouped yet'}`)
      .join(' · ');
  }

  public obsidianHref(path: string): string {
    return obsidianUri(this.vaultName(), path);
  }

  private clearTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
