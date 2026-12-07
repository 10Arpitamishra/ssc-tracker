import { useEffect, useState } from 'react';
import { ACTIVITY_LABEL } from '../lib/defaults';
import { fmtClock } from '../lib/dates';
import { bucketOfTopic, topicPath } from '../lib/syllabusIndex';
import { isPaused, timerElapsedSec } from '../lib/timer';
import type { Activity, BucketId, Category, Difficulty } from '../lib/types';
import { categoryLabel, discardActive, pauseActive, resumeActive, saveActiveSession, startTimer, updateActive, validateQuestions } from '../store/actions';
import { useData } from '../store/store';
import { Icon } from './icons';
import { BucketSelect, TopicPicker } from './TopicPicker';
import { Alert, Field, Modal, NumInput, Seg, pctText } from './ui';
import { useNow, useUI } from './UIContext';

const ACTIVITIES: Activity[] = ['concept', 'notes', 'practice', 'pyq', 'vocabulary', 'staticgk', 'revision', 'mock-analysis', 'mock'];

export function TimerModal() {
  const ui = useUI();
  const data = useData();
  const t = data.activeTimer;
  const now = useNow(1000, ui.timerOpen && !!t);
  const [category, setCategory] = useState<Category>('study');
  const [bucket, setBucket] = useState<BucketId | undefined>('quant');
  const [topicId, setTopicId] = useState<string | undefined>();
  const [activity, setActivity] = useState<Activity>('concept');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [stopping, setStopping] = useState(false);
  const [form, setForm] = useState({ questions: 0, correct: 0, incorrect: 0, notes: '' });
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!ui.timerOpen) { setStopping(false); setErr(null); return; }
    const p = ui.timerPreset;
    if (p && !t) {
      setCategory(p.category ?? 'study');
      if (p.bucket) setBucket(p.bucket);
      setTopicId(p.topicId);
      if (p.activity) setActivity(p.activity);
    }
  }, [ui.timerOpen, ui.timerPreset, t]);

  if (!ui.timerOpen) return null;
  const close = () => ui.closeTimer();

  if (!t) {
    return (
      <Modal open onClose={close} title="Start a session" footer={<>
        <button className="btn ghost" onClick={close}>Cancel</button>
        <button className="btn primary" data-testid="timer-start" onClick={() => {
          startTimer(category === 'study' ? { category, bucket, topicId, activity, difficulty } : { category });
          ui.toast(`${categoryLabel(category)} timer started`);
        }}><Icon name="play" size={14} /> Start</button>
      </>}>
        <Field label="What are you doing?">
          <Seg value={category} onChange={setCategory} label="Session type" options={[
            { value: 'study', label: 'SSC preparation' }, { value: 'work', label: 'Job / class / work' }, { value: 'rest', label: 'Rest' },
          ]} />
        </Field>
        {category === 'study' ? (
          <div className="form-grid">
            <BucketSelect value={bucket} onChange={(b) => { setBucket(b); setTopicId(undefined); }} />
            <TopicPicker bucket={bucket} topicId={topicId} onChange={setTopicId} />
            <Field label="Activity">
              <select className="select" value={activity} onChange={(e) => setActivity(e.target.value as Activity)}>
                {ACTIVITIES.map((a) => <option key={a} value={a}>{ACTIVITY_LABEL[a]}</option>)}
              </select>
            </Field>
            <Field label="Difficulty">
              <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
                <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </select>
            </Field>
          </div>
        ) : (
          <Alert tone="info">{category === 'work' ? 'Work time is tracked separately and does not count toward the 12-hour study target.' : 'Rest time is tracked separately and does not count as study.'}</Alert>
        )}
      </Modal>
    );
  }

  const elapsed = timerElapsedSec(t, now);
  const paused = isPaused(t);
  const acc = form.correct + form.incorrect ? form.correct / (form.correct + form.incorrect) : null;

  if (stopping) {
    return (
      <Modal open onClose={close} title="Save session" footer={<>
        <button className="btn danger" onClick={() => { if (confirm('Discard this session? The time will not be saved.')) { discardActive(); close(); } }}>Discard</button>
        <button className="btn ghost" onClick={() => { setStopping(false); resumeActive(); }}>Resume timer</button>
        <button className="btn primary" data-testid="timer-save" onClick={() => {
          if (form.questions > 0) {
            const e = validateQuestions({ attempted: form.questions, correct: form.correct, incorrect: form.incorrect });
            if (e) { setErr(e); return; }
          }
          const s = saveActiveSession(form);
          setForm({ questions: 0, correct: 0, incorrect: 0, notes: '' });
          setStopping(false);
          close();
          if (s) ui.toast(`Saved ${fmtClock(s.durationSec)} of ${categoryLabel(s.category).toLowerCase()}`);
        }}>Save session</button>
      </>}>
        <div className="clock">{fmtClock(elapsed)}</div>
        <p className="muted small" style={{ textAlign: 'center' }}>Actual focused time. Paused time is not counted.</p>
        {t.category === 'study' && (
          <div className="form-grid">
            <Field label="Questions solved"><NumInput value={form.questions} onChange={(n) => setForm({ ...form, questions: n })} /></Field>
            <Field label="Correct"><NumInput value={form.correct} onChange={(n) => setForm({ ...form, correct: n })} /></Field>
            <Field label="Incorrect"><NumInput value={form.incorrect} onChange={(n) => setForm({ ...form, incorrect: n })} /></Field>
            <Field label="Accuracy"><div className="input num" aria-live="polite">{pctText(acc)}</div></Field>
          </div>
        )}
        <Field label="Notes"><textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="What did you cover? Any doubts?" /></Field>
        {err && <Alert tone="bad">{err}</Alert>}
      </Modal>
    );
  }

  return (
    <Modal open onClose={close} title={categoryLabel(t.category)} footer={<>
      {paused
        ? <button className="btn green" onClick={resumeActive} data-testid="timer-resume"><Icon name="play" size={14} /> Resume</button>
        : <button className="btn" onClick={pauseActive} data-testid="timer-pause"><Icon name="pause" size={14} /> Pause</button>}
      <button className="btn dark" data-testid="timer-stop" onClick={() => { pauseActive(); setStopping(true); }}><Icon name="stop" size={14} /> Stop</button>
    </>}>
      <div className="clock" data-testid="timer-clock">{fmtClock(elapsed)}</div>
      <p className="muted small" style={{ textAlign: 'center' }}>{paused ? 'Paused — break time is not counted' : 'Running'}{t.category === 'study' && t.activity ? ` · ${ACTIVITY_LABEL[t.activity]}` : ''}</p>
      {t.category === 'study' && (
        <div className="form-grid">
          <BucketSelect value={t.bucket} onChange={(b) => updateActive({ bucket: b, topicId: undefined })} />
          <TopicPicker bucket={t.bucket} topicId={t.topicId} onChange={(id) => updateActive({ topicId: id, bucket: id ? bucketOfTopic(id) : t.bucket })} />
        </div>
      )}
      {t.topicId && <p className="small muted">{topicPath(t.topicId)}</p>}
      <p className="tiny faint">The timer keeps running if you close this window or refresh the page.</p>
    </Modal>
  );
}

