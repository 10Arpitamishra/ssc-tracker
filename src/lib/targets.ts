import { bucketOfTopic } from './syllabusIndex';
import { timerElapsedSec } from './timer';
import type { AppData, BucketId, MockTest, Targets } from './types';

export interface Count { done: number; target: number }
export interface BucketProgress {
  topics: Count;
  questions: Count;
  correct: number;
  incorrect: number;
  fromMock: number;
}
export interface DayProgress {
  date: string;
  targets: Targets;
  quant: BucketProgress;
  reasoning: BucketProgress;
  gs: BucketProgress;
  staticgk: BucketProgress;
  english: { vocab: Count; idioms: Count; phrasal: Count; pyq: Count; correct: number; incorrect: number; fromMock: number };
  studySec: number;
  workSec: number;
  restSec: number;
  studyTargetSec: number;
  questions: { attempted: number; correct: number; incorrect: number; target: number; remaining: number; accuracy: number | null };
  mock?: MockTest;
  mockCount: number;
  revisionsDue: number;
  revisionsDoneToday: number;
  topicsCompleted: string[];
  completionPct: number;
}

export function targetsFor(data: AppData, date: string): Targets {
  return data.days[date]?.targets ?? data.settings.targets;
}

export function pct(c: Count): number {
  if (c.target <= 0) return c.done > 0 ? 1 : 0;
  return Math.min(1, c.done / c.target);
}
export function accuracy(correct: number, incorrect: number): number | null {
  const a = correct + incorrect;
  return a ? correct / a : null;
}

const MOCK_TO_BUCKET = { reasoning: 'reasoning', quant: 'quant', english: 'english', ga: 'gs' } as const;

/**
 * Everything the dashboard needs for one date, derived from logs.
 * Opening a topic never counts — only completed stages, logged questions and saved sessions do.
 */
export function computeDay(data: AppData, date: string, opts: { now?: number; includeLive?: boolean } = {}): DayProgress {
  const t = targetsFor(data, date);
  const mk = (topics: number, questions: number): BucketProgress => ({
    topics: { done: 0, target: topics },
    questions: { done: 0, target: questions },
    correct: 0,
    incorrect: 0,
    fromMock: 0,
  });
  const b: Record<'quant' | 'reasoning' | 'gs' | 'staticgk', BucketProgress> = {
    quant: mk(t.quant.topics, t.quant.questions),
    reasoning: mk(t.reasoning.topics, t.reasoning.questions),
    gs: mk(t.gs.topics, t.gs.questions),
    staticgk: mk(t.staticgk.topics, t.staticgk.questions),
  };
  const eng = {
    vocab: { done: 0, target: t.english.vocab },
    idioms: { done: 0, target: t.english.idioms },
    phrasal: { done: 0, target: t.english.phrasal },
    pyq: { done: 0, target: t.english.pyq },
    correct: 0,
    incorrect: 0,
    fromMock: 0,
  };

  // Topics completed today
  const topicsCompleted: string[] = [];
  for (const [id, p] of Object.entries(data.topicProgress)) {
    if (p.completedOn !== date) continue;
    topicsCompleted.push(id);
    const bk = bucketOfTopic(id);
    if (bk && bk !== 'english') b[bk].topics.done += 1;
  }

  // Practice questions
  for (const q of data.questionLogs) {
    if (q.date !== date) continue;
    if (q.bucket === 'english') {
      if (q.level !== 'pyq') continue;
      eng.pyq.done += q.attempted;
      eng.correct += q.correct;
      eng.incorrect += q.incorrect;
    } else {
      b[q.bucket].questions.done += q.attempted;
      b[q.bucket].correct += q.correct;
      b[q.bucket].incorrect += q.incorrect;
    }
  }

  // Mock (counted separately unless the student opts in)
  const mocks = data.mocks.filter((m) => m.date === date);
  if (data.settings.includeMockInPractice) {
    for (const m of mocks) {
      for (const [sec, r] of Object.entries(m.sections)) {
        const att = r.correct + r.incorrect;
        const bk = MOCK_TO_BUCKET[sec as keyof typeof MOCK_TO_BUCKET] as BucketId;
        if (bk === 'english') {
          eng.pyq.done += att; eng.correct += r.correct; eng.incorrect += r.incorrect; eng.fromMock += att;
        } else {
          const x = b[bk as keyof typeof b];
          x.questions.done += att; x.correct += r.correct; x.incorrect += r.incorrect; x.fromMock += att;
        }
      }
    }
  }

  // Vocabulary studied today
  for (const v of data.vocab) {
    if (v.studiedOn !== date) continue;
    if (v.kind === 'vocab') eng.vocab.done++;
    else if (v.kind === 'idiom') eng.idioms.done++;
    else eng.phrasal.done++;
  }

  // Time — only study sessions count toward the study target
  let studySec = 0, workSec = 0, restSec = 0;
  for (const s of data.sessions) {
    if (s.date !== date) continue;
    if (s.category === 'study') studySec += s.durationSec;
    else if (s.category === 'work') workSec += s.durationSec;
    else restSec += s.durationSec;
  }
  if (opts.includeLive && data.activeTimer && data.activeTimer.date === date) {
    const live = timerElapsedSec(data.activeTimer, opts.now);
    if (data.activeTimer.category === 'study') studySec += live;
    else if (data.activeTimer.category === 'work') workSec += live;
    else restSec += live;
  }

  const attempted = Object.values(b).reduce((a, x) => a + x.questions.done, 0) + eng.pyq.done;
  const correct = Object.values(b).reduce((a, x) => a + x.correct, 0) + eng.correct;
  const incorrect = Object.values(b).reduce((a, x) => a + x.incorrect, 0) + eng.incorrect;
  const qTarget = t.quant.questions + t.reasoning.questions + t.english.pyq + t.gs.questions + t.staticgk.questions;
  const remaining =
    Object.values(b).reduce((a, x) => a + Math.max(0, x.questions.target - x.questions.done), 0) +
    Math.max(0, eng.pyq.target - eng.pyq.done);

  const revisionsDue = data.revisions.filter((r) => r.status === 'pending' && r.dueDate <= date).length;
  const revisionsDoneToday = data.revisions.filter((r) => r.status === 'done' && r.doneOn === date).length;

  const studyTargetSec = t.studyHours * 3600;
  const parts = [
    pct(b.quant.topics), pct(b.quant.questions),
    pct(b.reasoning.topics), pct(b.reasoning.questions),
    pct(eng.vocab), pct(eng.idioms), pct(eng.phrasal), pct(eng.pyq),
    pct(b.gs.topics), pct(b.gs.questions),
    pct(b.staticgk.topics), pct(b.staticgk.questions),
    pct({ done: studySec, target: studyTargetSec }),
    pct({ done: mocks.length, target: t.mocksPerDay }),
  ];
  const completionPct = parts.reduce((a, x) => a + x, 0) / parts.length;

  return {
    date,
    targets: t,
    ...b,
    english: eng,
    studySec,
    workSec,
    restSec,
    studyTargetSec,
    questions: { attempted, correct, incorrect, target: qTarget, remaining, accuracy: accuracy(correct, incorrect) },
    mock: mocks[0],
    mockCount: mocks.length,
    revisionsDue,
    revisionsDoneToday,
    topicsCompleted,
    completionPct,
  };
}

export function totalPracticeTarget(t: Targets): number {
  return t.quant.questions + t.reasoning.questions + t.english.pyq + t.gs.questions + t.staticgk.questions;
}
