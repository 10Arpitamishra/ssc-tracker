import { addDays, todayStr } from '../lib/dates';
import { uid } from '../lib/id';
import { mockScore, sectionsFromQuestions } from '../lib/mock';
import { isTopicComplete, markAllLearning, toggleStage } from '../lib/progress';
import { applyOutcome, scheduleRevisions } from '../lib/revision';
import { rollover } from '../lib/rollover';
import { pauseTimer, resumeTimer, timerElapsedSec } from '../lib/timer';
import type {
  ActiveTimer, AppData, BucketId, Category, DayRecord, EnglishPyqItem, LifestyleEntry, MockTest, Note, QLevel,
  QuestionLog, RevisionOutcome, Session, Settings, Stage, TopicProgress, VocabItem, VocabKind, WordStatus,
} from '../lib/types';
import { getData, update } from './store';

// ───────── Days ─────────
function newDay(d: AppData, date: string): DayRecord {
  const s = d.settings;
  return {
    date,
    targets: structuredClone(s.targets),
    schedule: structuredClone(s.schedule),
    durations: structuredClone(s.durations),
    lifestyleTargets: structuredClone(s.lifestyle),
    lifestyle: {},
    carried: [],
    taskDone: {},
  };
}
/** Snapshot today's targets/schedule so later settings changes never rewrite history. */
function withDay(d: AppData, date: string): Record<string, DayRecord> {
  if (d.days[date]) return d.days;
  return { ...d.days, [date]: newDay(d, date) };
}
export function ensureDay(date: string) {
  const d = getData();
  if (!d.days[date]) update((x) => ({ days: withDay(x, date) }));
}

/** Close past days: unfinished tasks go to the pending list for the student to reschedule. */
export function runRollover(today = todayStr()) {
  const d = getData();
  const yesterday = addDays(today, -1);
  if (d.meta.lastRollover && d.meta.lastRollover >= yesterday) {
    ensureDay(today);
    return;
  }
  const { pending, closed, reopened } = rollover(d, today);
  update((x) => {
    const days = { ...withDay(x, today) };
    for (const date of closed) days[date] = { ...(days[date] ?? newDay(x, date)), closed: true };
    const reopenedSet = new Set(reopened);
    const existing = x.pending.map((p) => (reopenedSet.has(p.id) ? { ...p, status: 'pending' as const, scheduledFor: undefined } : p));
    return { days, pending: [...existing, ...pending], meta: { ...x.meta, lastRollover: yesterday } };
  });
}

// ───────── Pending tasks ─────────
export function approvePending(id: string, date: string) {
  update((x) => {
    const p = x.pending.find((q) => q.id === id);
    if (!p || !p.reschedulable) return {};
    const days = { ...withDay(x, date) };
    const day = days[date];
    if (day.carried.some((c) => c.pendingId === id)) return {};
    days[date] = { ...day, carried: [...day.carried, { pendingId: id, title: p.title, minutes: p.minutes, bucket: p.bucket }] };
    return { days, pending: x.pending.map((q) => (q.id === id ? { ...q, status: 'scheduled' as const, scheduledFor: date } : q)) };
  });
}
export function setPendingStatus(id: string, status: 'dropped' | 'acknowledged' | 'pending') {
  update((x) => ({ pending: x.pending.map((q) => (q.id === id ? { ...q, status, scheduledFor: status === 'pending' ? undefined : q.scheduledFor } : q)) }));
}
export function setTaskDone(date: string, key: string, done: boolean) {
  update((x) => {
    const days = { ...withDay(x, date) };
    const day = days[date];
    if (key.startsWith('carried-')) {
      const pid = key.slice('carried-'.length);
      days[date] = { ...day, carried: day.carried.map((c) => (c.pendingId === pid ? { ...c, done } : c)) };
      return { days };
    }
    days[date] = { ...day, taskDone: { ...day.taskDone, [key]: done } };
    return { days };
  });
}