export function TimerDock() {
  const ui = useUI();
  const data = useData();
  const t = data.activeTimer;
  const now = useNow(1000, !!t);
  if (!t) {
    return <button className="btn dark fab" onClick={() => ui.openTimer()} aria-label="Start study timer"><Icon name="timer" /> Start timer</button>;
  }
  const paused = isPaused(t);
  return (
    <div className={`timer-dock ${paused ? 'paused' : ''}`} data-testid="timer-dock">
      <button className="btn sm ghost" style={{ color: 'inherit', background: 'transparent' }} onClick={() => ui.openTimer()}>
        <span className="num strong">{fmtClock(timerElapsedSec(t, now))}</span>
        <span className="small truncate" style={{ maxWidth: 140, opacity: 0.8 }}>{paused ? 'Paused' : categoryLabel(t.category)}</span>
      </button>
      {paused
        ? <button className="btn sm icon" onClick={resumeActive} aria-label="Resume"><Icon name="play" size={14} /></button>
        : <button className="btn sm icon" onClick={pauseActive} aria-label="Pause"><Icon name="pause" size={14} /></button>}
      <button className="btn sm icon" onClick={() => ui.openTimer()} aria-label="Open timer to stop and save"><Icon name="stop" size={14} /></button>
    </div>
  );
}
