import { Component, input, output } from '@angular/core';
import type { GoalNodeDto } from '@ai-coach/vault-view-data-access';
import { goalDisplayText } from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-goal-tree',
  template: `
    <ul class="vault-tree" [class.nested]="nested()">
      @for (g of goals(); track g.note + ':' + g.period + ':' + g.text) {
        <li>
          <div
            class="vault-goal"
            [class.selected]="selectedGoal() === g"
            [title]="g.level + ' ' + g.period"
            (click)="goalSelect.emit(g)"
          >
            <span class="vault-dot" [class]="g.status"></span>
            <span class="text">
              {{ displayWords(g.text) }}
              @if (ownerOf(g); as owner) {
                <span class="owner">{{ owner }}</span>
              }
            </span>
            <span class="vault-tag">{{ g.period }}</span>
            @if (g.slipped.length) {
              <span class="vault-tag slip">↻{{ g.slipped.length }}</span>
            }
          </div>
          @if (g.children.length) {
            <vault-goal-tree
              [goals]="g.children"
              [selectedGoal]="selectedGoal()"
              [nested]="true"
              (goalSelect)="goalSelect.emit($event)"
            />
          }
        </li>
      }
    </ul>
  `,
  styleUrl: './goal-tree.component.css',
})
export class GoalTreeComponent {
  public readonly goals = input.required<readonly GoalNodeDto[]>();
  public readonly selectedGoal = input<GoalNodeDto | null>(null);
  public readonly nested = input<boolean>(false);

  public readonly goalSelect = output<GoalNodeDto>();

  public displayWords(text: string): string {
    return goalDisplayText(text);
  }

  public ownerOf(g: GoalNodeDto): string | null {
    return g.owner.workstream || g.owner.project || g.owner.area || null;
  }
}
