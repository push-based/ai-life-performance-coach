import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ShellStore } from '@ai-coach/vault-view-data-access';
import {
  ShellHeaderComponent,
  type ShellNavItem,
} from '@ai-coach/vault-view-ui';
import { handleShellShortcut } from './shell-shortcuts.js';

@Component({
  selector: 'vault-root',
  imports: [RouterOutlet, ShellHeaderComponent],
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
  ];

  public onKeydown(ev: KeyboardEvent): void {
    handleShellShortcut(ev, this.shell);
  }
}
