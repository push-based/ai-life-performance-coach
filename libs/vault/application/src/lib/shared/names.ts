const UNSAFE = /[\\/:*?"<>|#^[\]]/g;

export function safeName(name: string): string | null {
  const s = name
    .replace(UNSAFE, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  return /[^\s-]/.test(s) ? s : null;
}
