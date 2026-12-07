import { BUCKET_LABEL } from './defaults';
import { addDays, rangeMinutes, timeToMin } from './dates';
import { isTopicComplete } from './progress';
import { topicsForBucket } from './syllabusIndex';
import { computeDay, pct, type DayProgress } from './targets';
import type { Activity, AppData, BucketId, Durations, PendingTask, Schedule, SyllabusTopic } from './types';

export interface Interval { start: number; end: number } // minutes since midnight
export interface Slot extends Interval { window: 'morning' | 'evening' }

export interface PlanTask {
  key: string;
  title: string;
  detail?: string;
  minutes: number;
  priority: number;
  bucket?: BucketId;
  activity: Activity;
  topicId?: string;
  progress: number;
  done: boolean;
  carriedPendingId?: string;
  manual?: boolean;
}
export interface PlanBlock {
  kind: 'study' | 'work' | 'rest' | 'sleep';
  start: number;
  end: number;
  title: string;
  task?: PlanTask;
  part?: number;
  parts?: number;
}
export interface DayPlan {
  tasks: PlanTask[];
  blocks: PlanBlock[];
  overflow: { task: PlanTask; minutes: number }[];
  capacityMin: number;
  plannedMin: number;
  overloadMin: number;
}

export const PRIORITY_LABEL: Record<number, string> = {
  1: 'Topic completion',
  2: 'Question targets',
  3: 'Vocabulary, idioms, phrasal verbs',
  4: 'Previous-year questions',
  5: 'Mock test',
  6: 'Mock analysis',
  7: 'Spaced revision',
  8: 'Carried-over tasks',
};

/** Clamp a work block so it stays inside its window. */
export function clampWork(schedule: Schedule, window: 'morning' | 'evening', start: string, durationMin: number): number {
  const w = schedule[window];
  const ws = timeToMin(w.start);
  const len = rangeMinutes(w.start, w.end);
  let s = timeToMin(start);
  if (s < ws) s = ws;
  if (s + durationMin > ws + len) s = ws + len - durationMin;
  return s;
}

export function workIntervals(schedule: Schedule): (Interval & { label: string; window: 'morning' | 'evening' })[] {
  return schedule.workBlocks.map((b) => {
    const s = clampWork(schedule, b.window, b.start, b.durationMin);
    return { start: s, end: s + b.durationMin, label: b.label, window: b.window };
  });
}

/** Study slots = morning and evening windows minus the configured work blocks. */
export function studySlots(schedule: Schedule): Slot[] {
  const work = workIntervals(schedule);
  const out: Slot[] = [];
  for (const window of ['morning', 'evening'] as const) {
    const w = schedule[window];
    const ws = timeToMin(w.start);
    const we = ws + rangeMinutes(w.start, w.end);
    let pieces: Interval[] = [{ start: ws, end: we }];
    for (const wk of work.filter((x) => x.window === window)) {
      pieces = pieces.flatMap((p) => {
        if (wk.end <= p.start || wk.start >= p.end) return [p];
        const r: Interval[] = [];
        if (wk.start > p.start) r.push({ start: p.start, end: wk.start });
        if (wk.end < p.end) r.push({ start: wk.end, end: p.end });
        return r;
      });
    }
    out.push(...pieces.filter((p) => p.end > p.start).map((p) => ({ ...p, window })));
  }
  return out.sort((a, b) => a.start - b.start);
}

export function studyCapacityMin(schedule: Schedule): number {
  return studySlots(schedule).reduce((a, s) => a + s.end - s.start, 0);
}

/** Next topic in syllabus order that isn't complete yet. */
export function nextTopic(data: AppData, bucket: BucketId): SyllabusTopic | undefined {
  return topicsForBucket(bucket).find((t) => !isTopicComplete(data.topicProgress[t.id]));
}

