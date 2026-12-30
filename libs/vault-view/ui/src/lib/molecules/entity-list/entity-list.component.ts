import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { ButtonAtomComponent } from '../../atoms/button/button.component.js';
import { StatusPillAtomComponent } from '../../atoms/status-pill/status-pill.component.js';

export type EntityListShape =
  'circle' | 'square' | 'diamond' | 'hexagon' | 'pill';

export interface EntityListItem {
  id: string;
  title: string;
  subtitle?: string;
  color: string;
  shape?: EntityListShape;
  badgeLabel?: string;
  badgeColor?: string;
}

@Component({
  selector: 'vault-entity-list',
  imports: [ButtonAtomComponent, StatusPillAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items().length) {
      <ul class="entity-list" [class.compact]="compact()">
        @for (item of visibleItems(); track item.id) {
          <li>
            <button
              type="button"
              class="entity-row"
              (click)="selectItem.emit(item.id)"
            >
              <i
                class="mark"
                [class.sq]="item.shape === 'square'"
                [class.dia]="item.shape === 'diamond'"
                [class.hex]="item.shape === 'hexagon'"
                [class.pill]="item.shape === 'pill'"
                [style.background]="item.color"
                aria-hidden="true"
              ></i>
              <span class="grow">
                <b>{{ item.title }}</b>
                @if (item.subtitle) {
                  <small>{{ item.subtitle }}</small>
                }
              </span>
              @if (item.badgeLabel) {
                <vault-status-pill
                  [label]="item.badgeLabel"
                  [color]="item.badgeColor || item.color"
                />
              }
            </button>
          </li>
        }
      </ul>
      @if (hasMore()) {
        <div class="toggle-wrap">
          <vault-button size="sm" (clicked)="toggleExpanded()">
            {{ expanded() ? 'Show fewer' : 'Show all ' + items().length }}
          </vault-button>
        </div>
      }
    } @else if (emptyText(); as text) {
      <p class="empty">{{ text }}</p>
    }
  `,
  styleUrl: './entity-list.component.css',
})
export class EntityListMoleculeComponent {
  public readonly items = input.required<readonly EntityListItem[]>();
  public readonly emptyText = input<string | null>(null);
  public readonly limit = input<number | null>(null);
  public readonly compact = input<boolean>(false);

  public readonly selectItem = output<string>();

  public readonly expanded = signal(false);

  public readonly hasMore = computed(() => {
    const cap = this.limit();
    return cap !== null && cap > 0 && this.items().length > cap;
  });

  public readonly visibleItems = computed(() => {
    const list = this.items();
    const cap = this.limit();
    if (this.expanded() || cap === null || cap <= 0 || list.length <= cap) {
      return list;
    }
    return list.slice(0, cap);
  });

  public toggleExpanded(): void {
    this.expanded.update((v) => !v);
  }
}
