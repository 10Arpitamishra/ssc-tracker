// ───────── Syllabus ─────────
export type SyllabusSubjectId = 'quant' | 'reasoning' | 'english' | 'ga';

export interface SyllabusTopic {
  id: string;
  name: string;
  official: boolean;
  micro: string[];
  chapterId: string;
  subjectId: SyllabusSubjectId;
}
export interface SyllabusChapter {
  id: string;
  name: string;
  area?: string;
  official: boolean;
  subjectId: SyllabusSubjectId;
  topics: SyllabusTopic[];
}
export interface SyllabusSubject {
  id: SyllabusSubjectId;
  name: string;
  chapters: SyllabusChapter[];
}

/** Daily-target buckets. General Awareness is split into General Studies and Static GK. */
export type BucketId = 'quant' | 'reasoning' | 'english' | 'gs' | 'staticgk';

export const STAGES = ['concept', 'notes', 'beginner', 'intermediate', 'advanced', 'pyq', 'revision'] as const;
export type Stage = (typeof STAGES)[number];
/** The six learning stages that make a topic "completed" (revision continues afterwards). */
export const LEARNING_STAGES: Stage[] = ['concept', 'notes', 'beginner', 'intermediate', 'advanced', 'pyq'];

export interface TopicProgress {
  /** stage → date (YYYY-MM-DD) on which it was ticked */
  stages: Partial<Record<Stage, string>>;
  completedOn?: string;
  difficult?: boolean;
}

// ───────── Sessions & questions ─────────
export type Category = 'study' | 'work' | 'rest';
export type Activity =
  | 'concept' | 'notes' | 'practice' | 'pyq' | 'vocabulary' | 'staticgk' | 'revision' | 'mock-analysis' | 'mock';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Session {
  id: string;
  date: string;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  category: Category;
  bucket?: BucketId;
  topicId?: string;
  activity?: Activity;
  difficulty?: Difficulty;
  questions: number;
  correct: number;
  incorrect: number;
  notes?: string;
  manual?: boolean;
}

export type QLevel = 'beginner' | 'intermediate' | 'advanced' | 'pyq';
export interface QuestionLog {
  id: string;
  date: string;
  bucket: BucketId;
  topicId?: string;
  level: QLevel;
  attempted: number;
  correct: number;
  incorrect: number;
  timeSec: number;
  /** difficult questions / mistakes / weak question types, free text */
  difficult?: string;
  mistakes?: string;
  weakTypes?: string;
  sessionId?: string;
  source: 'practice' | 'session' | 'english-pyq';
  createdAt: number;
}

export interface EnglishPyqItem {
  id: string;
  date: string;
  chapter: string;
  question: string;
  correctAnswer: string;
  studentAnswer: string;
  isCorrect: boolean;
  timeSec: number;
  logId: string;
}

// ───────── Vocabulary ─────────
export type VocabKind = 'vocab' | 'idiom' | 'phrasal';
export type WordStatus = 'new' | 'learned' | 'difficult' | 'revision';
export interface VocabItem {
  id: string;
  kind: VocabKind;
  term: string;
  meaning: string;
  synonyms?: string;
  antonyms?: string;
  example?: string;
  difficulty?: Difficulty;
  status: WordStatus;
  addedOn: string;
  /** first date it was marked learned / difficult / needs revision — counts toward that day's target */
  studiedOn?: string;
  updatedAt: number;
}

// ───────── Mocks ─────────
export type MockSectionId = 'reasoning' | 'ga' | 'quant' | 'english';
export const MOCK_SECTIONS: MockSectionId[] = ['reasoning', 'ga', 'quant', 'english'];
export interface MockSectionResult { correct: number; incorrect: number; unattempted: number }
export type QStatus = 'correct' | 'incorrect' | 'unattempted';
export type MistakeType = 'concept' | 'calculation' | 'silly' | 'time' | 'guess' | 'not-studied';
export interface MockQuestion { n: number; section: MockSectionId; status: QStatus; topicId?: string; mistakeType?: MistakeType }
export interface MockMistake { id: string; section: MockSectionId; topicId?: string; type: MistakeType; note: string }
export interface MockScheme {
  questions: number;
  marks: number;
  minutes: number;
  perSection: number;
  correctMarks: number;
  negative: number;
}
export interface MockTest {
  id: string;
  number: number;
  date: string;
  name: string;
  mode: 'manual' | 'questionwise';
  sections: Record<MockSectionId, MockSectionResult>;
  timeMin: number;
  questions?: MockQuestion[];
  mistakes: MockMistake[];
  analysisNotes?: string;
  analysed?: boolean;
  scheme: MockScheme;
  createdAt: number;
}

