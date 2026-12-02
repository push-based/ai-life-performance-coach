import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { graphNoteHref, obsidianUri } from '@ai-coach/vault-view-util';
import { ButtonAtomComponent } from '../../atoms/button/button.component.js';

export type NoteLinksVariant = 'link' | 'button';

@Component({
  selector: 'vault-note-links',
  imports: [ButtonAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() === 'button') {
      <span class="vault-note-links buttons">
        <vault-button [href]="obsidianHref()">{{
          obsidianLabel()
        }}</vault-button>
        @if (showGraph()) {
          <vault-button [href]="graphHref()">{{ graphLabel() }}</vault-button>
        }
      </span>
    } @else {
      <span class="vault-note-links inline">
        <a [href]="obsidianHref()">{{ obsidianLabel() }}</a>
        @if (showGraph()) {
          <a [href]="graphHref()">{{ graphLabel() }}</a>
        }
      </span>
    }
  `,
  styleUrl: './note-links.component.css',
})
export class NoteLinksMoleculeComponent {
  public readonly vaultName = input.required<string>();
  public readonly notePath = input.required<string>();
  public readonly obsidianLabel = input<string>('Open in Obsidian');
  public readonly showGraph = input<boolean>(false);
  public readonly graphLabel = input<string>('Show in graph');
  public readonly variant = input<NoteLinksVariant>('link');

  public readonly obsidianHref = computed(() =>
    obsidianUri(this.vaultName(), this.notePath()),
  );

  public readonly graphHref = computed(() => graphNoteHref(this.notePath()));
}
