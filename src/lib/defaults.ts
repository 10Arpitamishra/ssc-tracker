import { addDays, todayStr } from './dates';
import type { AppData, Settings } from './types';

/**
 * The student's permanent routine and targets. These are the defaults saved into settings on
 * first run; they can be edited in Settings without changing past daily records.
 */
export function defaultSettings(today = todayStr()): Settings {
  return {
    schedule: {
      morning: { start: '03:00', end: '12:00' },
      rest: { start: '12:00', end: '16:00' },
      evening: { start: '16:00', end: '23:00' },
      sleep: { start: '23:00', end: '03:00' },
      workBlocks: [
        { id: 'work-am', window: 'morning', start: '10:00', durationMin: 120, label: 'Job / class / work' },
        { id: 'work-pm', window: 'evening', start: '21:00', durationMin: 120, label: 'Job / class / work' },
      ],
    },
    targets: {
      studyHours: 12,
      quant: { topics: 1, questions: 100 },
      reasoning: { topics: 1, questions: 50 },
      english: { vocab: 25, idioms: 25, phrasal: 25, pyq: 100 },
      gs: { topics: 1, questions: 100 },
      staticgk: { topics: 1, questions: 50 },
      mocksPerDay: 1,
    },
    durations: {
      topic: { quant: 75, reasoning: 45, gs: 50, staticgk: 30 },
      questions: { quant: 120, reasoning: 50, gs: 60, staticgk: 30 },
      vocab: 20,
      idioms: 20,
      phrasal: 20,
      englishPyq: 60,
      mock: 60,
      mockAnalysis: 40,
      revisionEach: 10,
    },
    mockScheme: { questions: 100, marks: 200, minutes: 60, perSection: 25, correctMarks: 2, negative: 0.5 },
    lifestyle: { wake: '03:00', bed: '23:00', sleepWarnHours: 6, waterGlasses: 8, exerciseMin: 20 },
    revisionIntervals: [0, 1, 3, 7, 15, 30],
    includeMockInPractice: false,
    allowExtraMock: false,
    prepStartDate: today,
    syllabusDeadline: addDays(today, 180),
  };
}

export function emptyData(today = todayStr()): AppData {
  return {
    settings: defaultSettings(today),
    settingsHistory: [],
    days: {},
    sessions: [],
    questionLogs: [],
    englishPyq: [],
    vocab: [],
    mocks: [],
    revisions: [],
    topicProgress: {},
    notes: [],
    pending: [],
    activeTimer: null,
    meta: { createdAt: Date.now() },
  };
}

export const BUCKET_LABEL: Record<string, string> = {
  quant: 'Mathematics',
  reasoning: 'Reasoning',
  english: 'English',
  gs: 'General Studies',
  staticgk: 'Static GK',
};
export const MOCK_SECTION_LABEL: Record<string, string> = {
  reasoning: 'Reasoning',
  ga: 'General Awareness',
  quant: 'Quantitative Aptitude',
  english: 'English',
};
export const ACTIVITY_LABEL: Record<string, string> = {
  concept: 'Concept learning',
  notes: 'Notes',
  practice: 'Practice',
  pyq: 'PYQ',
  vocabulary: 'Vocabulary',
  staticgk: 'Static GK',
  revision: 'Revision',
  'mock-analysis': 'Mock analysis',
  mock: 'Mock test',
};
export const STAGE_LABEL: Record<string, string> = {
  concept: 'Concept',
  notes: 'Notes',
  beginner: 'Beginner Qs',
  intermediate: 'Intermediate Qs',
  advanced: 'Advanced Qs',
  pyq: 'PYQs',
  revision: 'Revision',
};
