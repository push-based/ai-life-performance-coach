import { Component, inject, signal } from '@angular/core';
import {
  ClimbStore,
  ShellStore,
  type ClimbTab,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonComponent,
  SegmentedGroupComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';
import { ClimbDrawTabComponent } from '../climb-draw-tab/climb-draw-tab.component.js';
import { ClimbSketchTabComponent } from '../climb-sketch-tab/climb-sketch-tab.component.js';
import { ClimbStairsTabComponent } from '../climb-stairs-tab/climb-stairs-tab.component.js';

@Component({
  selector: 'vault-climb-page',
  imports: [
    ButtonComponent,
    SegmentedGroupComponent,
    ClimbStairsTabComponent,
    ClimbDrawTabComponent,
    ClimbSketchTabComponent,
  ],
  providers: [ClimbStore],
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  template: `
    <div class="vault-climb-shell">
      <div class="vault-climb-bar">
        <vault-segmented-group
          class="hide-present"
          [options]="tabOptions"
          [value]="store.tab()"
          ariaLabel="Climb view"
          (valueChange)="onTabChange($event)"
        />

        @if (store.data()?.books?.length) {
          <select
            class="hide-present"
            title="Book"
            [value]="store.book() ?? ''"
            (change)="store.selectBook($any($event.target).value)"
          >
            @for (b of store.data()!.books; track b.book) {
              <option [value]="b.book">
                {{ b.kind === 'topic' ? 'Topic: ' + b.book : b.book }}
              </option>
            }
          </select>
        }

        <span class="spacer"></span>

        @if (store.tab() === 'stairs') {
          <vault-button
            title="Draw the stairs one step at a time (A)"
            (clicked)="triggerAnimate()"
          >
            Animate
          </vault-button>
        }
      </div>

      @if (store.error(); as err) {
        <div class="error">{{ err }}</div>
      } @else if (store.data(); as view) {
        <div class="vault-climb-body">
          @if (store.tab() === 'stairs') {
            <vault-climb-stairs-tab
              [concepts]="store.filteredConcepts()"
              [selectedConcept]="store.selectedConcept()"
              [selectedPath]="store.selected()"
              [book]="store.book()"
              [vaultName]="view.vaultName"
              [animateTick]="animateTick()"
              (conceptSelect)="store.selectConcept($event)"
            />
          } @else if (store.tab() === 'draw') {
            <vault-climb-draw-tab />
          } @else {
            <vault-climb-sketch-tab />
          }
        </div>
      }
    </div>
  `,
  styleUrl: './climb-page.component.css',
})
export class ClimbPageComponent {
  public readonly store = inject(ClimbStore);
  private readonly shell = inject(ShellStore);
  public readonly animateTick = signal(0);
  public readonly tabOptions: readonly SegmentedOption<ClimbTab>[] = [
    { value: 'stairs', label: 'Stairs' },
    { value: 'draw', label: 'Draw' },
    { value: 'sketch', label: 'Sketch' },
  ];

  public onTabChange(tab: string): void {
    this.store.setTab(tab as ClimbTab);
  }

  public triggerAnimate(): void {
    this.animateTick.update((n) => n + 1);
  }

  public onKeydown(ev: KeyboardEvent): void {
    const path = ev.composedPath ? ev.composedPath() : [ev.target];
    if (
      path.some(
        (n) =>
          n instanceof Element &&
          n.matches(
            'input,textarea,select,[contenteditable],vault-climb-board',
          ),
      )
    ) {
      return;
    }
    if (!isGlobalShortcut(ev)) return;
    if ((ev.key === 'p' || ev.key === 'P') && this.store.tab() !== 'stairs') {
      this.store.setTab('stairs');
      this.shell.setPresent(true);
      return;
    }
    if ((ev.key === 'a' || ev.key === 'A') && this.store.tab() === 'stairs') {
      this.triggerAnimate();
      return;
    }
    if (
      this.store.tab() === 'stairs' &&
      (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')
    ) {
      const list = this.store.filteredConcepts();
      const idx = list.findIndex((c) => c.path === this.store.selected());
      const next =
        list[
          Math.max(
            0,
            Math.min(list.length - 1, idx + (ev.key === 'ArrowDown' ? 1 : -1)),
          )
        ];
      if (next) {
        this.store.selectConcept(next.path);
        ev.preventDefault();
      }
    }
  }
}
