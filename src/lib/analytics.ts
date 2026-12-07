import { BUCKET_LABEL } from './defaults';
import { addDays, daysInRange, monthKey, weekStart } from './dates';
import { mockMistakeTopics } from './mock';
import { CHAPTER_BY_ID, TOPIC_BY_ID, bucketOfTopic } from './syllabusIndex';
import type { AppData, BucketId } from './types';

export function studyByDay(data: AppData, from: string, to: string) {
  const map = new Map<string, { study: number; work: number; rest: number }>();
  for (const d of daysInRange(from, to)) map.set(d, { study: 0, work: 0, rest: 0 });
  for (const s of data.sessions) {
    const e = map.get(s.date);
    if (!e) continue;
    e[s.category] += s.durationSec;
  }
  return [...map.entries()].map(([date, v]) => ({ date, ...v }));
}
export function studyByWeek(data: AppData, weeks: number, today: string) {
  const start = weekStart(addDays(today, -7 * (weeks - 1)));
  const rows = studyByDay(data, start, today);
  const map = new Map<string, number>();
  for (const r of rows) map.set(weekStart(r.date), (map.get(weekStart(r.date)) ?? 0) + r.study);
  return [...map.entries()].map(([week, study]) => ({ week, study }));
}
export function studyByMonth(data: AppData) {
  const map = new Map<string, number>();
  for (const s of data.sessions) if (s.category === 'study') map.set(monthKey(s.date), (map.get(monthKey(s.date)) ?? 0) + s.durationSec);
  return [...map.entries()].sort().map(([month, study]) => ({ month, study }));
}
export function subjectTime(data: AppData, from?: string, to?: string) {
  const out: Record<string, number> = {};
  for (const s of data.sessions) {
    if (s.category !== 'study') continue;
    if (from && s.date < from) continue;
    if (to && s.date > to) continue;
    const k = s.bucket ?? 'other';
    out[k] = (out[k] ?? 0) + s.durationSec;
  }
  return Object.entries(out).map(([bucket, sec]) => ({ bucket, label: BUCKET_LABEL[bucket] ?? 'Other', sec })).sort((a, b) => b.sec - a.sec);
}
export function questionTotals(data: AppData) {
  const by: Record<string, { attempted: number; correct: number; incorrect: number }> = {};
  let attempted = 0, correct = 0, incorrect = 0;
  for (const q of data.questionLogs) {
    const e = (by[q.bucket] ??= { attempted: 0, correct: 0, incorrect: 0 });
    e.attempted += q.attempted; e.correct += q.correct; e.incorrect += q.incorrect;
    attempted += q.attempted; correct += q.correct; incorrect += q.incorrect;
  }
  return { attempted, correct, incorrect, accuracy: correct + incorrect ? correct / (correct + incorrect) : null, by };
}

/** Chapter accuracy from practice logs plus mock mistakes; needs at least `min` attempts to be ranked. */
export function chapterStrength(data: AppData, min = 10) {
  const map = new Map<string, { chapterId: string; attempted: number; correct: number; incorrect: number; mockMistakes: number }>();
  const get = (cid: string) => {
    let e = map.get(cid);
    if (!e) { e = { chapterId: cid, attempted: 0, correct: 0, incorrect: 0, mockMistakes: 0 }; map.set(cid, e); }
    return e;
  };
  for (const q of data.questionLogs) {
    if (!q.topicId) continue;
    const t = TOPIC_BY_ID.get(q.topicId);
    if (!t) continue;
    const e = get(t.chapterId);
    e.attempted += q.attempted; e.correct += q.correct; e.incorrect += q.incorrect;
  }
  for (const m of mockMistakeTopics(data.mocks)) {
    const t = TOPIC_BY_ID.get(m.topicId);
    if (t) get(t.chapterId).mockMistakes += m.count;
  }
  const rows = [...map.values()]
    .filter((e) => e.correct + e.incorrect >= min)
    .map((e) => ({
      ...e,
      name: CHAPTER_BY_ID.get(e.chapterId)?.name ?? e.chapterId,
      bucket: (bucketOfTopic(CHAPTER_BY_ID.get(e.chapterId)?.topics[0]?.id ?? '') ?? 'gs') as BucketId,
      // mock mistakes drag the score down a little so repeated mock errors surface
      accuracy: e.correct / (e.correct + e.incorrect),
      score: e.correct / (e.correct + e.incorrect) - Math.min(0.2, e.mockMistakes * 0.02),
    }));
  const weakest = rows.slice().sort((a, b) => a.score - b.score).slice(0, 5);
  const strongest = rows.slice().sort((a, b) => b.score - a.score).slice(0, 5);
  return { weakest, strongest, rows };
}

/** Share of revisions due in the window that were done on or before their due date. */
export function revisionConsistency(data: AppData, today: string, days = 30) {
  const from = addDays(today, -days);
  const due = data.revisions.filter((r) => r.dueDate >= from && r.dueDate <= today);
  if (!due.length) return { onTime: 0, total: 0, rate: null as number | null, overdue: 0 };
  const onTime = due.filter((r) => r.status === 'done' && (r.doneOn ?? '') <= r.dueDate).length;
  const overdue = due.filter((r) => r.status === 'pending' && r.dueDate < today).length;
  return { onTime, total: due.length, rate: onTime / due.length, overdue };
}

export function vocabCounts(data: AppData) {
  const out = { vocab: { total: 0, learned: 0, difficult: 0, revision: 0 }, idiom: { total: 0, learned: 0, difficult: 0, revision: 0 }, phrasal: { total: 0, learned: 0, difficult: 0, revision: 0 } };
  for (const v of data.vocab) {
    const e = out[v.kind];
    e.total++;
    if (v.status === 'learned') e.learned++;
    if (v.status === 'difficult') e.difficult++;
    if (v.status === 'revision') e.revision++;
  }
  return out;
}

/** Is syllabus completion keeping pace with the plan (linear from start date to deadline)? */
export function onTrack(syllabusPct: number, startDate: string, deadline: string, today: string) {
  const total = Math.max(1, (new Date(deadline).getTime() - new Date(startDate).getTime()) / 86400000);
  const elapsed = Math.min(total, Math.max(0, (new Date(today).getTime() - new Date(startDate).getTime()) / 86400000));
  const expected = elapsed / total;
  return { expected, actual: syllabusPct, onTrack: syllabusPct + 0.02 >= expected, gap: syllabusPct - expected };
}
