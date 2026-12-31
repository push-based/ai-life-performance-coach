import {
  chaptersOf,
  CLIMB_STEPS,
  climbOf,
  type ClimbSteps,
  declaresAskesisId,
  insertAskesisId,
  isConceptNote,
  isDate,
  renderSession,
  SESSION_KINDS,
  type SessionItem,
  type SessionKind,
  sessionPath,
  type SessionRecord,
  structureOf,
  withClimb,
} from '@askesis/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import {
  localDate,
  type NoteChange,
  type RecordContext,
  type RecordPlan,
  type RecordSessionInput,
} from './record-types.js';
import {
  appendElaborations,
  checkElaborate,
  checkGenerate,
  checkTeach,
  renderElaborations,
  strings,
} from './record-validators.js';

export const stepDates = (steps: ClimbSteps) =>
  Object.fromEntries(CLIMB_STEPS.map((s) => [s, steps[s]?.date ?? null]));

export function planSession(
  input: RecordSessionInput,
  ctx: RecordContext,
): RecordPlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const empty = (): RecordPlan => ({
    errors,
    warnings,
    record: null,
    sessionFile: null,
    newIds: [],
    climbs: [],
    elaborations: [],
    changes: [],
  });
  const fail = (e: string): RecordPlan => {
    errors.push(e);
    return empty();
  };
  const kind: SessionKind = input.kind ?? 'spar';
  if (!(SESSION_KINDS as readonly string[]).includes(kind))
    return fail(`kind must be one of ${SESSION_KINDS.join(', ')}`);
  if (input.tier !== 1 && input.tier !== 2) return fail('tier must be 1 or 2');
  if ((kind === 'generate' || kind === 'elaborate') && input.tier !== 1)
    return fail(`a ${kind} session is Tier 1; it is not judged`);
  const date = input.date ?? localDate(ctx.now);
  if (!isDate(date)) return fail(`date ${date} is not YYYY-MM-DD`);
  if (!Array.isArray(input.items) || input.items.length === 0)
    return fail('a session covers at least one note');

  const graded = kind === 'spar' || kind === 'teach';
  const sessionId = ctx.newSessionId();
  const byPath = new Map(ctx.notes.map((n) => [n.path, n]));
  const byCoachId = new Map(
    ctx.notes.filter((n) => n.coachId).map((n) => [n.coachId!, n]),
  );
  const taken = new Set(byCoachId.keys());
  const newIds: RecordPlan['newIds'] = [];
  const seen = new Set<string>();
  const items: SessionItem[] = [];
  const elaborations: RecordPlan['elaborations'] = [];

  input.items.forEach((it, n) => {
    const at = `items[${n}]`;
    if (!!it.note === !!it.askesis_id) {
      errors.push(
        `${at}: name the note by path or by askesis_id, not both or neither`,
      );
      return;
    }
    const note = it.note ? byPath.get(it.note) : byCoachId.get(it.askesis_id!);
    if (!note) {
      errors.push(
        `${at}: no note ${it.note ?? `with askesis_id ${it.askesis_id}`}`,
      );
      return;
    }
    if (note.expression) {
      errors.push(
        `${at}: ${note.path} is an expression note; expression notes are outputs and are not sparred`,
      );
      return;
    }
    if (note.slide) {
      errors.push(
        `${at}: ${note.path} is a slide note; slide notes are presentation outputs and are not sparred`,
      );
      return;
    }
    if (note.areaProfile) {
      errors.push(
        `${at}: ${note.path} is an area-profile note; area profiles are not sparred`,
      );
      return;
    }
    if (note.skill) {
      errors.push(
        `${at}: ${note.path} is a skill note; skill notes are not sparred`,
      );
      return;
    }
    if (note.readingItem) {
      errors.push(
        `${at}: ${note.path} is a reading item note; reading items are not sparred`,
      );
      return;
    }
    const onWhole =
      kind === 'generate' &&
      (note.rawRole === 'chapter' || structureOf(note) !== null);
    if (note.bucket !== 'resources') {
      errors.push(
        `${at}: ${note.path} is not under 3.Resources; only Resources notes are sparred`,
      );
      return;
    }
    if (note.raw && !onWhole) {
      errors.push(
        `${at}: ${note.path} is a raw resource; raw resources are the reference concept notes are checked against and are not sparred, so spar a concept note that quotes it${kind === 'generate' ? ' (a Generate attempt may name a raw chapter, before reading it)' : ''}`,
      );
      return;
    }
    if (kind !== 'spar' && !onWhole && !isConceptNote(note)) {
      errors.push(
        `${at}: ${note.path} is not a concept note; ${kind} works on a concept note's core assertions`,
      );
      return;
    }
    if (seen.has(note.path)) {
      errors.push(`${at}: ${note.path} appears twice in one session`);
      return;
    }
    seen.add(note.path);

    let challenge = it.challenge;
    let answer = it.answer;
    let detail: Partial<Pick<SessionItem, 'generate' | 'elaborate' | 'teach'>> =
      {};
    if (kind === 'generate') {
      const g = checkGenerate(at, it, note, errors, warnings);
      if (g) detail = { generate: g };
      if (g?.idk && !answer?.trim()) answer = '/idk';
    } else if (kind === 'elaborate') {
      const answers = checkElaborate(at, it, note, ctx.notes, errors);
      if (answers) {
        detail = { elaborate: { answers } };
        challenge = answers.map((a) => a.question).join('\n\n');
        answer = answers.map((a) => `${a.kind}: ${a.answer}`).join('\n\n');
        if (!errors.length)
          elaborations.push({
            path: note.path,
            text: renderElaborations(date, answers),
          });
      }
    } else if (kind === 'teach') {
      const t = checkTeach(at, it, note, errors);
      if (t) {
        detail = { teach: t };
        challenge = t.turns
          .filter((x) => x.role === 'student')
          .map((x) => x.text)
          .join('\n\n');
        answer = t.turns
          .filter((x) => x.role === 'learner')
          .map((x) => x.text)
          .join('\n\n');
      }
      const gate = climbOf(
        note,
        ctx.notes,
        ctx.sessions.filter((s) => s.date <= date),
      );
      if (!gate.teach.ok)
        errors.push(`${at}: ${note.path}: ${gate.teach.reason}`);
    }
    if (kind !== 'elaborate' && kind !== 'teach') {
      if (typeof challenge !== 'string' || !challenge.trim())
        errors.push(`${at}: challenge is empty`);
      if (typeof answer !== 'string')
        errors.push(`${at}: answer must be a string`);
    }
    if (graded) {
      if (it.verdict !== 'pass' && it.verdict !== 'fail')
        errors.push(`${at}: verdict must be pass or fail`);
      if (!isDate(it.next_review))
        errors.push(
          `${at}: next_review ${String(it.next_review)} is not YYYY-MM-DD`,
        );
    } else {
      if (it.verdict !== undefined)
        errors.push(`${at}: a ${kind} attempt is not graded; give no verdict`);
      if (it.next_review !== undefined && !isDate(it.next_review))
        errors.push(
          `${at}: next_review ${String(it.next_review)} is not YYYY-MM-DD`,
        );
    }
    const gaps = it.gaps ?? [];
    if (!strings(gaps)) errors.push(`${at}: gaps must be a string array`);

    let coachId: string | null = note.coachId;
    if (!coachId && !onWhole) {
      do coachId = ctx.newCoachId();
      while (taken.has(coachId));
      taken.add(coachId);
      newIds.push({ path: note.path, askesis_id: coachId });
    }
    items.push({
      askesis_id: onWhole ? null : coachId,
      note_path: note.path,
      title: note.title,
      challenge: challenge ?? '',
      answer: answer ?? '',
      verdict: graded ? it.verdict! : 'ungraded',
      gaps,
      next_review: it.next_review ?? null,
      ...detail,
    });
  });

  const record: SessionRecord = {
    version: kind === 'spar' ? 1 : 2,
    kind,
    session_id: sessionId,
    tier: input.tier,
    date,
    recorded_at: ctx.now.toISOString(),
    items,
  };
  const sessionFile = sessionPath(record.session_id);
  if (ctx.exists(sessionFile)) errors.push(`${sessionFile} already exists`);
  if (errors.length) return empty();

  const idOf = new Map(newIds.map((x) => [x.path, x.askesis_id]));
  const after = ctx.notes.map((n) =>
    idOf.has(n.path) ? { ...n, coachId: idOf.get(n.path)! } : n,
  );
  const sessions = [...ctx.sessions, record];
  const reached = new Set<string>();
  for (const i of items) {
    const note = byPath.get(i.note_path)!;
    if (isConceptNote(note)) reached.add(note.path);
    else if (note.rawRole === 'chapter')
      for (const c of after.filter(isConceptNote))
        if (chaptersOf(c, after).some((ch) => ch.path === note.path))
          reached.add(c.path);
        else
          for (const g of structureOf(note)?.groups ?? [])
            for (const c of g.concepts) if (byPath.has(c)) reached.add(c);
  }
  const climbs: RecordPlan['climbs'] = [];
  const changes: NoteChange[] = [];
  const touched = new Set([
    ...idOf.keys(),
    ...reached,
    ...elaborations.map((e) => e.path),
  ]);
  for (const path of [...touched].sort()) {
    const original = ctx.tree.text(path);
    let content = original;
    if (idOf.has(path)) content = insertAskesisId(content, idOf.get(path)!);
    const e = elaborations.find((x) => x.path === path);
    if (e) content = appendElaborations(content, e.text);
    if (reached.has(path)) {
      const c = climbOf(
        after.find((n) => n.path === path)!,
        after,
        sessions,
      );
      if (!c.current) {
        content = withClimb(content, c.steps);
        climbs.push({ path, climb: stepDates(c.steps) });
      }
    }
    if (content !== original) changes.push({ path, original, content });
  }
  return {
    errors,
    warnings,
    record,
    sessionFile,
    newIds,
    climbs,
    elaborations,
    changes,
  };
}

export async function executeSession(
  store: NoteStore,
  plan: RecordPlan,
): Promise<void> {
  if (plan.errors.length || !plan.record || !plan.sessionFile)
    throw new Error('refusing to write a plan with errors');
  for (const { path, original, content } of plan.changes) {
    const now = await store.readText(path);
    if (now !== original) {
      if (plan.newIds.some((x) => x.path === path) && declaresAskesisId(now))
        throw new Error(
          `${path} gained an askesis_id since the preview; re-run record_session`,
        );
      throw new Error(
        `${path} changed since the preview; re-run record_session`,
      );
    }
    await store.writeText(path, content);
  }
  await store.writeText(plan.sessionFile, renderSession(plan.record), {
    create: true,
  });
}
