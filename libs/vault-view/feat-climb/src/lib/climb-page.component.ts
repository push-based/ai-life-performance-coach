import { Component, inject, signal } from '@angular/core';
import { ClimbStore, ShellStore } from '@ai-coach/vault-view-data-access';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';
import { ClimbDrawTabComponent } from './climb-draw-tab.component.js';
import { ClimbSketchTabComponent } from './climb-sketch-tab.component.js';
import { ClimbStairsTabComponent } from './climb-stairs-tab.component.js';

@Component({
  selector: 'vault-climb-page',
  imports: [
    ClimbStairsTabComponent,
    ClimbDrawTabComponent,
    ClimbSketchTabComponent,
  ],
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  template: `
    <div class="vault-climb-shell">
      <div class="vault-climb-bar">
        <span class="group-btns hide-present">
          <button
            type="button"
            class="btn"
            [attr.aria-pressed]="_store.tab() === 'stairs'"
            (click)="_store.setTab('stairs')"
          >
            Stairs
          </button>
          <button
            type="button"
            class="btn"
            [attr.aria-pressed]="_store.tab() === 'draw'"
            (click)="_store.setTab('draw')"
          >
            Draw
          </button>
          <button
            type="button"
            class="btn"
            [attr.aria-pressed]="_store.tab() === 'sketch'"
            (click)="_store.setTab('sketch')"
          >
            Sketch
          </button>
        </span>

        @if (_store.data()?.books?.length) {
          <select
            class="hide-present"
            title="Book"
            [value]="_store.book() ?? ''"
            (change)="_store.selectBook($any($event.target).value)"
          >
            @for (b of _store.data()!.books; track b.book) {
              <option [value]="b.book">
                {{ b.kind === 'topic' ? 'Topic: ' + b.book : b.book }}
              </option>
            }
          </select>
        }

        <span class="spacer"></span>

        @if (_store.tab() === 'stairs') {
          <button
            type="button"
            class="btn"
            title="Draw the stairs one step at a time (A)"
            (click)="triggerAnimate()"
          >
            Animate
          </button>
        }
      </div>

      @if (_store.error(); as err) {
        <div class="error">{{ err }}</div>
      } @else if (_store.data(); as view) {
        <div class="vault-climb-body">
          @if (_store.tab() === 'stairs') {
            <vault-climb-stairs-tab
              [concepts]="_store.filteredConcepts()"
              [selectedConcept]="_store.selectedConcept()"
              [selectedPath]="_store.selected()"
              [book]="_store.book()"
              [vaultName]="view.vaultName"
              [animateTick]="animateTick()"
              (conceptSelect)="_store.selectConcept($event)"
            />
          } @else if (_store.tab() === 'draw') {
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
  public readonly _store = inject(ClimbStore);
  private readonly _shell = inject(ShellStore);
  public readonly animateTick = signal(0);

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
    if ((ev.key === 'p' || ev.key === 'P') && this._store.tab() !== 'stairs') {
      this._store.setTab('stairs');
      this._shell.setPresent(true);
      return;
    }
    if ((ev.key === 'a' || ev.key === 'A') && this._store.tab() === 'stairs') {
      this.triggerAnimate();
      return;
    }
    if (
      this._store.tab() === 'stairs' &&
      (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')
    ) {
      const list = this._store.filteredConcepts();
      const idx = list.findIndex((c) => c.path === this._store.selected());
      const next =
        list[
          Math.max(
            0,
            Math.min(list.length - 1, idx + (ev.key === 'ArrowDown' ? 1 : -1)),
          )
        ];
      if (next) {
        this._store.selectConcept(next.path);
        ev.preventDefault();
      }
    }
  }
}
