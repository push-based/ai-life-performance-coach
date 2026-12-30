import { normalizeTranscript } from './transcript.js';

describe('normalizeTranscript', () => {
  it('strips BOM, SRT indices, timestamps, and HTML/ASS tags', () => {
    const srt = [
      '\uFEFF1',
      '00:00:01,000 --> 00:00:04,500',
      '<i>Welcome to</i> {\\an8}Lesson 1.',
      '',
      '2',
      '00:00:05,000 --> 00:00:08,000',
      'Today we cover Raft.',
    ].join('\r\n');

    expect(normalizeTranscript(srt, 'srt')).toBe(
      'Welcome to Lesson 1.\n\nToday we cover Raft.',
    );
  });

  it('strips WEBVTT headers, NOTE/STYLE/REGION blocks, inline tags, and rolling duplicates', () => {
    const vtt = [
      'WEBVTT',
      'Kind: captions',
      'Language: en',
      '',
      'STYLE',
      '::cue { color: white; }',
      '',
      'NOTE auto-generated captions',
      'second note line',
      '',
      '00:00:01.000 --> 00:00:02.000 align:start position:0%',
      'Hello <00:00:01.500><c>world</c>',
      '',
      '00:00:02.000 --> 00:00:03.500',
      'Hello world',
      'Hello world from Raft',
      '',
      '00:00:04.000 --> 00:00:06.000',
      '<v Instructor>Let us begin.</v>',
    ].join('\n');

    expect(normalizeTranscript(vtt, 'vtt')).toBe(
      'Hello world from Raft\n\nLet us begin.',
    );
  });

  it('strips standalone leading timestamp prefixes and collapses excess blank lines', () => {
    const txt = [
      '[00:12:34] First point here.',
      '',
      '',
      '',
      '(00:13:01) Second point here.',
      '00:14:20 - Third point here.',
    ].join('\n');

    expect(normalizeTranscript(txt, 'txt')).toBe(
      'First point here.\n\nSecond point here.\nThird point here.',
    );
  });
});
