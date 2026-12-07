import { CHAPTERS, TOPICS } from './syllabusIndex';
import { LEARNING_STAGES, STAGES, type Stage, type SyllabusChapter, type SyllabusSubject, type TopicProgress } from './types';

/** Fraction (0..1) of the 7 tracked stages done for a topic. */
export function topicPct(p: TopicProgress | undefined): number {
  if (!p) return 0;
  return STAGES.filter((s) => p.stages[s]).length / STAGES.length;
}
export function isTopicComplete(p: TopicProgress | undefined): boolean {
  return !!p && LEARNING_STAGES.every((s) => p.stages[s]);
}
function avg(nums: number[]): number {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}
export function chapterPct(c: SyllabusChapter, tp: Record<string, TopicProgress>): number {
  return avg(c.topics.map((t) => topicPct(tp[t.id])));
}
export function subjectPct(s: SyllabusSubject, tp: Record<string, TopicProgress>): number {
  return avg(s.chapters.flatMap((c) => c.topics).map((t) => topicPct(tp[t.id])));
}
export function overallPct(tp: Record<string, TopicProgress>): number {
  return avg(TOPICS.map((t) => topicPct(tp[t.id])));
}
export function completedTopicCount(tp: Record<string, TopicProgress>, ids = TOPICS.map((t) => t.id)): number {
  return ids.filter((id) => isTopicComplete(tp[id])).length;
}

/**
 * Toggle a stage on a topic and keep `completedOn` consistent.
 * Returns the new progress plus whether the topic just became complete / incomplete.
 */
export function toggleStage(
  prev: TopicProgress | undefined,
  stage: Stage,
  on: boolean,
  date: string,
): { next: TopicProgress; becameComplete: boolean; becameIncomplete: boolean } {
  const wasComplete = isTopicComplete(prev);
  const stages = { ...(prev?.stages ?? {}) };
  if (on) stages[stage] = stages[stage] ?? date;
  else delete stages[stage];
  const next: TopicProgress = { ...(prev ?? { stages: {} }), stages };
  const nowComplete = isTopicComplete(next);
  if (nowComplete && !wasComplete) next.completedOn = date;
  if (!nowComplete) delete next.completedOn;
  return { next, becameComplete: nowComplete && !wasComplete, becameIncomplete: wasComplete && !nowComplete };
}

export function markAllLearning(prev: TopicProgress | undefined, date: string): TopicProgress {
  const stages = { ...(prev?.stages ?? {}) };
  for (const s of LEARNING_STAGES) stages[s] = stages[s] ?? date;
  return { ...(prev ?? { stages: {} }), stages, completedOn: prev?.completedOn ?? date };
}

export { CHAPTERS };
