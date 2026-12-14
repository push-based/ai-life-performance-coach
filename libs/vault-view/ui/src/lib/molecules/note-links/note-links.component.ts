import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  InjectionToken,
  input,
  signal,
} from '@angular/core';
import { graphNoteHref, obsidianUri } from '@ai-coach/vault-view-util';
import { ButtonAtomComponent } from '../../atoms/button/button.component.js';

export type NoteLinksVariant = 'link' | 'button' | 'icon';

export interface ObsidianOpenResult {
  ok: boolean;
  error?: string;
}

export type ObsidianOpener = (
  notePath: string,
  obsidianHref: string,
) => Promise<ObsidianOpenResult>;

export const OBSIDIAN_OPENER = new InjectionToken<ObsidianOpener>(
  'VAULT_OBSIDIAN_OPENER',
);

@Component({
  selector: 'vault-note-links',
  imports: [ButtonAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() === 'icon') {
      <span class="vault-note-links buttons">
        <a
          class="icon-btn obsidian-icon-btn"
          [href]="obsidianHref()"
          [title]="openError() || obsidianLabel()"
          [attr.aria-label]="obsidianLabel()"
          (click)="onObsidianClick($event)"
        >
          <svg
            class="obsidian-icon"
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M15.8 2.4 7.9 5.5 4.2 13.7l4.3 7.6 7.8.3 3.5-7.4-4-11.8Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
            />
            <path
              d="M15.8 2.4 11.2 10l5.1 11.6M7.9 5.5 11.2 10l-7 3.7m7-3.7 8.6 4.2"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
        </a>
      </span>
    } @else if (variant() === 'button') {
      <span class="vault-note-links buttons">
        <vault-button
          [href]="obsidianHref()"
          [title]="openError() || 'Open in Obsidian'"
          (clicked)="onObsidianClick($event)"
        >
          <svg
            class="obsidian-icon"
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M15.8 2.4 7.9 5.5 4.2 13.7l4.3 7.6 7.8.3 3.5-7.4-4-11.8Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
            />
            <path
              d="M15.8 2.4 11.2 10l5.1 11.6M7.9 5.5 11.2 10l-7 3.7m7-3.7 8.6 4.2"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
          <span>{{ obsidianLabel() }}</span>
        </vault-button>
        @if (showGraph()) {
          <vault-button [href]="graphHref()">{{ graphLabel() }}</vault-button>
        }
      </span>
    } @else {
      <span class="vault-note-links inline">
        <a
          class="obsidian-inline-link"
          [href]="obsidianHref()"
          [title]="openError() || 'Open in Obsidian'"
          (click)="onObsidianClick($event)"
        >
          <svg
            class="obsidian-icon"
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M15.8 2.4 7.9 5.5 4.2 13.7l4.3 7.6 7.8.3 3.5-7.4-4-11.8Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
            />
            <path
              d="M15.8 2.4 11.2 10l5.1 11.6M7.9 5.5 11.2 10l-7 3.7m7-3.7 8.6 4.2"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
          <span>{{ obsidianLabel() }}</span>
        </a>
        @if (showGraph()) {
          <a [href]="graphHref()">{{ graphLabel() }}</a>
        }
      </span>
    }
    @if (openError(); as error) {
      <span class="open-error" role="status">{{ error }}</span>
    }
  `,
  styleUrl: './note-links.component.css',
})
export class NoteLinksMoleculeComponent {
  private readonly opener = inject(OBSIDIAN_OPENER, { optional: true });

  public readonly vaultName = input.required<string>();
  public readonly notePath = input.required<string>();
  public readonly obsidianLabel = input<string>('Open in Obsidian');
  public readonly showGraph = input<boolean>(false);
  public readonly graphLabel = input<string>('Show in graph');
  public readonly variant = input<NoteLinksVariant>('link');

  public readonly openError = signal<string | null>(null);

  public readonly obsidianHref = computed(() =>
    obsidianUri(this.vaultName(), this.notePath()),
  );

  public readonly graphHref = computed(() => graphNoteHref(this.notePath()));

  public async onObsidianClick(ev: MouseEvent): Promise<void> {
    if (!this.opener) return;
    if (
      ev.defaultPrevented ||
      ev.button !== 0 ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.shiftKey ||
      ev.altKey
    ) {
      return;
    }
    ev.preventDefault();
    this.openError.set(null);
    const result = await this.opener(this.notePath(), this.obsidianHref());
    if (!result.ok) {
      this.openError.set(
        result.error ??
          'Could not open Obsidian. Check that the obsidian:// handler is registered.',
      );
    }
  }
}
