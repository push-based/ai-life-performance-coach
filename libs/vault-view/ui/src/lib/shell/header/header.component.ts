import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { ThemeMode } from '@askesis/vault-view-util';

export interface ShellNavItem {
  label: string;
  route: string;
  title: string;
  external?: boolean;
}

@Component({
  selector: 'vault-shell-header',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
})
export class HeaderShellComponent {
  public readonly title = input<string>('Vault');
  public readonly subtitle = input<string>('Second brain');
  public readonly theme = input<ThemeMode>('dark');
  public readonly present = input<boolean>(false);
  public readonly navItems = input<ShellNavItem[]>([
    { label: 'Graph', route: '/', title: 'Vault link graph', external: true },
    { label: 'Plans', route: '/plans', title: 'Plans: goals and effort' },
    { label: 'Climb', route: '/climb', title: 'Climb: seven learning steps' },
    { label: 'Raw', route: '/raw', title: 'Raw: handwritten daily notes' },
    {
      label: 'Learning',
      route: '/learning',
      title: 'Learning: skills and course roadmap',
    },
  ]);

  public readonly themeToggle = output<void>();
  public readonly presentToggle = output<void>();
  public readonly refreshClick = output<void>();
}