// ───────── Revision ─────────
export type RevisionOutcome = 'revised' | 'needs-practice' | 'difficult' | 'remembered' | 'not-remembered';
export interface RevisionItem {
  id: string;
  topicId: string;
  dueDate: string;
  /** day offset from completion (0,1,3,7,15,30) or -1 for an extra review added for weak topics */
  offset: number;
  status: 'pending' | 'done';
  outcome?: RevisionOutcome;
  doneOn?: string;
}

// ───────── Notes ─────────
export interface Note { id: string; title: string; body: string; bucket?: BucketId; topicId?: string; createdAt: number; updatedAt: number }

// ───────── Settings ─────────
export interface TimeRange { start: string; end: string }
export interface WorkBlock { id: string; window: 'morning' | 'evening'; start: string; durationMin: number; label: string }
export interface Schedule {
  morning: TimeRange;
  rest: TimeRange;
  evening: TimeRange;
  sleep: TimeRange;
  workBlocks: WorkBlock[];
}
export interface Targets {
  studyHours: number;
  quant: { topics: number; questions: number };
  reasoning: { topics: number; questions: number };
  english: { vocab: number; idioms: number; phrasal: number; pyq: number };
  gs: { topics: number; questions: number };
  staticgk: { topics: number; questions: number };
  mocksPerDay: number;
}
/** Planner duration estimates in minutes */
export interface Durations {
  topic: Record<'quant' | 'reasoning' | 'gs' | 'staticgk', number>;
  questions: Record<'quant' | 'reasoning' | 'gs' | 'staticgk', number>;
  vocab: number;
  idioms: number;
  phrasal: number;
  englishPyq: number;
  mock: number;
  mockAnalysis: number;
  revisionEach: number;
}
export interface LifestyleTargets { wake: string; bed: string; sleepWarnHours: number; waterGlasses: number; exerciseMin: number }
export interface Settings {
  schedule: Schedule;
  targets: Targets;
  durations: Durations;
  mockScheme: MockScheme;
  lifestyle: LifestyleTargets;
  revisionIntervals: number[];
  includeMockInPractice: boolean;
  allowExtraMock: boolean;
  prepStartDate: string;
  syllabusDeadline: string;
  examDate?: string;
  studentName?: string;
}

// ───────── Daily records ─────────
export interface LifestyleEntry { wake?: string; bed?: string; restMin?: number; exerciseMin?: number; water?: number; note?: string }
export interface CarriedTask { pendingId: string; title: string; minutes: number; bucket?: BucketId; done?: boolean }
export interface DayRecord {
  date: string;
  targets: Targets;
  schedule: Schedule;
  durations: Durations;
  lifestyleTargets: LifestyleTargets;
  lifestyle: LifestyleEntry;
  carried: CarriedTask[];
  /** manual completion flags for planner tasks without a measurable count (e.g. mock analysis) */
  taskDone: Record<string, boolean>;
  closed?: boolean;
}

export interface PendingTask {
  id: string;
  fromDate: string;
  taskKey: string;
  title: string;
  bucket?: BucketId;
  minutes: number;
  status: 'pending' | 'scheduled' | 'dropped' | 'acknowledged';
  scheduledFor?: string;
  /** mocks can't be rescheduled (one per day) — they can only be acknowledged */
  reschedulable: boolean;
  createdAt: number;
}

export interface TimerSegment { start: number; end?: number }
export interface ActiveTimer {
  category: Category;
  bucket?: BucketId;
  topicId?: string;
  activity?: Activity;
  difficulty?: Difficulty;
  segments: TimerSegment[];
  date: string;
}

export interface Meta { lastRollover?: string; createdAt?: number }

export interface AppData {
  settings: Settings;
  settingsHistory: { changedAt: number; settings: Settings }[];
  days: Record<string, DayRecord>;
  sessions: Session[];
  questionLogs: QuestionLog[];
  englishPyq: EnglishPyqItem[];
  vocab: VocabItem[];
  mocks: MockTest[];
  revisions: RevisionItem[];
  topicProgress: Record<string, TopicProgress>;
  notes: Note[];
  pending: PendingTask[];
  activeTimer: ActiveTimer | null;
  meta: Meta;
}
export type CollectionKey = keyof AppData;
export const COLLECTION_KEYS: CollectionKey[] = [
  'settings', 'settingsHistory', 'days', 'sessions', 'questionLogs', 'englishPyq', 'vocab', 'mocks',
  'revisions', 'topicProgress', 'notes', 'pending', 'activeTimer', 'meta',
];
