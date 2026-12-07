import { Link } from 'react-router-dom';
import { TargetCards } from '../components/TargetCards';
import { Bar, Card, Stat, pctText } from '../components/ui';
import { useNow, useUI } from '../components/UIContext';
import { fmtDuration } from '../lib/dates';
import { mockScore, mockTotals } from '../lib/mock';
import { topicPath } from '../lib/syllabusIndex';
import { accuracy, computeDay, pct } from '../lib/targets';
import { useData } from '../store/store';

export default function Targets() {
  const data = useData();
  const ui = useUI();
  const now = useNow(15000);
  const p = computeDay(data, ui.today, { now, includeLive: true });
  const rows = [
    { label: 'Mathematics', b: p.quant.questions, c: p.quant.correct, i: p.quant.incorrect, m: p.quant.fromMock },
    { label: 'Reasoning', b: p.reasoning.questions, c: p.reasoning.correct, i: p.reasoning.incorrect, m: p.reasoning.fromMock },
    { label: 'English PYQs', b: p.english.pyq, c: p.english.correct, i: p.english.incorrect, m: p.english.fromMock },
    { label: 'General Studies', b: p.gs.questions, c: p.gs.correct, i: p.gs.incorrect, m: p.gs.fromMock },
    { label: 'Static GK', b: p.staticgk.questions, c: p.staticgk.correct, i: p.staticgk.incorrect, m: p.staticgk.fromMock },
  ];
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Today’s Targets</h1><p className="muted">Values update automatically as you log sessions, questions, topics and words.</p></div>
        <button className="btn primary" onClick={() => ui.openTimer()}>Start timer</button>
      </div>
      <TargetCards p={p} />

      <div className="grid g2">
        <Card title="Daily question practice" sub={data.settings.includeMockInPractice ? 'Includes questions from today’s mock (Settings)' : 'Mock questions are tracked separately'}>
          <div className="grid g-stats" style={{ marginBottom: 14 }}>
            <Stat testId="q-attempted" label="Attempted" value={p.questions.attempted} />
            <Stat label="Correct" value={p.questions.correct} tone="good" />
            <Stat label="Incorrect" value={p.questions.incorrect} tone={p.questions.incorrect ? 'bad' : undefined} />
            <Stat label="Accuracy" value={pctText(p.questions.accuracy)} />
            <Stat testId="q-remaining" label="Remaining" value={p.questions.remaining} />
            <Stat testId="q-total-target" label="Total target" value={p.questions.target} />
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Subject</th><th className="r">Done</th><th className="r">Target</th><th className="r">Accuracy</th><th style={{ width: '30%' }}>Progress</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}{r.m ? <span className="tiny muted"> (incl. {r.m} mock)</span> : null}</td>
                    <td className="r num">{r.b.done}</td>
                    <td className="r num">{r.b.target}</td>
                    <td className="r num">{pctText(accuracy(r.c, r.i))}</td>
                    <td><Bar value={pct(r.b)} thin /></td>
                  </tr>
                ))}
                <tr><td className="strong">Total</td><td className="r num strong">{p.questions.attempted}</td><td className="r num strong">{p.questions.target}</td><td className="r num">{pctText(p.questions.accuracy)}</td><td><Bar value={p.questions.attempted / p.questions.target} thin /></td></tr>
              </tbody>
            </table>
          </div>
          <div className="row end" style={{ marginTop: 10 }}><Link to="/questions" className="btn sm">Question tracker</Link></div>
        </Card>
        <div className="stack loose">
          <Card title="Study time" sub="Only focused SSC preparation counts toward the target">
            <div className="stack">
              <div className="row between"><span>SSC preparation</span><strong className="num">{fmtDuration(p.studySec)} / {p.targets.studyHours}h</strong></div>
              <Bar value={p.studySec / p.studyTargetSec} />
              <div className="row between small"><span className="muted">Job / class / work (separate)</span><span className="num">{fmtDuration(p.workSec)}</span></div>
              <div className="row between small"><span className="muted">Rest (separate)</span><span className="num">{fmtDuration(p.restSec)}</span></div>
            </div>
          </Card>
          <Card title="Full-length mock" sub="Exactly one per day · 100 Q · 200 marks · 60 min" actions={<Link to="/mocks" className="btn sm">{p.mock ? 'View' : 'Log mock'}</Link>}>
            {p.mock ? (() => { const t = mockTotals(p.mock); return (
              <div className="row wrap"><span className="badge green">Completed</span><span className="num strong">{mockScore(p.mock)} / {p.mock.scheme.marks}</span><span className="small muted">{t.correct} correct · {t.incorrect} wrong · {t.unattempted} skipped</span></div>
            ); })() : <p className="muted small">Today’s mock hasn’t been logged yet.</p>}
          </Card>
          <Card title="Topics completed today">
            {p.topicsCompleted.length ? <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{p.topicsCompleted.map((id) => <li key={id}>{topicPath(id)}</li>)}</ul> : <p className="muted small">None yet. Opening a topic doesn’t count — mark it complete when all its stages are done.</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
