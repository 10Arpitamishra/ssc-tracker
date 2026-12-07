import { describe, expect, it } from 'vitest';
import { SYLLABUS } from '../data/syllabus';
import { addDays, rangeMinutes } from './dates';
import { emptyData } from './defaults';
import { blankQuestions, compareWithPrevious, mockAccuracy, mockScore, repeatedMistakes, sectionsFromQuestions, validateSections } from './mock';
import { allocate, buildTasks, planDay, studyCapacityMin, studySlots, workIntervals } from './planner';
import { isTopicComplete, overallPct, toggleStage, markAllLearning, subjectPct } from './progress';
import { applyOutcome, scheduleRevisions } from './revision';
import { missedTasksFor, rollover } from './rollover';
import { TOPICS, bucketOfTopic, topicsForBucket } from './syllabusIndex';
import { computeDay, totalPracticeTarget } from './targets';
import { pauseTimer, resumeTimer, timerElapsedSec } from './timer';
import type { ActiveTimer, AppData, MockTest, Session } from './types';

const D = '2026-12-07';
const fresh = (): AppData => {
  const d = emptyData(D);
  d.meta.createdAt = new Date(2026, 11, 1).getTime();
  return d;
};
const session = (p: Partial<Session>): Session => ({
  id: Math.random().toString(), date: D, startedAt: 0, endedAt: 0, durationSec: 3600, category: 'study', questions: 0, correct: 0, incorrect: 0, ...p,
});

describe('permanent schedule', () => {
  const s = emptyData(D).settings.schedule;
  it('has the fixed blocks', () => {
    expect(s.morning).toEqual({ start: '03:00', end: '12:00' });
    expect(s.rest).toEqual({ start: '12:00', end: '16:00' });
    expect(s.evening).toEqual({ start: '16:00', end: '23:00' });
    expect(s.sleep).toEqual({ start: '23:00', end: '03:00' });
    expect(rangeMinutes(s.sleep.start, s.sleep.end)).toBe(240);
  });
  it('has two 2-hour work blocks, one per window', () => {
    const w = workIntervals(s);
    expect(w).toHaveLength(2);
    expect(w.map((x) => x.end - x.start)).toEqual([120, 120]);
    expect(w.map((x) => x.window).sort()).toEqual(['evening', 'morning']);
  });
  it('leaves 7h morning + 5h evening = 12h study', () => {
    const slots = studySlots(s);
    const morning = slots.filter((x) => x.window === 'morning').reduce((a, x) => a + x.end - x.start, 0);
    const evening = slots.filter((x) => x.window === 'evening').reduce((a, x) => a + x.end - x.start, 0);
    expect(morning).toBe(420);
    expect(evening).toBe(300);
    expect(studyCapacityMin(s)).toBe(720);
  });
  it('keeps 12h study when the work block is moved, and never overlaps work', () => {
    const moved = { ...s, workBlocks: [{ ...s.workBlocks[0], start: '05:30' }, { ...s.workBlocks[1], start: '16:00' }] };
    expect(studyCapacityMin(moved)).toBe(720);
    const work = workIntervals(moved);
    for (const sl of studySlots(moved)) for (const w of work) expect(sl.end <= w.start || sl.start >= w.end).toBe(true);
  });
  it('clamps a work block that would spill outside its window', () => {
    const bad = { ...s, workBlocks: [{ ...s.workBlocks[0], start: '11:30' }, s.workBlocks[1]] };
    const w = workIntervals(bad)[0];
    expect(w.end).toBe(12 * 60);
    expect(studyCapacityMin(bad)).toBe(720);
  });
});

