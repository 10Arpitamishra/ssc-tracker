import { CHAPTER_BY_ID, TOPIC_BY_ID } from './syllabusIndex';
import { MOCK_SECTIONS, type MockQuestion, type MockScheme, type MockSectionId, type MockSectionResult, type MockTest } from './types';

export function emptySections(perSection: number): Record<MockSectionId, MockSectionResult> {
  const r = {} as Record<MockSectionId, MockSectionResult>;
  for (const s of MOCK_SECTIONS) r[s] = { correct: 0, incorrect: 0, unattempted: perSection };
  return r;
}
/** Question n (1-based) → section, following the Tier I order: Reasoning, GA, Quant, English. */
export function sectionForQuestion(n: number, perSection: number): MockSectionId {
  return MOCK_SECTIONS[Math.min(MOCK_SECTIONS.length - 1, Math.floor((n - 1) / perSection))];
}
export function blankQuestions(scheme: MockScheme): MockQuestion[] {
  return Array.from({ length: scheme.questions }, (_, i) => ({
    n: i + 1,
    section: sectionForQuestion(i + 1, scheme.perSection),
    status: 'unattempted' as const,
  }));
}
export function sectionsFromQuestions(qs: MockQuestion[]): Record<MockSectionId, MockSectionResult> {
  const r = {} as Record<MockSectionId, MockSectionResult>;
  for (const s of MOCK_SECTIONS) r[s] = { correct: 0, incorrect: 0, unattempted: 0 };
  for (const q of qs) r[q.section][q.status] += 1;
  return r;
}
export function sectionScore(r: MockSectionResult, scheme: MockScheme): number {
  return r.correct * scheme.correctMarks - r.incorrect * scheme.negative;
}
export function mockTotals(m: Pick<MockTest, 'sections'>) {
  let correct = 0, incorrect = 0, unattempted = 0;
  for (const s of MOCK_SECTIONS) {
    correct += m.sections[s].correct;
    incorrect += m.sections[s].incorrect;
    unattempted += m.sections[s].unattempted;
  }
  return { correct, incorrect, unattempted, attempted: correct + incorrect };
}
/** Score = correct × marks − incorrect × negative. Unattempted questions score zero. */
export function mockScore(m: Pick<MockTest, 'sections' | 'scheme'>): number {
  const t = mockTotals(m);
  return round2(t.correct * m.scheme.correctMarks - t.incorrect * m.scheme.negative);
}
export function mockAccuracy(m: Pick<MockTest, 'sections'>): number | null {
  const t = mockTotals(m);
  return t.attempted ? t.correct / t.attempted : null;
}
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
/** Returns an error message if any section's numbers don't add up, else null. */
export function validateSections(sections: Record<MockSectionId, MockSectionResult>, scheme: MockScheme): string | null {
  for (const s of MOCK_SECTIONS) {
    const r = sections[s];
    if ([r.correct, r.incorrect, r.unattempted].some((x) => x < 0 || !Number.isFinite(x))) return 'Counts cannot be negative.';
    if (r.correct + r.incorrect + r.unattempted !== scheme.perSection)
      return `Each section must add up to ${scheme.perSection} questions.`;
  }
  return null;
}

export interface MockTrendPoint { id: string; number: number; date: string; score: number; accuracy: number | null }
export function mockTrend(mocks: MockTest[]): MockTrendPoint[] {
  return sortMocks(mocks).map((m) => ({ id: m.id, number: m.number, date: m.date, score: mockScore(m), accuracy: mockAccuracy(m) }));
}
export function sortMocks(mocks: MockTest[]): MockTest[] {
  return mocks.slice().sort((a, b) => (a.date === b.date ? a.number - b.number : a.date < b.date ? -1 : 1));
}
export function compareWithPrevious(mocks: MockTest[], id: string) {
  const s = sortMocks(mocks);
  const i = s.findIndex((m) => m.id === id);
  if (i <= 0) return null;
  const cur = s[i], prev = s[i - 1];
  const sections = {} as Record<MockSectionId, number>;
  for (const sec of MOCK_SECTIONS) sections[sec] = round2(sectionScore(cur.sections[sec], cur.scheme) - sectionScore(prev.sections[sec], prev.scheme));
  const ca = mockAccuracy(cur), pa = mockAccuracy(prev);
  return {
    previous: prev,
    scoreDelta: round2(mockScore(cur) - mockScore(prev)),
    accuracyDelta: ca !== null && pa !== null ? ca - pa : null,
    sections,
  };
}
export function sectionAverages(mocks: MockTest[]) {
  const out = {} as Record<MockSectionId, { avgScore: number; accuracy: number | null; max: number }>;
  for (const sec of MOCK_SECTIONS) {
    let score = 0, c = 0, inc = 0, max = 0;
    for (const m of mocks) {
      score += sectionScore(m.sections[sec], m.scheme);
      c += m.sections[sec].correct;
      inc += m.sections[sec].incorrect;
      max = m.scheme.perSection * m.scheme.correctMarks;
    }
    out[sec] = { avgScore: mocks.length ? round2(score / mocks.length) : 0, accuracy: c + inc ? c / (c + inc) : null, max };
  }
  return out;
}

/** Topics tagged in mock mistakes / wrong question-wise answers, counted across mocks. */
export function mockMistakeTopics(mocks: MockTest[]) {
  const map = new Map<string, { topicId: string; count: number; mocks: Set<string>; types: Record<string, number> }>();
  const add = (topicId: string | undefined, mockId: string, type?: string) => {
    if (!topicId) return;
    const e = map.get(topicId) ?? { topicId, count: 0, mocks: new Set<string>(), types: {} };
    e.count++;
    e.mocks.add(mockId);
    if (type) e.types[type] = (e.types[type] ?? 0) + 1;
    map.set(topicId, e);
  };
  for (const m of mocks) {
    for (const mi of m.mistakes) add(mi.topicId, m.id, mi.type);
    for (const q of m.questions ?? []) if (q.status === 'incorrect') add(q.topicId, m.id, q.mistakeType);
  }
  return [...map.values()]
    .map((e) => ({ ...e, mockCount: e.mocks.size, name: TOPIC_BY_ID.get(e.topicId)?.name ?? e.topicId, chapter: CHAPTER_BY_ID.get(TOPIC_BY_ID.get(e.topicId)?.chapterId ?? '')?.name ?? '' }))
    .sort((a, b) => b.count - a.count);
}
/** Mistakes that repeat across at least two different mocks. */
export function repeatedMistakes(mocks: MockTest[]) {
  return mockMistakeTopics(mocks).filter((e) => e.mockCount >= 2);
}
export function mistakeTypeCounts(mocks: MockTest[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of mocks) {
    for (const mi of m.mistakes) out[mi.type] = (out[mi.type] ?? 0) + 1;
    for (const q of m.questions ?? []) if (q.status === 'incorrect' && q.mistakeType) out[q.mistakeType] = (out[q.mistakeType] ?? 0) + 1;
  }
  return out;
}