/** Build the prioritised task list for a date from its targets and progress. */
export function buildTasks(data: AppData, date: string, p: DayProgress = computeDay(data, date)): PlanTask[] {
  const day = data.days[date];
  const d: Durations = day?.durations ?? data.settings.durations;
  const t = p.targets;
  const manual = day?.taskDone ?? {};
  const tasks: PlanTask[] = [];
  const push = (x: Omit<PlanTask, 'done'> & { done?: boolean }) => {
    const done = x.done ?? (manual[x.key] || x.progress >= 1);
    tasks.push({ ...x, done, progress: done ? 1 : x.progress });
  };
  const qBuckets = ['quant', 'reasoning', 'gs', 'staticgk'] as const;

  // 1. Topic completion
  for (const b of qBuckets) {
    if (t[b].topics <= 0) continue;
    const nt = nextTopic(data, b);
    push({
      key: `topic-${b}`,
      title: `${BUCKET_LABEL[b]}: complete ${t[b].topics} topic${t[b].topics > 1 ? 's' : ''}`,
      detail: nt ? `Next in sequence: ${nt.name}` : 'All topics in this section are complete',
      minutes: d.topic[b] * t[b].topics,
      priority: 1,
      bucket: b,
      activity: b === 'staticgk' ? 'staticgk' : 'concept',
      topicId: nt?.id,
      progress: pct(p[b].topics),
    });
  }
  // 2. Daily question targets
  for (const b of qBuckets) {
    if (t[b].questions <= 0) continue;
    push({
      key: `questions-${b}`,
      title: `${BUCKET_LABEL[b]}: ${t[b].questions} questions`,
      detail: `${p[b].questions.done}/${t[b].questions} done`,
      minutes: d.questions[b],
      priority: 2,
      bucket: b,
      activity: 'practice',
      progress: pct(p[b].questions),
    });
  }
  // 3. Vocabulary, idioms, phrasal verbs
  const e = p.english;
  if (t.english.vocab > 0) push({ key: 'vocab', title: `Learn ${t.english.vocab} vocabulary words`, detail: `${e.vocab.done}/${e.vocab.target}`, minutes: d.vocab, priority: 3, bucket: 'english', activity: 'vocabulary', progress: pct(e.vocab) });
  if (t.english.idioms > 0) push({ key: 'idioms', title: `Learn ${t.english.idioms} idioms and phrases`, detail: `${e.idioms.done}/${e.idioms.target}`, minutes: d.idioms, priority: 3, bucket: 'english', activity: 'vocabulary', progress: pct(e.idioms) });
  if (t.english.phrasal > 0) push({ key: 'phrasal', title: `Learn ${t.english.phrasal} phrasal verbs`, detail: `${e.phrasal.done}/${e.phrasal.target}`, minutes: d.phrasal, priority: 3, bucket: 'english', activity: 'vocabulary', progress: pct(e.phrasal) });
  // 4. PYQs
  if (t.english.pyq > 0) push({ key: 'english-pyq', title: `English: ${t.english.pyq} previous-year questions`, detail: `${e.pyq.done}/${e.pyq.target} done`, minutes: d.englishPyq, priority: 4, bucket: 'english', activity: 'pyq', progress: pct(e.pyq) });
  // 5–6. Mock and its analysis (exactly one by default)
  if (t.mocksPerDay > 0) {
    push({ key: 'mock', title: 'Full-length mock test (100 Q · 60 min)', detail: p.mockCount ? 'Completed' : 'Not taken yet', minutes: d.mock * t.mocksPerDay, priority: 5, activity: 'mock', progress: Math.min(1, p.mockCount / t.mocksPerDay) });
    push({ key: 'mock-analysis', title: 'Mock analysis', detail: p.mock?.analysed ? 'Analysis saved' : 'Review every wrong and skipped question', minutes: d.mockAnalysis, priority: 6, activity: 'mock-analysis', progress: p.mock?.analysed ? 1 : 0 });
  }
  // 7. Spaced revision
  const due = p.revisionsDue + p.revisionsDoneToday;
  if (due > 0) push({ key: 'revision', title: `Spaced revision (${due} topic${due > 1 ? 's' : ''})`, detail: `${p.revisionsDoneToday}/${due} done`, minutes: due * d.revisionEach, priority: 7, activity: 'revision', progress: p.revisionsDoneToday / due });
  // 8. Approved carried-over tasks (after the fixed targets, so those are preserved)
  for (const c of day?.carried ?? []) {
    push({ key: `carried-${c.pendingId}`, title: c.title, detail: 'Carried over — approved by you', minutes: c.minutes, priority: 8, bucket: c.bucket, activity: 'practice', progress: c.done ? 1 : 0, done: !!c.done, carriedPendingId: c.pendingId });
  }
  return tasks;
}

