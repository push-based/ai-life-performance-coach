# @ai-coach/domain

**The rules of learning.** This package decides what counts as a good explanation, when a round is over, what a pass means and when you'll see an idea again. Models, files, the network and the terminal all live in other packages.

If you want to change _how the coach behaves_ (how many follow-ups it allows, what counts as copying, how the review schedule grows), this is usually the place.

## What's inside

The rules follow the four stages of the CLI (`coach source`, `learn`, `exam`, `teach`), one folder each under `src/lib/`, each re-exported through its own `index.ts`: `source/` (reading, synthesizing concept notes, grouping), `learn/` (generate, elaborate and the study round after a fail), `exam/` (a Tier 1 sparring round, free recall, the Tier 2 judge and the review schedule) and `teach/` (the scripted student). `shared/` holds what every stage uses: errors, text checks, vocabulary, coaching styles and the climb's step list. Each stage uses only `shared/`, never another stage.

| Area                    | What it decides                                                                                                                                                                                                          | File                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| **Sparring rules**      | The tunable knobs: banned buzzwords, follow-ups, rephrases, how many copied words count as reciting, the coaching style, language.                                                                                       | `exam/sparring-rules.ts`   |
| **A sparring round**    | One Tier 1 conversation: the challenge, rephrase requests, follow-ups and the verdict. A fail must name the gaps.                                                                                                        | `exam/sparring-round.ts`   |
| **Coaching styles**     | The four styles (feynman, socratic, cornell, devil), what each asks for, and spotting "teach me"-style requests for help.                                                                                                | `shared/coaching-style.ts` |
| **Text checks**         | Finding buzzwords, and noticing when an answer or question copies the note word for word.                                                                                                                                | `shared/text.ts`           |
| **The judge's verdict** | A Tier 2 pass stands only if no claim is wrong or hand-waved and no gap remains, whatever the model said.                                                                                                                | `exam/judgement.ts`        |
| **What the judge sees** | The exact shape of what may go online: questions, answers and (optionally) core assertions. Nothing else gets through.                                                                                                   | `exam/tier2-payload.ts`    |
| **The review schedule** | When an idea comes back: tomorrow after a fail or a first pass, in 3 days after a later Tier 1 pass, then 7 → 14 → 30 → … → 365 days on Tier 2 passes.                                                                   | `exam/review-ladder.ts`    |
| **A study round**       | Working through the gaps of a failed round: tries per gap, hints, and finding the author's passage that answers a gap.                                                                                                   | `learn/study-round.ts`     |
| **Synthesizing**        | Reading your bolds, highlights and summaries out of a chapter, picking quotes, and checking a concept note before it's written.                                                                                          | `source/synthesis.ts`      |
| **The climb**           | The seven learning steps of a concept note, from read to teach, in order. The vault works out which are done.                                                                                                            | `shared/climb.ts`          |
| **Generate**            | An attempt of at least 10 words or /idk, marks of got it, wrong or missed, a correction for each wrong guess, and that the attempt came before the reveal.                                                               | `learn/generate.ts`        |
| **Elaborate**           | What a why, a connect and an apply answer must hold, reading `[[links]]`, the three fixed follow-ups and how many each answer gets, the connect angle of each style, and spotting a question that gives the answer away. | `learn/elaborate.ts`       |
| **Group**               | Reading groups and "builds on" lines, the structure rules (2–7 groups, each concept once, no cycle), and dropping a question that proposes a structure.                                                                  | `source/group.ts`          |
| **Read**                | Splitting a chapter into pages, telling a note from a quote, how much of a page the notes hold, and a summary of 1 to 3 own-words sentences.                                                                             | `source/read.ts`           |
| **Teach**               | The scripted student: what it asks and when, an explicit correction of its misconception, the explain-back, and the verdict.                                                                                             | `teach/teach.ts`           |
| **Free recall**         | The recall question, when an answer gets a neutral probe, and which assertions are left to ask about.                                                                                                                    | `exam/free-recall.ts`      |
| **Vocabulary**          | Shared words: verdicts, tiers, mastery levels, PARA folders, a note, an exchange.                                                                                                                                        | `shared/vocabulary.ts`     |

## Using it

Everything is plain functions and classes with no setup:

```ts
import {
  scheduleReview,
  findBuzzwords,
  DEFAULT_BUZZWORDS,
} from '@ai-coach/domain';

scheduleReview({
  tier: 1,
  verdict: 'pass',
  gaps: 0,
  date: '2026-10-25',
  tier2History: [],
});
// → { nextReview: '2026-10-28', intervalDays: 3, rung: -1 }

findBuzzwords('It just works, seamlessly.', DEFAULT_BUZZWORDS);
// → ['seamlessly', 'just works']
```

When a rule is broken (a ladder with no steps, a concept note with seven assertions, an empty buzzword), it throws a `DomainError` with a message you can show to the learner as is.

## Good to know

- **No I/O, ever.** No files, network, clock or Node built-ins. Lint enforces it. Dates come in as `YYYY-MM-DD` strings.
- **Rules live here, not in prompts.** A model can't talk its way past them. For example, the judge's "pass" is overruled here when flaws remain.
- The defaults (`DEFAULT_SPARRING_RULES`, `DEFAULT_LADDER`) are what users get unless their configuration says otherwise.

## Tests

```sh
npx nx test @ai-coach/domain
```

The tests read like a specification, so they're a good place to see how a round or the schedule behaves.