describe('daily targets', () => {
  it('defaults match the permanent targets', () => {
    const t = emptyData(D).settings.targets;
    expect(t.studyHours).toBe(12);
    expect(t.quant).toEqual({ topics: 1, questions: 100 });
    expect(t.reasoning).toEqual({ topics: 1, questions: 50 });
    expect(t.english).toEqual({ vocab: 25, idioms: 25, phrasal: 25, pyq: 100 });
    expect(t.gs).toEqual({ topics: 1, questions: 100 });
    expect(t.staticgk).toEqual({ topics: 1, questions: 50 });
    expect(totalPracticeTarget(t)).toBe(400);
    expect(t.mocksPerDay).toBe(1);
  });
  it('counts only study sessions toward the study target', () => {
    const d = fresh();
    d.sessions = [session({ category: 'study', durationSec: 7200 }), session({ category: 'work', durationSec: 7200 }), session({ category: 'rest', durationSec: 3600 })];
    const p = computeDay(d, D);
    expect(p.studySec).toBe(7200);
    expect(p.workSec).toBe(7200);
    expect(p.restSec).toBe(3600);
    expect(p.studyTargetSec).toBe(12 * 3600);
  });
  it('aggregates questions by subject and keeps mocks separate by default', () => {
    const d = fresh();
    d.questionLogs = [
      { id: '1', date: D, bucket: 'quant', level: 'beginner', attempted: 40, correct: 30, incorrect: 10, timeSec: 0, source: 'practice', createdAt: 0 },
      { id: '2', date: D, bucket: 'english', level: 'pyq', attempted: 20, correct: 15, incorrect: 5, timeSec: 0, source: 'practice', createdAt: 0 },
    ];
    d.mocks = [mock({ date: D })];
    let p = computeDay(d, D);
    expect(p.quant.questions.done).toBe(40);
    expect(p.english.pyq.done).toBe(20);
    expect(p.questions.attempted).toBe(60);
    expect(p.questions.target).toBe(400);
    expect(p.questions.remaining).toBe(340);
    expect(p.questions.accuracy).toBeCloseTo(45 / 60);
    d.settings.includeMockInPractice = true;
    p = computeDay(d, D);
    expect(p.quant.questions.done).toBeGreaterThan(40);
  });
  it('does not mark a topic target done just by opening a topic', () => {
    const d = fresh();
    const topic = topicsForBucket('quant')[0];
    d.topicProgress[topic.id] = { stages: { concept: D } };
    expect(computeDay(d, D).quant.topics.done).toBe(0);
    d.topicProgress[topic.id] = markAllLearning(undefined, D);
    expect(computeDay(d, D).quant.topics.done).toBe(1);
  });
  it('uses the day snapshot so changing settings does not rewrite history', () => {
    const d = fresh();
    d.days[D] = { date: D, targets: structuredClone(d.settings.targets), schedule: d.settings.schedule, durations: d.settings.durations, lifestyleTargets: d.settings.lifestyle, lifestyle: {}, carried: [], taskDone: {} };
    d.settings.targets.quant.questions = 150;
    expect(computeDay(d, D).quant.questions.target).toBe(100);
    expect(computeDay(d, addDays(D, 1)).quant.questions.target).toBe(150);
  });
});

function mock(p: Partial<MockTest> = {}): MockTest {
  const scheme = emptyData(D).settings.mockScheme;
  return {
    id: Math.random().toString(), number: 1, date: D, name: 'Mock', mode: 'manual', timeMin: 58, mistakes: [], scheme, createdAt: 0,
    sections: {
      reasoning: { correct: 20, incorrect: 3, unattempted: 2 },
      ga: { correct: 15, incorrect: 6, unattempted: 4 },
      quant: { correct: 18, incorrect: 4, unattempted: 3 },
      english: { correct: 21, incorrect: 2, unattempted: 2 },
    },
    ...p,
  };
}