/** Place tasks into study slots in priority order. Tasks may be split across slots. */
export function allocate(tasks: PlanTask[], slots: Slot[]): { blocks: PlanBlock[]; overflow: { task: PlanTask; minutes: number }[] } {
  const free = slots.map((s) => ({ ...s, cursor: s.start }));
  const blocks: PlanBlock[] = [];
  const overflow: { task: PlanTask; minutes: number }[] = [];
  const ordered = tasks.slice().sort((a, b) => a.priority - b.priority);
  for (const task of ordered) {
    let left = task.minutes;
    const pieces: PlanBlock[] = [];
    for (const s of free) {
      if (left <= 0) break;
      const avail = s.end - s.cursor;
      if (avail <= 0) continue;
      // avoid fragments under 10 min unless that's all that's left of the task
      if (avail < 10 && left > avail) continue;
      const take = Math.min(avail, left);
      pieces.push({ kind: 'study', start: s.cursor, end: s.cursor + take, title: task.title, task });
      s.cursor += take;
      left -= take;
    }
    pieces.forEach((pc, i) => { if (pieces.length > 1) { pc.part = i + 1; pc.parts = pieces.length; } });
    blocks.push(...pieces);
    if (left > 0) overflow.push({ task, minutes: left });
  }
  return { blocks, overflow };
}

/** Full day timeline: study blocks + work + rest + sleep. */
export function planDay(data: AppData, date: string, p?: DayProgress): DayPlan {
  const schedule = data.days[date]?.schedule ?? data.settings.schedule;
  const tasks = buildTasks(data, date, p);
  const slots = studySlots(schedule);
  const { blocks, overflow } = allocate(tasks, slots);
  const capacityMin = slots.reduce((a, s) => a + s.end - s.start, 0);
  const plannedMin = tasks.reduce((a, t) => a + t.minutes, 0);
  const extra: PlanBlock[] = workIntervals(schedule).map((w) => ({ kind: 'work', start: w.start, end: w.end, title: w.label }));
  const rs = timeToMin(schedule.rest.start);
  extra.push({ kind: 'rest', start: rs, end: rs + rangeMinutes(schedule.rest.start, schedule.rest.end), title: 'Rest, meals and personal time' });
  const ss = timeToMin(schedule.sleep.start);
  extra.push({ kind: 'sleep', start: ss, end: ss + rangeMinutes(schedule.sleep.start, schedule.sleep.end), title: 'Sleep' });
  // unscheduled study minutes appear as free study time
  const all = [...blocks, ...extra].sort((a, b) => a.start - b.start);
  return { tasks, blocks: all, overflow, capacityMin, plannedMin, overloadMin: Math.max(0, plannedMin - capacityMin) };
}

/** Free study minutes on a date after its own fixed tasks and carried tasks. */
export function freeMinutes(data: AppData, date: string): number {
  const plan = planDay(data, date);
  return plan.capacityMin - plan.plannedMin;
}

/** Suggest when to fit a missed task: first date in the next week with room, otherwise today with an overload warning. */
export function suggestSlot(data: AppData, task: PendingTask, today: string): { date: string; fits: boolean; overloadBy: number } {
  for (let i = 0; i < 7; i++) {
    const date = addDays(today, i);
    const free = freeMinutes(data, date);
    if (free >= task.minutes) return { date, fits: true, overloadBy: 0 };
  }
  const free = freeMinutes(data, today);
  return { date: today, fits: false, overloadBy: task.minutes - Math.max(0, free) };
}
