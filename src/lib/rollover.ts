import { addDays, toDateStr } from './dates';
import { uid } from './id';
import { buildTasks } from './planner';
import { computeDay } from './targets';
import type { AppData, PendingTask } from './types';

const MAX_LOOKBACK = 14;

/** Unfinished planner tasks for a past date, as pending items (nothing is silently dropped). */
export function missedTasksFor(data: AppData, date: string): PendingTask[] {
  const p = computeDay(data, date);
  const tasks = buildTasks(data, date, p);
  const out: PendingTask[] = [];
  for (const t of tasks) {
    if (t.done) continue;
    // carried tasks that were missed again stay as the same pending item (re-opened below)
    if (t.carriedPendingId) continue;
    const left = Math.max(5, Math.round(t.minutes * (1 - t.progress)));
    out.push({
      id: uid('pd'),
      fromDate: date,
      taskKey: t.key,
      title: remainingTitle(t.key, t.title, p),
      bucket: t.bucket,
      minutes: left,
      status: 'pending',
      reschedulable: t.key !== 'mock',
      createdAt: Date.now(),
    });
  }
  return out;
}

function remainingTitle(key: string, title: string, p: ReturnType<typeof computeDay>): string {
  const m = key.match(/^questions-(quant|reasoning|gs|staticgk)$/);
  if (m) {
    const b = p[m[1] as 'quant'];
    return `${title.split(':')[0]}: ${b.questions.target - b.questions.done} questions left`;
  }
  if (key === 'english-pyq') return `English: ${p.english.pyq.target - p.english.pyq.done} PYQs left`;
  if (key === 'vocab') return `Vocabulary: ${p.english.vocab.target - p.english.vocab.done} words left`;
  if (key === 'idioms') return `Idioms: ${p.english.idioms.target - p.english.idioms.done} left`;
  if (key === 'phrasal') return `Phrasal verbs: ${p.english.phrasal.target - p.english.phrasal.done} left`;
  if (key === 'mock') return 'Missed daily mock test';
  return title;
}

/**
 * Close every unclosed day before `today`: move unfinished tasks to the pending list.
 * Only days on or after the app's first use are considered, and at most 14 days back.
 */
export function rollover(data: AppData, today: string): { pending: PendingTask[]; closed: string[]; reopened: string[] } {
  const firstUse = data.meta.createdAt ? toDateStr(new Date(data.meta.createdAt)) : today;
  let from = data.meta.lastRollover ? addDays(data.meta.lastRollover, 1) : firstUse;
  const floor = addDays(today, -MAX_LOOKBACK);
  if (from < floor) from = floor;
  if (from < firstUse) from = firstUse;
  const pending: PendingTask[] = [];
  const closed: string[] = [];
  const reopened: string[] = [];
  for (let d = from; d < today; d = addDays(d, 1)) {
    if (data.days[d]?.closed) continue;
    pending.push(...missedTasksFor(data, d));
    for (const c of data.days[d]?.carried ?? []) if (!c.done) reopened.push(c.pendingId);
    closed.push(d);
  }
  return { pending, closed, reopened };
}
