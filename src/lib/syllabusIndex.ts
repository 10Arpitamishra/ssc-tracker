import { STATIC_GK_AREA, SYLLABUS } from '../data/syllabus';
import type { BucketId, SyllabusChapter, SyllabusSubject, SyllabusTopic } from './types';

export const TOPICS: SyllabusTopic[] = SYLLABUS.flatMap((s) => s.chapters.flatMap((c) => c.topics));
export const CHAPTERS: SyllabusChapter[] = SYLLABUS.flatMap((s) => s.chapters);
export const TOPIC_BY_ID = new Map(TOPICS.map((t) => [t.id, t]));
export const CHAPTER_BY_ID = new Map(CHAPTERS.map((c) => [c.id, c]));
export const SUBJECT_BY_ID = new Map<string, SyllabusSubject>(SYLLABUS.map((s) => [s.id, s]));

export function bucketOfChapter(c: SyllabusChapter): BucketId {
  if (c.subjectId === 'ga') return c.area === STATIC_GK_AREA ? 'staticgk' : 'gs';
  return c.subjectId;
}
export function bucketOfTopic(topicId: string): BucketId | undefined {
  const t = TOPIC_BY_ID.get(topicId);
  if (!t) return undefined;
  return bucketOfChapter(CHAPTER_BY_ID.get(t.chapterId)!);
}
/** Topics that belong to a daily-target bucket (used for topic pickers). */
export function topicsForBucket(b: BucketId): SyllabusTopic[] {
  return TOPICS.filter((t) => bucketOfTopic(t.id) === b);
}
export function chaptersForBucket(b: BucketId): SyllabusChapter[] {
  return CHAPTERS.filter((c) => bucketOfChapter(c) === b);
}
export function topicLabel(topicId?: string): string {
  if (!topicId) return '';
  const t = TOPIC_BY_ID.get(topicId);
  if (!t) return 'Unknown topic';
  return t.name;
}
export function topicPath(topicId?: string): string {
  if (!topicId) return '';
  const t = TOPIC_BY_ID.get(topicId);
  if (!t) return '';
  const c = CHAPTER_BY_ID.get(t.chapterId)!;
  return `${c.name} › ${t.name}`;
}
