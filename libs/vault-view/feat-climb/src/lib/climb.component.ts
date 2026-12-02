import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import {
  ClimbStore,
  ShellStore,
  type ClimbTab,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';
import { ClimbDrawTabSmartComponent } from './smart/climb-draw-tab/climb-draw-tab.component.js';
import { ClimbSketchTabSmartComponent } from './smart/climb-sketch-tab/climb-sketch-tab.component.js';
import { ClimbStairsTabCompositeComponent } from './composite/climb-stairs-tab/climb-stairs-tab.component.js';

@Component({
  selector: 'vault-climb-feature',
  imports: [
    ButtonAtomComponent,
    SegmentedGroupMoleculeComponent,
    ClimbStairsTabCompositeComponent,
    ClimbDrawTabSmartComponent,
    ClimbSketchTabSmartComponent,
  ],
  providers: [ClimbStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  templateUrl: './climb.component.html',
  styleUrl: './climb.component.css',
})
export class ClimbFeatureComponent {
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
            'input,textarea,select,[contenteditable],vault-climb-board-smart',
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