// ───────── Questions ─────────
export interface QuestionInput {
  date?: string;
  bucket: BucketId;
  topicId?: string;
  level: QLevel;
  attempted: number;
  correct: number;
  incorrect: number;
  timeSec: number;
  difficult?: string;
  mistakes?: string;
  weakTypes?: string;
  sessionId?: string;
  source?: QuestionLog['source'];
}
export function validateQuestions(q: { attempted: number; correct: number; incorrect: number }): string | null {
  if ([q.attempted, q.correct, q.incorrect].some((n) => !Number.isFinite(n) || n < 0)) return 'Numbers cannot be negative.';
  if (q.attempted <= 0) return 'Enter how many questions you attempted.';
  if (q.correct + q.incorrect > q.attempted) return 'Correct + incorrect cannot exceed attempted.';
  return null;
}
export function logQuestions(q: QuestionInput): QuestionLog {
  const date = q.date ?? todayStr();
  const log: QuestionLog = { id: uid('q'), createdAt: Date.now(), source: q.source ?? 'practice', ...q, date };
  update((x) => ({ questionLogs: [...x.questionLogs, log], days: withDay(x, date) }));
  return log;
}
export function deleteQuestionLog(id: string) {
  update((x) => ({ questionLogs: x.questionLogs.filter((q) => q.id !== id), englishPyq: x.englishPyq.filter((p) => p.logId !== id) }));
}
export function addEnglishPyq(item: Omit<EnglishPyqItem, 'id' | 'logId' | 'isCorrect' | 'date'> & { date?: string }) {
  const date = item.date ?? todayStr();
  const isCorrect = item.studentAnswer.trim().toLowerCase() === item.correctAnswer.trim().toLowerCase();
  const log: QuestionLog = {
    id: uid('q'), date, bucket: 'english', level: 'pyq', attempted: 1, correct: isCorrect ? 1 : 0, incorrect: isCorrect ? 0 : 1,
    timeSec: item.timeSec, source: 'english-pyq', createdAt: Date.now(),
  };
  const pyq: EnglishPyqItem = { ...item, date, id: uid('ep'), logId: log.id, isCorrect };
  update((x) => ({ englishPyq: [...x.englishPyq, pyq], questionLogs: [...x.questionLogs, log], days: withDay(x, date) }));
}

// ───────── Syllabus ─────────
function afterProgressChange(x: AppData, topicId: string, prev: TopicProgress | undefined, next: TopicProgress) {
  let revisions = x.revisions;
  if (!isTopicComplete(prev) && isTopicComplete(next) && next.completedOn) {
    revisions = [...revisions.filter((r) => !(r.topicId === topicId && r.status === 'pending')), ...scheduleRevisions(topicId, next.completedOn, x.settings.revisionIntervals)];
  } else if (isTopicComplete(prev) && !isTopicComplete(next)) {
    // un-completing removes future revisions but keeps the history of ones already done
    revisions = revisions.filter((r) => !(r.topicId === topicId && r.status === 'pending'));
  }
  return { topicProgress: { ...x.topicProgress, [topicId]: next }, revisions };
}
export function setStage(topicId: string, stage: Stage, on: boolean, date = todayStr()) {
  update((x) => {
    const prev = x.topicProgress[topicId];
    const { next } = toggleStage(prev, stage, on, date);
    return { ...afterProgressChange(x, topicId, prev, next), days: withDay(x, date) };
  });
}
export function completeTopic(topicId: string, date = todayStr()) {
  update((x) => {
    const prev = x.topicProgress[topicId];
    const next = markAllLearning(prev, date);
    return { ...afterProgressChange(x, topicId, prev, next), days: withDay(x, date) };
  });
}
export function setTopicDifficult(topicId: string, difficult: boolean) {
  update((x) => ({ topicProgress: { ...x.topicProgress, [topicId]: { ...(x.topicProgress[topicId] ?? { stages: {} }), difficult } } }));
}

// ───────── Revision ─────────
export function recordRevision(id: string, outcome: RevisionOutcome, date = todayStr()) {
  update((x) => {
    const r = applyOutcome(x.revisions, id, outcome, date);
    if (!r.topicId) return {};
    const tp = { ...(x.topicProgress[r.topicId] ?? { stages: {} }) };
    tp.stages = { ...tp.stages };
    if (r.markDifficult) tp.difficult = true;
    if (outcome === 'remembered' && tp.difficult) {
      // two remembered outcomes in a row clear the difficult flag
      const last = x.revisions.filter((v) => v.topicId === r.topicId && v.status === 'done').sort((a, b) => (a.doneOn ?? '') < (b.doneOn ?? '') ? 1 : -1)[0];
      if (last?.outcome === 'remembered') tp.difficult = false;
    }
    if (r.allScheduledDone && !tp.stages.revision) tp.stages.revision = date;
    return { revisions: r.items, topicProgress: { ...x.topicProgress, [r.topicId]: tp }, days: withDay(x, date) };
  });
}
export function addManualRevision(topicId: string, dueDate: string) {
  update((x) => ({ revisions: [...x.revisions, { id: uid('rv'), topicId, dueDate, offset: -1, status: 'pending' }] }));
}

