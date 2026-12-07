import { addDays } from './dates';
import { uid } from './id';
import type { RevisionItem, RevisionOutcome } from './types';

/** Revisions at completion + each interval (default: same day, 1, 3, 7, 15, 30). */
export function scheduleRevisions(topicId: string, completedOn: string, intervals: number[]): RevisionItem[] {
  return intervals.map((offset) => ({
    id: uid('rv'),
    topicId,
    dueDate: addDays(completedOn, offset),
    offset,
    status: 'pending',
  }));
}

export const OUTCOME_LABEL: Record<RevisionOutcome, string> = {
  revised: 'Revised',
  'needs-practice': 'Needs more practice',
  difficult: 'Difficult',
  remembered: 'Remembered',
  'not-remembered': 'Not remembered',
};

/** Days until an extra review is added for weak outcomes; null = no extra review. */
const EXTRA_AFTER: Record<RevisionOutcome, number | null> = {
  revised: null,
  remembered: null,
  'needs-practice': 2,
  difficult: 1,
  'not-remembered': 1,
};

/**
 * Mark a revision done with an outcome. Weak outcomes put the topic back in the queue sooner
 * (an extra review), so difficult topics come round more often.
 */
export function applyOutcome(
  items: RevisionItem[],
  id: string,
  outcome: RevisionOutcome,
  today: string,
): { items: RevisionItem[]; topicId?: string; markDifficult: boolean; allScheduledDone: boolean } {
  const item = items.find((r) => r.id === id);
  if (!item) return { items, markDifficult: false, allScheduledDone: false };
  let next = items.map((r) => (r.id === id ? { ...r, status: 'done' as const, outcome, doneOn: today } : r));
  const extra = EXTRA_AFTER[outcome];
  if (extra !== null) {
    const due = addDays(today, extra);
    const already = next.some((r) => r.topicId === item.topicId && r.status === 'pending' && r.dueDate <= due);
    if (!already) next = [...next, { id: uid('rv'), topicId: item.topicId, dueDate: due, offset: -1, status: 'pending' }];
  }
  const scheduled = next.filter((r) => r.topicId === item.topicId && r.offset >= 0);
  const allScheduledDone = scheduled.length > 0 && scheduled.every((r) => r.status === 'done');
  return { items: next, topicId: item.topicId, markDifficult: outcome === 'difficult' || outcome === 'not-remembered', allScheduledDone };
}

export function revisionLabel(r: RevisionItem): string {
  if (r.offset < 0) return 'Extra review';
  if (r.offset === 0) return 'Same day';
  return `Day ${r.offset}`;
}
