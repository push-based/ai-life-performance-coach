import { posix } from '@ai-coach/util-path';
import type { noteResolver } from '@ai-coach/vault-domain';
import { wikilinkTo } from '../planning/task-line-editor.js';

const TOKEN =
  /^(```|~~~)[\s\S]*?^\1|`[^`\n]*`|(!?)\[\[([^\]\n]+?)\]\]|(?<!!)\[([^\]\n]*)\]\((?:<([^>\n]+)>|([^)\s]+))(\s+"[^"]*")?\)/gm;

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export function rewriteLinksForMoves(
  text: string,
  fromPath: string,
  newFromPath: string,
  beforeResolver: ReturnType<typeof noteResolver>,
  afterResolver: ReturnType<typeof noteResolver>,
  movedPaths: Map<string, string>,
): string {
  return text.replace(
    TOKEN,
    (
      match,
      fence: string | undefined,
      bang: string | undefined,
      wikiInner: string | undefined,
      mdLabel: string | undefined,
      angleHref: string | undefined,
      bareHref: string | undefined,
      titlePart: string | undefined,
    ) => {
      if (
        fence !== undefined ||
        (wikiInner === undefined && mdLabel === undefined)
      )
        return match;

      if (wikiInner !== undefined) {
        const pipe = wikiInner.indexOf('|');
        const ref = pipe < 0 ? wikiInner : wikiInner.slice(0, pipe);
        const alias = pipe < 0 ? null : wikiInner.slice(pipe + 1);
        const hash = ref.indexOf('#');
        const targetRaw = hash < 0 ? ref : ref.slice(0, hash);
        const anchor = hash < 0 ? '' : ref.slice(hash);
        const target = targetRaw.trim();
        if (!target) return match;

        const resolvedBefore = beforeResolver.resolve(fromPath, {
          kind: 'wikilink',
          target,
        });
        if (!resolvedBefore || !movedPaths.has(resolvedBefore)) return match;

        const newTargetPath = movedPaths.get(resolvedBefore)!;
        if (
          afterResolver.resolve(newFromPath, { kind: 'wikilink', target }) ===
          newTargetPath
        )
          return match;

        const canonical = wikilinkTo(afterResolver, newFromPath, newTargetPath);
        const cInner = canonical.slice(2, -2);
        const cPipe = cInner.indexOf('|');
        const cTarget = cPipe < 0 ? cInner : cInner.slice(0, cPipe);
        const cAlias = cPipe < 0 ? null : cInner.slice(cPipe + 1);
        const finalAlias = alias ?? cAlias;
        return `${bang ?? ''}[[${cTarget}${anchor}${finalAlias ? `|${finalAlias}` : ''}]]`;
      }

      const href = angleHref ?? bareHref ?? '';
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#'))
        return match;
      const hash = href.indexOf('#');
      const targetEnc = hash < 0 ? href : href.slice(0, hash);
      const anchor = hash < 0 ? '' : href.slice(hash);
      const target = safeDecode(targetEnc);
      if (!target) return match;

      const resolvedBefore = beforeResolver.resolve(fromPath, {
        kind: 'markdown',
        target,
      });
      if (!resolvedBefore) return match;

      const newTargetPath = movedPaths.get(resolvedBefore) ?? resolvedBefore;
      if (resolvedBefore === newTargetPath && fromPath === newFromPath)
        return match;
      if (
        afterResolver.resolve(newFromPath, { kind: 'markdown', target }) ===
        newTargetPath
      )
        return match;

      const rel = posix.relative(posix.dirname(newFromPath), newTargetPath);
      const suffix = titlePart ?? '';
      if (angleHref !== undefined)
        return `[${mdLabel}](<${rel}${anchor}>${suffix})`;
      const encoded = rel.includes(' ') ? encodeURI(rel) : rel;
      return `[${mdLabel}](${encoded}${anchor}${suffix})`;
    },
  );
}