// ───────── Vocabulary ─────────
export function addVocab(items: Omit<VocabItem, 'id' | 'addedOn' | 'updatedAt'>[], date = todayStr()) {
  const now = Date.now();
  const rows: VocabItem[] = items.map((i) => ({
    ...i, id: uid('v'), addedOn: date, updatedAt: now, studiedOn: i.status !== 'new' ? date : undefined,
  }));
  update((x) => ({ vocab: [...rows, ...x.vocab], days: withDay(x, date) }));
}
export function updateVocab(id: string, patch: Partial<VocabItem>) {
  update((x) => ({ vocab: x.vocab.map((v) => (v.id === id ? { ...v, ...patch, updatedAt: Date.now() } : v)) }));
}
export function setVocabStatus(id: string, status: WordStatus, date = todayStr()) {
  update((x) => ({
    vocab: x.vocab.map((v) => v.id === id ? { ...v, status, studiedOn: v.studiedOn ?? (status !== 'new' ? date : undefined), updatedAt: Date.now() } : v),
    days: withDay(x, date),
  }));
}
export function deleteVocab(id: string) {
  update((x) => ({ vocab: x.vocab.filter((v) => v.id !== id) }));
}
/** "word - meaning" or "word: meaning" per line. */
export function parseBulkVocab(text: string, kind: VocabKind): Omit<VocabItem, 'id' | 'addedOn' | 'updatedAt'>[] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    const m = line.match(/^(.+?)\s*(?:[-–—:=|]|\t)\s*(.+)$/);
    const term = (m ? m[1] : line).trim();
    const meaning = (m ? m[2] : '').trim();
    return { kind, term, meaning, status: 'new' as WordStatus };
  });
}

// ───────── Mocks ─────────
export function mocksOn(date: string) {
  return getData().mocks.filter((m) => m.date === date);
}
export function saveMock(m: Omit<MockTest, 'id' | 'number' | 'createdAt'> & { id?: string }): { ok: boolean; error?: string; id?: string } {
  const d = getData();
  const sections = m.mode === 'questionwise' && m.questions ? sectionsFromQuestions(m.questions) : m.sections;
  const sameDay = d.mocks.filter((x) => x.date === m.date && x.id !== m.id);
  if (!m.id && sameDay.length >= d.settings.targets.mocksPerDay && !d.settings.allowExtraMock) {
    return { ok: false, error: `A full-length mock is already logged for this date. The plan is exactly ${d.settings.targets.mocksPerDay} per day (you can allow extra mocks in Settings).` };
  }
  const id = m.id ?? uid('m');
  update((x) => {
    const existing = x.mocks.find((k) => k.id === id);
    const number = existing?.number ?? x.mocks.reduce((a, k) => Math.max(a, k.number), 0) + 1;
    const rec: MockTest = { ...m, sections, id, number, createdAt: existing?.createdAt ?? Date.now() };
    const mocks = existing ? x.mocks.map((k) => (k.id === id ? rec : k)) : [...x.mocks, rec];
    return { mocks, days: withDay(x, m.date) };
  });
  return { ok: true, id };
}
export function deleteMock(id: string) {
  update((x) => ({ mocks: x.mocks.filter((m) => m.id !== id) }));
}
export { mockScore };

// ───────── Notes ─────────
export function saveNote(n: Partial<Note> & { title: string; body: string }) {
  update((x) => {
    const now = Date.now();
    if (n.id && x.notes.some((k) => k.id === n.id)) return { notes: x.notes.map((k) => (k.id === n.id ? { ...k, ...n, updatedAt: now } : k)) };
    return { notes: [{ id: uid('n'), createdAt: now, updatedAt: now, ...n } as Note, ...x.notes] };
  });
}
export function deleteNote(id: string) {
  update((x) => ({ notes: x.notes.filter((n) => n.id !== id) }));
}

