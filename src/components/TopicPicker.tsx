import { useMemo } from 'react';
import { BUCKET_LABEL } from '../lib/defaults';
import { CHAPTER_BY_ID, TOPIC_BY_ID, chaptersForBucket } from '../lib/syllabusIndex';
import type { BucketId } from '../lib/types';
import { Field } from './ui';

export const BUCKETS: BucketId[] = ['quant', 'reasoning', 'english', 'gs', 'staticgk'];

export function BucketSelect({ value, onChange, allowNone, label = 'Subject' }: { value?: BucketId; onChange: (b: BucketId | undefined) => void; allowNone?: boolean; label?: string }) {
  return (
    <Field label={label}>
      <select className="select" value={value ?? ''} onChange={(e) => onChange((e.target.value || undefined) as BucketId | undefined)}>
        {allowNone && <option value="">— None —</option>}
        {BUCKETS.map((b) => <option key={b} value={b}>{BUCKET_LABEL[b]}</option>)}
      </select>
    </Field>
  );
}

/** Chapter + topic dropdowns for a bucket. */
export function TopicPicker({ bucket, topicId, onChange, optional = true }: { bucket?: BucketId; topicId?: string; onChange: (topicId: string | undefined) => void; optional?: boolean }) {
  const chapters = useMemo(() => (bucket ? chaptersForBucket(bucket) : []), [bucket]);
  const currentChapter = topicId ? TOPIC_BY_ID.get(topicId)?.chapterId : undefined;
  const chapterId = currentChapter && chapters.some((c) => c.id === currentChapter) ? currentChapter : undefined;
  const topics = chapterId ? CHAPTER_BY_ID.get(chapterId)!.topics : [];
  return (
    <>
      <Field label="Chapter">
        <select className="select" disabled={!bucket} value={chapterId ?? ''} onChange={(e) => {
          const c = CHAPTER_BY_ID.get(e.target.value);
          onChange(c ? c.topics[0].id : undefined);
        }}>
          <option value="">{optional ? '— Any chapter —' : 'Choose chapter'}</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.area && bucket === 'gs' ? `${c.area}: ` : ''}{c.name}</option>)}
        </select>
      </Field>
      <Field label="Topic">
        <select className="select" disabled={!chapterId} value={topicId ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
          {!chapterId && <option value="">—</option>}
          {topics.map((t) => <option key={t.id} value={t.id}>{t.name}{t.official ? '' : ' (additional)'}</option>)}
        </select>
      </Field>
    </>
  );
}