describe('mock scoring', () => {
  it('scores 2 per correct and −0.5 per incorrect', () => {
    const m = mock();
    // correct 74, incorrect 15 → 148 − 7.5
    expect(mockScore(m)).toBe(140.5);
    expect(mockAccuracy(m)).toBeCloseTo(74 / 89);
  });
  it('full marks is 200 and all-wrong is −50', () => {
    const all = (c: number, i: number, u: number) => ({ correct: c, incorrect: i, unattempted: u });
    expect(mockScore(mock({ sections: { reasoning: all(25, 0, 0), ga: all(25, 0, 0), quant: all(25, 0, 0), english: all(25, 0, 0) } }))).toBe(200);
    expect(mockScore(mock({ sections: { reasoning: all(0, 25, 0), ga: all(0, 25, 0), quant: all(0, 25, 0), english: all(0, 25, 0) } }))).toBe(-50);
  });
  it('validates that sections add up to 25', () => {
    const m = mock();
    expect(validateSections(m.sections, m.scheme)).toBeNull();
    expect(validateSections({ ...m.sections, ga: { correct: 30, incorrect: 0, unattempted: 0 } }, m.scheme)).toMatch(/25/);
  });
  it('builds sections from question-wise logging', () => {
    const qs = blankQuestions(mock().scheme);
    expect(qs).toHaveLength(100);
    expect(qs[0].section).toBe('reasoning');
    expect(qs[99].section).toBe('english');
    qs[0].status = 'correct';
    qs[30].status = 'incorrect';
    const s = sectionsFromQuestions(qs);
    expect(s.reasoning).toEqual({ correct: 1, incorrect: 0, unattempted: 24 });
    expect(s.ga).toEqual({ correct: 0, incorrect: 1, unattempted: 24 });
  });
  it('compares with the previous mock and finds repeated mistakes', () => {
    const t = TOPICS[0].id;
    const a = mock({ id: 'a', number: 1, date: '2026-12-01', mistakes: [{ id: '1', section: 'quant', topicId: t, type: 'concept', note: '' }] });
    const b = mock({ id: 'b', number: 2, date: '2026-12-02', sections: { ...mock().sections, quant: { correct: 22, incorrect: 2, unattempted: 1 } }, mistakes: [{ id: '2', section: 'quant', topicId: t, type: 'calculation', note: '' }] });
    const c = compareWithPrevious([a, b], 'b')!;
    expect(c.scoreDelta).toBe(9); // +4 correct (8) and −2 incorrect (+1)
    expect(repeatedMistakes([a, b]).map((r) => r.topicId)).toEqual([t]);
  });
});

describe('spaced revision', () => {
  it('schedules same day, 1, 3, 7, 15 and 30 days after completion', () => {
    const items = scheduleRevisions('t1', D, [0, 1, 3, 7, 15, 30]);
    expect(items.map((i) => i.dueDate)).toEqual([D, '2026-12-08', '2026-12-10', '2026-12-14', '2026-12-22', '2027-01-06']);
  });
  it('brings difficult topics back sooner', () => {
    const items = applyOutcome(scheduleRevisions('t1', D, [0, 1, 3, 7, 15, 30]), '', 'revised', D).items;
    items[0] = { ...items[0], status: 'done', doneOn: D, outcome: 'revised' };
    const r = applyOutcome(items, items[1].id, 'difficult', '2026-12-08');
    // next scheduled one is Dec 10; an extra one is added on Dec 9
    expect(r.items.filter((i) => i.offset === -1).map((i) => i.dueDate)).toEqual(['2026-12-09']);
    expect(r.markDifficult).toBe(true);
    const ok = applyOutcome(items, items[1].id, 'remembered', '2026-12-08');
    expect(ok.items.some((i) => i.offset === -1)).toBe(false);
  });
});

