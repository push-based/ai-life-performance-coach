export type TranscriptFormat = 'srt' | 'vtt' | 'txt' | 'md';

const TIMESTAMP_ARROW =
  /^\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}\s+-->\s+\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}(?:\s+.*)?$/;
const SRT_INDEX = /^\d+$/;
const VTT_BLOCK_START = /^(?:NOTE|STYLE|REGION)(?:\s|$)/;
const INLINE_VTT_TIMESTAMP = /<\d{1,2}:\d{2}(?::\d{2})?\.\d{3}>/g;
const INLINE_HTML_TAG =
  /<\/?(?:c(?:\.[^>\s]+)?|v(?:\s+[^>]*)?|i|b|u|lang(?:\s+[^>]*)?|ruby|rt|font(?:\s+[^>]*)?|span(?:\s+[^>]*)?)>/gi;
const ASS_OVERRIDE_TAG = /\{\\[^}]*\}/g;
const LEADING_TIMESTAMP =
  /^(?:\[\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\]|\(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\)|\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?\s*[-–—:]?)\s+/;

function stripInlineMarkup(line: string): string {
  return line
    .replace(INLINE_VTT_TIMESTAMP, '')
    .replace(INLINE_HTML_TAG, '')
    .replace(ASS_OVERRIDE_TAG, '')
    .replace(LEADING_TIMESTAMP, '')
    .replace(/[ \t]+$/g, '')
    .trim();
}

export function normalizeTranscript(
  raw: string,
  format?: TranscriptFormat,
): string {
  const cleaned = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = cleaned.split('\n');
  const out: string[] = [];

  let i = 0;
  if (
    lines.length > 0 &&
    (format === 'vtt' || /^WEBVTT(?:\s|$)/.test(lines[0].trim()))
  ) {
    if (/^WEBVTT(?:\s|$)/.test(lines[0].trim())) {
      i = 1;
      while (i < lines.length && lines[i].trim() !== '') {
        if (TIMESTAMP_ARROW.test(lines[i].trim())) break;
        i += 1;
      }
    }
  }

  let skippingVttBlock = false;
  let lastNonEmpty = '';

  for (; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (skippingVttBlock) {
      if (trimmed === '') skippingVttBlock = false;
      continue;
    }

    if (VTT_BLOCK_START.test(trimmed)) {
      skippingVttBlock = true;
      continue;
    }

    if (TIMESTAMP_ARROW.test(trimmed)) {
      continue;
    }

    if (SRT_INDEX.test(trimmed)) {
      const next = lines[i + 1]?.trim() ?? '';
      if (TIMESTAMP_ARROW.test(next)) {
        continue;
      }
    }

    if (trimmed === '') {
      if (out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }
      continue;
    }

    const text = stripInlineMarkup(rawLine);
    if (!text) continue;

    if (text === lastNonEmpty) {
      continue;
    }

    if (
      lastNonEmpty &&
      text.length > lastNonEmpty.length &&
      text.startsWith(`${lastNonEmpty} `)
    ) {
      const prevIdx = out.lastIndexOf(lastNonEmpty);
      if (prevIdx >= 0 && prevIdx >= out.length - 2) {
        out[prevIdx] = text;
        lastNonEmpty = text;
        continue;
      }
    }

    out.push(text);
    lastNonEmpty = text;
  }

  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
