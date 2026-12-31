import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ShellStore } from '@askesis/vault-view-data-access';
import {
  HeaderShellComponent,
  type ShellNavItem,
} from '@askesis/vault-view-ui';
import { handleShellShortcut } from './shell-shortcuts.js';

@Component({
  selector: 'vault-root',
  imports: [RouterOutlet, HeaderShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  template: `
    <vault-shell-header
      [theme]="shell.theme()"
      [present]="shell.present()"
      [navItems]="navItems"
      (themeToggle)="shell.toggleTheme()"
      (presentToggle)="shell.togglePresent()"
      (refreshClick)="shell.triggerRefresh()"
    />
    <main class="vault-main">
      <router-outlet />
    </main>
  `,
  styleUrl: './app.component.css',
})
export class AppComponent {
  public readonly shell = inject(ShellStore);
  public readonly navItems: ShellNavItem[] = [
    { label: 'Graph', route: '/', title: 'Vault link graph' },
    { label: 'Plans', route: '/plans', title: 'Plans: goals and effort' },
    { label: 'Climb', route: '/climb', title: 'Climb: seven learning steps' },
    { label: 'Raw', route: '/raw', title: 'Raw: handwritten daily notes' },
    {
      label: 'Learning',
      route: '/learning',
      title: 'Learning: skills and course roadmap',
    },
    {
      label: 'Reading',
      route: '/reading',
      title: 'Reading: library shelves and recommendations',
    },
  ];

  public onKeydown(ev: KeyboardEvent): void {
    handleShellShortcut(ev, this.shell);
  }
}