describe('syllabus', () => {
  it('has four subjects with detailed topics and micro-topics', () => {
    expect(SYLLABUS.map((s) => s.id)).toEqual(['quant', 'reasoning', 'english', 'ga']);
    expect(TOPICS.length).toBeGreaterThan(200);
    expect(TOPICS.every((t) => t.micro.length > 0)).toBe(true);
    expect(TOPICS.some((t) => t.official)).toBe(true);
    expect(TOPICS.some((t) => !t.official)).toBe(true);
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
  });
  it('splits General Awareness into GS areas and a separate Static GK tracker', () => {
    const gaAreas = new Set(SYLLABUS.find((s) => s.id === 'ga')!.chapters.map((c) => c.area));
    for (const a of ['History', 'Polity', 'Geography', 'Economics', 'Physics', 'Chemistry', 'Biology', 'Environment', 'Art and Culture', 'Science and Technology', 'Current Affairs', 'Static GK']) expect(gaAreas.has(a)).toBe(true);
    expect(topicsForBucket('staticgk').length).toBeGreaterThan(15);
    expect(topicsForBucket('gs').length).toBeGreaterThan(50);
    expect(bucketOfTopic(topicsForBucket('staticgk')[0].id)).toBe('staticgk');
  });
  it('completion updates subject and overall progress', () => {
    const tp: AppData['topicProgress'] = {};
    expect(overallPct(tp)).toBe(0);
    const q = SYLLABUS[0];
    const first = q.chapters[0].topics[0];
    let r = toggleStage(undefined, 'concept', true, D);
    expect(r.becameComplete).toBe(false);
    tp[first.id] = markAllLearning(r.next, D);
    expect(isTopicComplete(tp[first.id])).toBe(true);
    expect(subjectPct(q, tp)).toBeGreaterThan(0);
    expect(overallPct(tp)).toBeGreaterThan(0);
    r = toggleStage(tp[first.id], 'pyq', false, D);
    expect(r.becameIncomplete).toBe(true);
    expect(r.next.completedOn).toBeUndefined();
  });
});

describe('timer', () => {
  it('excludes paused time', () => {
    let t: ActiveTimer = { category: 'study', segments: [{ start: 0 }], date: D };
    t = pauseTimer(t, 10 * 60_000);
    t = resumeTimer(t, 25 * 60_000); // 15 min break
    expect(timerElapsedSec(t, 30 * 60_000)).toBe(15 * 60);
  });
});

describe('planner', () => {
  it('puts tasks in priority order and fits the default plan into 12 hours', () => {
    const d = fresh();
    const plan = planDay(d, D);
    expect(plan.capacityMin).toBe(720);
    expect(plan.overloadMin).toBe(0);
    expect(plan.overflow).toHaveLength(0);
    const prios = plan.tasks.map((t) => t.priority);
    expect(prios).toEqual([...prios].sort((a, b) => a - b));
    expect(plan.tasks.filter((t) => t.key === 'mock')).toHaveLength(1);
    // no study block overlaps work
    const work = plan.blocks.filter((b) => b.kind === 'work');
    for (const b of plan.blocks.filter((x) => x.kind === 'study')) for (const w of work) expect(b.end <= w.start || b.start >= w.end).toBe(true);
  });
  it('shows overload instead of pretending everything fits', () => {
    const d = fresh();
    const tasks = buildTasks(d, D).map((t) => ({ ...t, minutes: t.minutes * 2 }));
    const { overflow } = allocate(tasks, studySlots(d.settings.schedule));
    expect(overflow.length).toBeGreaterThan(0);
  });
});

describe('missed tasks', () => {
  it('moves unfinished tasks to pending without deleting them; mocks are not rescheduled', () => {
    const d = fresh();
    const y = addDays(D, -1);
    d.questionLogs = [{ id: '1', date: y, bucket: 'quant', level: 'beginner', attempted: 60, correct: 50, incorrect: 10, timeSec: 0, source: 'practice', createdAt: 0 }];
    const missed = missedTasksFor(d, y);
    const q = missed.find((m) => m.taskKey === 'questions-quant')!;
    expect(q.title).toMatch(/40 questions left/);
    expect(missed.find((m) => m.taskKey === 'mock')!.reschedulable).toBe(false);
    const r = rollover(d, D);
    expect(r.closed).toContain(y);
    expect(r.pending.length).toBeGreaterThan(0);
  });
});