// ───────── Timer & sessions ─────────
export function startTimer(t: Omit<ActiveTimer, 'segments' | 'date'>) {
  const now = Date.now();
  update(() => ({ activeTimer: { ...t, segments: [{ start: now }], date: todayStr() } }));
}
export function pauseActive() {
  update((x) => (x.activeTimer ? { activeTimer: pauseTimer(x.activeTimer) } : {}));
}
export function resumeActive() {
  update((x) => (x.activeTimer ? { activeTimer: resumeTimer(x.activeTimer) } : {}));
}
export function updateActive(patch: Partial<ActiveTimer>) {
  update((x) => (x.activeTimer ? { activeTimer: { ...x.activeTimer, ...patch } } : {}));
}
export function discardActive() {
  update(() => ({ activeTimer: null }));
}
export interface SessionForm { questions: number; correct: number; incorrect: number; notes?: string }
/** Stop the running timer and save it. Paused time is never counted. */
export function saveActiveSession(form: SessionForm): Session | null {
  const d = getData();
  const t = d.activeTimer;
  if (!t) return null;
  const stopped = pauseTimer(t);
  const durationSec = timerElapsedSec(stopped);
  const session: Session = {
    id: uid('s'),
    date: t.date,
    startedAt: stopped.segments[0].start,
    endedAt: stopped.segments[stopped.segments.length - 1].end!,
    durationSec,
    category: t.category,
    bucket: t.bucket,
    topicId: t.topicId,
    activity: t.activity,
    difficulty: t.difficulty,
    questions: form.questions,
    correct: form.correct,
    incorrect: form.incorrect,
    notes: form.notes,
  };
  commitSession(session);
  update(() => ({ activeTimer: null }));
  return session;
}
export function addManualSession(s: Omit<Session, 'id'>) {
  const session = { ...s, id: uid('s'), manual: true };
  commitSession(session);
  return session;
}
function commitSession(session: Session) {
  update((x) => {
    const patch: Partial<AppData> = { sessions: [...x.sessions, session], days: withDay(x, session.date) };
    if (session.category === 'study' && session.bucket && session.questions > 0) {
      const level: QLevel = session.activity === 'pyq' ? 'pyq' : session.difficulty === 'hard' ? 'advanced' : session.difficulty === 'easy' ? 'beginner' : 'intermediate';
      const log: QuestionLog = {
        id: uid('q'), date: session.date, bucket: session.bucket, topicId: session.topicId, level,
        attempted: session.questions, correct: session.correct, incorrect: session.incorrect, timeSec: session.durationSec,
        sessionId: session.id, source: 'session', createdAt: Date.now(),
      };
      patch.questionLogs = [...x.questionLogs, log];
    }
    return patch;
  });
}
export function deleteSession(id: string) {
  update((x) => ({ sessions: x.sessions.filter((s) => s.id !== id), questionLogs: x.questionLogs.filter((q) => q.sessionId !== id) }));
}
export function categoryLabel(c: Category) {
  return c === 'study' ? 'SSC preparation' : c === 'work' ? 'Job / class / work' : 'Rest';
}

// ───────── Lifestyle ─────────
export function setLifestyle(date: string, patch: Partial<LifestyleEntry>) {
  update((x) => {
    const days = { ...withDay(x, date) };
    days[date] = { ...days[date], lifestyle: { ...days[date].lifestyle, ...patch } };
    return { days };
  });
}

// ───────── Settings ─────────
/** Save settings. Past days keep their own snapshot; today is updated only if asked. */
export function saveSettings(next: Settings, applyToToday: boolean) {
  const today = todayStr();
  update((x) => {
    const days = { ...x.days };
    if (applyToToday && days[today]) {
      days[today] = {
        ...days[today],
        targets: structuredClone(next.targets),
        schedule: structuredClone(next.schedule),
        durations: structuredClone(next.durations),
        lifestyleTargets: structuredClone(next.lifestyle),
      };
    }
    return {
      settings: next,
      settingsHistory: [...x.settingsHistory, { changedAt: Date.now(), settings: x.settings }].slice(-50),
      days,
    };
  });
}
