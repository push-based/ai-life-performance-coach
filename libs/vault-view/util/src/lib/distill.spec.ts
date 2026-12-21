import { describe, expect, it } from 'vitest';
import {
  distillMarkLabel,
  footnoteLabel,
  parsePageBlocks,
  parsePageFootnotes,
  splitPageSummary,
} from './distill.js';

describe('distill utilities', () => {
  it('extracts [!summary] callout text and returns null when absent', () => {
    expect(splitPageSummary('Just plain text')).toBeNull();
    expect(
      splitPageSummary('> [!summary]\n> First line\n> Second line\n\nBody'),
    ).toBe('First line\nSecond line');
  });

  it('parses page blocks with accurate source offsets across bold and highlight marks', () => {
    const text = 'Alpha **beta ==gamma==** delta.';
    const blocks = parsePageBlocks(text);
    expect(blocks).toHaveLength(1);
    const block = blocks[0];
    expect(block.kind).toBe('para');
    if (block.kind === 'para') {
      expect(block.spans).toEqual([
        { text: 'Alpha ', src: 0, bold: false, highlight: false },
        { text: 'beta ', src: 8, bold: true, highlight: false },
        { text: 'gamma', src: 15, bold: true, highlight: true },
        { text: ' delta.', src: 24, bold: false, highlight: false },
      ]);
      for (const s of block.spans) {
        expect(text.slice(s.src, s.src + s.text.length)).toBe(s.text);
      }
    }
  });

  it('recognizes empty page marker and headings', () => {
    expect(parsePageBlocks('_(no text on this page)_')).toEqual([
      { kind: 'empty' },
    ]);
    const blocks = parsePageBlocks(
      'Chapter Overview\nThis is a much longer body line that sets the full line width for the block.',
    );
    expect(blocks[0]?.kind).toBe('head');
    expect(blocks[1]?.kind).toBe('para');
  });

  it('parses Obsidian and Markdown image embeds as image blocks', () => {
    const text = [
      'Intro paragraph.',
      '',
      '![[3.Resources/0.Raw/Books/Ada/Visual Book/assets/page-01-1.png|Page 1 image 1]]',
      '',
      '![Diagram](3.Resources/0.Raw/Books/Ada/Visual Book/assets/page-02-1.svg)',
    ].join('\n');
    const blocks = parsePageBlocks(text);
    expect(blocks).toHaveLength(3);
    expect(blocks[0]?.kind).toBe('para');
    expect(blocks[1]).toEqual({
      kind: 'image',
      path: '3.Resources/0.Raw/Books/Ada/Visual Book/assets/page-01-1.png',
      alt: 'Page 1 image 1',
    });
    expect(blocks[2]).toEqual({
      kind: 'image',
      path: '3.Resources/0.Raw/Books/Ada/Visual Book/assets/page-02-1.svg',
      alt: 'Diagram',
    });
  });

  it('parses inline footnote references while preserving exact source offsets', () => {
    const text =
      'Personal ==knowledge== management.[^fn-6-I] Next **bold** word.';
    const blocks = parsePageBlocks(text);
    expect(blocks).toHaveLength(1);
    const block = blocks[0];
    expect(block.kind).toBe('para');
    if (block.kind === 'para') {
      const fnSpan = block.spans.find((s) => s.footnoteId);
      expect(fnSpan).toEqual({
        text: 'I',
        src: 34,
        bold: false,
        highlight: false,
        footnoteId: 'fn-6-I',
      });
      for (const s of block.spans) {
        if (s.footnoteId) continue;
        expect(text.slice(s.src, s.src + s.text.length)).toBe(s.text);
      }
    }
  });

  it('extracts inline footnote definitions and omits them from rendered page blocks', () => {
    const text = [
      'Body sentence.[^fn-14-1]',
      '',
      '[^fn-14-1]: Source citation.',
    ].join('\n');
    expect(parsePageFootnotes(text)).toEqual({
      'fn-14-1': 'Source citation.',
    });
    const blocks = parsePageBlocks(text);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.kind).toBe('para');
    expect(footnoteLabel('fn-14-1')).toBe('1');
    expect(footnoteLabel('fn-6-I')).toBe('I');
    expect(footnoteLabel('custom-note')).toBe('custom-note');
  });

  it('formats distill mark labels', () => {
    expect(distillMarkLabel('none', true)).toBe('No text');
    expect(distillMarkLabel('none', false)).toBe('Not marked');
    expect(distillMarkLabel('bold', false)).toBe('Bolded');
    expect(distillMarkLabel('highlight', false)).toBe('Highlighted');
  });
});
