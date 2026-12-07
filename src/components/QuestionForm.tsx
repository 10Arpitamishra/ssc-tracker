import { useState } from 'react';
import { BUCKET_LABEL } from '../lib/defaults';
import { todayStr } from '../lib/dates';
import { bucketOfTopic } from '../lib/syllabusIndex';
import type { BucketId, QLevel } from '../lib/types';
import { logQuestions, validateQuestions } from '../store/actions';
import { BucketSelect, TopicPicker } from './TopicPicker';
import { Alert, Field, NumInput, pctText } from './ui';
import { useUI } from './UIContext';

export function QuestionForm({ bucket: fixedBucket, topicId: initialTopic, attempted: initialAttempted = 0, date, onSaved, compact }: {
  bucket?: BucketId; topicId?: string; attempted?: number; date?: string; onSaved?: () => void; compact?: boolean;
}) {
  const ui = useUI();
  const [bucket, setBucket] = useState<BucketId | undefined>(fixedBucket ?? 'quant');
  const [topicId, setTopicId] = useState<string | undefined>(initialTopic);
  const [level, setLevel] = useState<QLevel>(fixedBucket === 'english' ? 'pyq' : 'beginner');
  const [f, setF] = useState({ attempted: initialAttempted, correct: 0, incorrect: 0, timeMin: 0, difficult: '', mistakes: '', weakTypes: '' });
  const [err, setErr] = useState<string | null>(null);
  const acc = f.correct + f.incorrect ? f.correct / (f.correct + f.incorrect) : null;

  const submit = () => {
    if (!bucket) { setErr('Choose a subject.'); return; }
    const e = validateQuestions(f);
    if (e) { setErr(e); return; }
    logQuestions({
      date: date ?? todayStr(), bucket, topicId, level, attempted: f.attempted, correct: f.correct, incorrect: f.incorrect,
      timeSec: Math.round(f.timeMin * 60), difficult: f.difficult || undefined, mistakes: f.mistakes || undefined, weakTypes: f.weakTypes || undefined,
    });
    ui.toast(`Logged ${f.attempted} ${BUCKET_LABEL[bucket]} questions`);
    setF({ attempted: 0, correct: 0, incorrect: 0, timeMin: 0, difficult: '', mistakes: '', weakTypes: '' });
    setErr(null);
    onSaved?.();
  };

  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); submit(); }} data-testid="question-form">
      <div className="form-grid">
        {!fixedBucket && <BucketSelect value={bucket} onChange={(b) => { setBucket(b); setTopicId(undefined); if (b === 'english') setLevel('pyq'); }} />}
        <TopicPicker bucket={bucket} topicId={topicId} onChange={(id) => { setTopicId(id); if (id && !fixedBucket) setBucket(bucketOfTopic(id)); }} />
        <Field label="Question type" hint={bucket === 'english' && level !== 'pyq' ? 'Only PYQs count toward the English PYQ target.' : undefined}>
          <select className="select" value={level} onChange={(e) => setLevel(e.target.value as QLevel)}>
            <option value="beginner">Basic / beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="pyq">Previous-year (PYQ)</option>
          </select>
        </Field>
      </div>
      <div className="form-grid">
        <Field label="Attempted"><NumInput value={f.attempted} onChange={(n) => setF({ ...f, attempted: n })} aria-label="Questions attempted" name="attempted" /></Field>
        <Field label="Correct"><NumInput value={f.correct} onChange={(n) => setF({ ...f, correct: n })} aria-label="Correct answers" name="correct" /></Field>
        <Field label="Incorrect"><NumInput value={f.incorrect} onChange={(n) => setF({ ...f, incorrect: n })} aria-label="Incorrect answers" name="incorrect" /></Field>
        <Field label="Time taken (min)"><NumInput value={f.timeMin} onChange={(n) => setF({ ...f, timeMin: n })} /></Field>
        <Field label="Accuracy"><div className="input num">{pctText(acc)}</div></Field>
      </div>
      {!compact && (
        <div className="form-grid">
          <Field label="Difficult questions"><input className="input" value={f.difficult} onChange={(e) => setF({ ...f, difficult: e.target.value })} placeholder="e.g. Q14, Q22 — remainder of powers" /></Field>
          <Field label="Mistakes"><input className="input" value={f.mistakes} onChange={(e) => setF({ ...f, mistakes: e.target.value })} placeholder="What went wrong?" /></Field>
          <Field label="Weak question types"><input className="input" value={f.weakTypes} onChange={(e) => setF({ ...f, weakTypes: e.target.value })} placeholder="e.g. mirror images" /></Field>
        </div>
      )}
      {err && <Alert tone="bad">{err}</Alert>}
      <div className="row end"><button className="btn primary" type="submit" data-testid="log-questions">Log questions</button></div>
    </form>
  );
}
