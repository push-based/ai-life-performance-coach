import {
  isGlobalShortcut,
  type ShortcutEventLike,
} from '@ai-coach/vault-view-util';

export interface ShellShortcutEvent extends ShortcutEventLike {
  preventDefault(): void;
}

export interface ShellShortcutTarget {
  present(): boolean;
  togglePresent(): void;
  setPresent(active: boolean): void;
}

export function handleShellShortcut(
  ev: ShellShortcutEvent,
  shell: ShellShortcutTarget,
): boolean {
  if (!isGlobalShortcut(ev)) return false;
  if (ev.key === 'p' || ev.key === 'P') {
    ev.preventDefault();
    shell.togglePresent();
    return true;
  }
  if (ev.key === 'Escape' && shell.present()) {
    ev.preventDefault();
    shell.setPresent(false);
    return true;
  }
  return false;
}
