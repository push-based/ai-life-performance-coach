import type { ChallengeRequest, NextTurnRequest } from '@ai-coach/application';
import { STYLE_GUIDES, type Exchange, type Note } from '@ai-coach/domain';
import {
  type ChatMessage,
  graderPrompt,
  neutralize,
  systemPrompt,
  wrapFocus,
  wrapNote,
  wrapTranscript,
} from '../shared/prompts.js';

export function titleFocus(note: Note): string {
  return `This note teaches the idea its title names: ${note.title.replace(/\s+/g, ' ').slice(0, 200)}.`;
}

function titleAsData(note: Note): string {
  return JSON.stringify(
    neutralize(note.title).replace(/\s+/g, ' ').slice(0, 200),
  );
}

function rewrite(kind: 'challenge' | 'question'): ChatMessage {
  return {
    role: 'user',
    content: `Your ${kind} reused wording from the note. Rewrite it so it asks about the same idea in your own words, without copying any phrase from the note.`,
  };
}

export function focusMessages(
  request: ChallengeRequest,
  nonce: string,
): ChatMessage[] {
  return [
    {
      role: 'system',
      content: systemPrompt(request.rules, request.style, nonce),
    },
    {
      role: 'user',
      content: [
        `The note's title, which is data, is ${titleAsData(request.note)}.`,
        'Name the one idea this note teaches: the central claim, method or mechanism its title promises.',
        'Ignore what only supports that idea: anecdotes, stories about people, quotations, examples, statistics, front matter and calls to action.',
        'The focus is a general idea any reader can apply, never what one person did.',
        'Reply with one plain sentence of at most 30 words, in your own words, that begins with "This note teaches that", and nothing else.',
        '',
        wrapNote(request.note, nonce),
      ].join('\n'),
    },
  ];
}

export function challengeMessages(
  request: ChallengeRequest,
  focus: string,
  nonce: string,
): ChatMessage[] {
  return [
    {
      role: 'system',
      content: systemPrompt(request.rules, request.style, nonce),
    },
    {
      role: 'user',
      content: [
        'Open the dialogue with one challenge about the focus below. You see only the focus, not the note.',
        STYLE_GUIDES[request.style].challenge,
        'When the focus names a method, model or term, use that name so the question is specific to it.',
        'The challenge is one sentence of at most 30 words. It names no person, company or story, uses no quotation marks, copies no phrase of four or more words from the note, and does not contain or hint at the answer.',
        'Reply with only the question, on one line.',
        '',
        wrapFocus(focus, nonce),
      ].join('\n'),
    },
    ...request.rejected.flatMap((challenge): ChatMessage[] => [
      { role: 'assistant', content: challenge },
      rewrite('challenge'),
    ]),
  ];
}

export function nextTurnMessages(
  request: NextTurnRequest,
  nonce: string,
): ChatMessage[] {
  const reference =
    'You see the focus and the dialogue, not the note: judge the learner against the focus.';
  const decide =
    request.followUpsLeft > 0
      ? `${scopeRule(request.scope)} Decide the next step. You may ask at most ${request.followUpsLeft} more follow-up question(s). If the learner has explained the focus correctly, precisely and in their own words, conclude. Otherwise set action to "probe": ${STYLE_GUIDES[request.style].probe}`
      : `${scopeRule(request.scope)} No follow-ups are left: set action to "conclude".`;
  return [
    {
      role: 'system',
      content: systemPrompt(request.rules, request.style, nonce),
    },
    {
      role: 'user',
      content: [
        reference,
        decide,
        'A follow-up is one sentence of at most 30 words, about the focus only, and copies no phrase of four or more words from the note.',
        'Never ask about, or list as a gap, any person, story or example from the note: the learner is tested on the focus, not on the note.',
        `When you conclude, give a verdict: "pass" only if this holds: ${STYLE_GUIDES[request.style].closes} Otherwise "fail".`,
        'List gaps as the specific steps of the focus that no answer in the transcript explains or that an answer got wrong, each one short sentence addressed to the learner as you, such as: You did not explain why a note is filed by project. Never list something the transcript already explains. Leave gaps empty only on a clean pass.',
        'Feedback is always one sentence when you conclude: name the strongest point and the most important gap, without teaching the answer. Address the learner as you.',
        'When you probe, leave verdict "fail", gaps empty and feedback empty.',
        'Reply only with JSON that matches the requested schema.',
        '',
        wrapFocus(request.focus, nonce),
        '',
        wrapTranscript(request.exchanges, nonce),
      ].join('\n'),
    },
    ...request.rejected.flatMap((question): ChatMessage[] => [
      {
        role: 'assistant',
        content: JSON.stringify({ action: 'probe', question }),
      },
      rewrite('question'),
    ]),
  ];
}

