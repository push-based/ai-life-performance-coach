import { describe, expect, it, vi } from 'vitest';
import {
  handleShellShortcut,
  type ShellShortcutEvent,
  type ShellShortcutTarget,
} from './shell-shortcuts.js';

function createEvent(
  overrides: Partial<ShellShortcutEvent> = {},
): ShellShortcutEvent & { preventDefault: ReturnType<typeof vi.fn> } {
  const preventDefault = vi.fn();
  return {
    key: '',
    target: { tagName: 'DIV' } as unknown as EventTarget,
    preventDefault,
    ...overrides,
  };
}

function createShell(present = false): ShellShortcutTarget & {
  togglePresent: ReturnType<typeof vi.fn>;
  setPresent: ReturnType<typeof vi.fn>;
} {
  let active = present;
  const togglePresent = vi.fn(() => {
    active = !active;
  });
  const setPresent = vi.fn((next: boolean) => {
    active = next;
  });
  return {
    present: () => active,
    togglePresent,
    setPresent,
  };
}

describe('handleShellShortcut', () => {
  it('toggles presentation mode on p and P', () => {
    const shell = createShell(false);
    const lower = createEvent({ key: 'p' });
    const upper = createEvent({ key: 'P' });

    expect(handleShellShortcut(lower, shell)).toBe(true);
    expect(lower.preventDefault).toHaveBeenCalledTimes(1);
    expect(shell.togglePresent).toHaveBeenCalledTimes(1);

    expect(handleShellShortcut(upper, shell)).toBe(true);
    expect(upper.preventDefault).toHaveBeenCalledTimes(1);
    expect(shell.togglePresent).toHaveBeenCalledTimes(2);
  });

  it('exits presentation mode on Escape only when active', () => {
    const inactiveShell = createShell(false);
    const escWhileInactive = createEvent({ key: 'Escape' });
    expect(handleShellShortcut(escWhileInactive, inactiveShell)).toBe(false);
    expect(escWhileInactive.preventDefault).not.toHaveBeenCalled();
    expect(inactiveShell.setPresent).not.toHaveBeenCalled();

    const activeShell = createShell(true);
    const escWhileActive = createEvent({ key: 'Escape' });
    expect(handleShellShortcut(escWhileActive, activeShell)).toBe(true);
    expect(escWhileActive.preventDefault).toHaveBeenCalledTimes(1);
    expect(activeShell.setPresent).toHaveBeenCalledWith(false);
  });

  it('ignores shortcuts with modifier keys or inside editable targets', () => {
    const shell = createShell(true);
    const withCtrl = createEvent({ key: 'p', ctrlKey: true });
    const withMeta = createEvent({ key: 'p', metaKey: true });
    const inInput = createEvent({
      key: 'p',
      target: { tagName: 'INPUT' } as unknown as EventTarget,
    });
    const inEditable = createEvent({
      key: 'Escape',
      target: { isContentEditable: true } as unknown as EventTarget,
    });

    for (const ev of [withCtrl, withMeta, inInput, inEditable]) {
      expect(handleShellShortcut(ev, shell)).toBe(false);
      expect(ev.preventDefault).not.toHaveBeenCalled();
    }
    expect(shell.togglePresent).not.toHaveBeenCalled();
    expect(shell.setPresent).not.toHaveBeenCalled();
  });

  it('ignores unrelated keys', () => {
    const shell = createShell(false);
    const ev = createEvent({ key: 'k' });
    expect(handleShellShortcut(ev, shell)).toBe(false);
    expect(ev.preventDefault).not.toHaveBeenCalled();
  });
});
