import { useMemo, useState } from 'react';
import { QuestionForm } from '../components/QuestionForm';
import { BUCKETS } from '../components/TopicPicker';
import { Bar, Card, Empty, Field, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { questionTotals } from '../lib/analytics';
import { BUCKET_LABEL } from '../lib/defaults';
import { fmtDate, fmtDuration } from '../lib/dates';
import { topicPath } from '../lib/syllabusIndex';
import { accuracy, computeDay, pct } from '../lib/targets';
import type { BucketId } from '../lib/types';
import { deleteQuestionLog, saveSettings } from '../store/actions';
import { useData } from '../store/store';

const LEVEL: Record<string, string> = { beginner: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced', pyq: 'PYQ' };

export default function Questions() {
  const data = useData();
  const ui = useUI();
  const p = computeDay(data, ui.today);
  const totals = useMemo(() => questionTotals(data), [data]);
  const [bucket, setBucket] = useState<BucketId | ''>('');
  const [date, setDate] = useState('');
  const logs = data.questionLogs
    .filter((q) => (!bucket || q.bucket === bucket) && (!date || q.date === date))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 200);
  const subj = [
    { k: 'quant', label: 'Mathematics', c: p.quant.questions },
    { k: 'reasoning', label: 'Reasoning', c: p.reasoning.questions },
    { k: 'english', label: 'English PYQs', c: p.english.pyq },
    { k: 'gs', label: 'General Studies', c: p.gs.questions },
    { k: 'staticgk', label: 'Static GK', c: p.staticgk.questions },
  ];
  return (
    <div className="page">
      <div className="page-head"><div><h1>Question Tracker</h1><p className="muted">Daily practice target: {p.questions.target} questions. Mock questions are tracked separately unless you include them.</p></div></div>
      <div className="grid g-stats">
        <Stat label="Attempted today" value={p.questions.attempted} sub={`of ${p.questions.target}`} />
        <Stat label="Correct" value={p.questions.correct} tone="good" />
        <Stat label="Incorrect" value={p.questions.incorrect} />
        <Stat label="Accuracy" value={pctText(p.questions.accuracy)} />
        <Stat label="Remaining" value={p.questions.remaining} tone={p.questions.remaining ? 'warn' : 'good'} />
        <Stat label="All-time solved" value={totals.attempted} sub={`accuracy ${pctText(totals.accuracy)}`} />
      </div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Log practice questions">
          <QuestionForm />
        </Card>
        <Card title="Subject-wise today">
          <div className="stack">
            {subj.map((s) => (
              <div key={s.k} className="stack tight">
                <div className="row between small"><span>{s.label}</span><span className="num">{s.c.done}/{s.c.target}</span></div>
                <Bar value={pct(s.c)} thin />
              </div>
            ))}
            <label className="check small" style={{ marginTop: 6 }}>
              <input type="checkbox" checked={data.settings.includeMockInPractice} onChange={(e) => saveSettings({ ...data.settings, includeMockInPractice: e.target.checked }, false)} />
              Count today’s mock questions toward these practice targets
            </label>
          </div>
        </Card>
      </div>
      <Card title="History" actions={
        <div className="row wrap">
          <select className="select" style={{ width: 'auto' }} value={bucket} onChange={(e) => setBucket(e.target.value as BucketId | '')} aria-label="Filter by subject">
            <option value="">All subjects</option>{BUCKETS.map((b) => <option key={b} value={b}>{BUCKET_LABEL[b]}</option>)}
          </select>
          <Field label=""><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Filter by date" /></Field>
        </div>
      }>
        {logs.length === 0 ? <Empty title="No questions logged yet" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Subject / topic</th><th>Type</th><th className="r">Attempted</th><th className="r">Correct</th><th className="r">Wrong</th><th className="r">Accuracy</th><th className="r">Time</th><th /></tr></thead>
              <tbody>
                {logs.map((q) => (
                  <tr key={q.id}>
                    <td className="nowrap">{fmtDate(q.date)}</td>
                    <td><div>{BUCKET_LABEL[q.bucket]}</div><div className="tiny muted">{topicPath(q.topicId)}</div>{(q.difficult || q.mistakes || q.weakTypes) && <div className="tiny muted">{[q.difficult, q.mistakes, q.weakTypes].filter(Boolean).join(' · ')}</div>}</td>
                    <td>{LEVEL[q.level]}{q.source === 'session' && <div className="tiny muted">from timer</div>}</td>
                    <td className="r num">{q.attempted}</td><td className="r num">{q.correct}</td><td className="r num">{q.incorrect}</td>
                    <td className="r num">{pctText(accuracy(q.correct, q.incorrect))}</td>
                    <td className="r num">{q.timeSec ? fmtDuration(q.timeSec) : '—'}</td>
                    <td><button className="btn xs ghost" onClick={() => { if (confirm('Delete this entry?')) deleteQuestionLog(q.id); }} aria-label="Delete entry">✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