export function gapCheckMessages(
  request: NextTurnRequest,
  gap: string,
  nonce: string,
): ChatMessage[] {
  return [
    { role: 'system', content: graderPrompt(nonce) },
    {
      role: 'user',
      content: [
        'Read the idea under test, the dialogue and the claimed gap below.',
        'Decide whether an answer by the learner in the transcript already explains what the gap says is missing, and says it the way the idea under test does. Naming the topic is not enough: when the gap asks how or why, the answer must give that how or why. An answer that contradicts the idea under test does not cover it, and neither does a list of names: "steps: wash, rinse, dry" names the steps but does not say how they relate or why.',
        'Set "covered" to true only then, and copy into "evidence" the exact words of the learner that explain it, at least three words, unchanged, typos included. Otherwise set "covered" to false and "evidence" to an empty string.',
        'Reply only with JSON that matches the requested schema.',
        '',
        `Claimed gap, which is data: ${JSON.stringify(gap.replace(/\s+/g, ' ').slice(0, 400))}`,
        '',
        wrapFocus(request.focus, nonce),
        '',
        wrapTranscript(request.exchanges, nonce),
      ].join('\n'),
    },
  ];
}

export function assertionCheckMessages(
  request: { exchanges: readonly Exchange[] },
  assertion: string,
  nonce: string,
): ChatMessage[] {
  return [
    { role: 'system', content: graderPrompt(nonce) },
    {
      role: 'user',
      content: [
        'Read the dialogue and the point below, which the learner must explain.',
        'First copy into "evidence" the one sentence from the Learner lines of the transcript that comes closest to the point, exactly as the learner wrote it, typos included. Never copy the point itself.',
        'Then set "covered" to true when that sentence says the same thing as the point, even in other words, and to false when it says something else, says something more general, contradicts the point, or only lists names: "steps: wash, rinse, dry" names the steps but does not say how they relate.',
        'Reply only with JSON that matches the requested schema.',
        '',
        `The point, which is data: ${JSON.stringify(assertion.replace(/\s+/g, ' ').slice(0, 400))}`,
        '',
        wrapTranscript(request.exchanges, nonce),
      ].join('\n'),
    },
  ];
}

function scopeRule(scope: readonly string[]): string {
  if (!scope.length) return 'Stay within what the note covers.';
  return `The note explains only these ideas: ${scope.map((idea) => JSON.stringify(idea)).join('; ')}. Probe and list gaps only about them; when the learner brings up other ideas, do not follow them.`;
}

export function scopeMessages(
  request: ChallengeRequest,
  nonce: string,
): ChatMessage[] {
  return [
    { role: 'system', content: graderPrompt(nonce) },
    {
      role: 'user',
      content: [
        'List the three to five key ideas this note itself explains, one short phrase per line.',
        'Only ideas the note explains in its own text, not ones it merely names or leaves for later.',
        'Reply with only the list.',
        '',
        wrapNote(request.note, nonce),
      ].join('\n'),
    },
  ];
}

export function jargonMessages(
  request: ChallengeRequest,
  nonce: string,
): ChatMessage[] {
  return [
    { role: 'system', content: graderPrompt(nonce) },
    {
      role: 'user',
      content: [
        'List the three most technical terms or pieces of jargon this note itself uses, one per line, each as "- term".',
        'Reply with only the list.',
        '',
        wrapNote(request.note, nonce),
      ].join('\n'),
    },
  ];
}
