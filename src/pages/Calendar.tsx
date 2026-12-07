import { useMemo, useState } from 'react';
import { Icon } from '../components/icons';
import { LifestyleCard } from '../components/LifestyleCard';
import { BucketSelect } from '../components/TopicPicker';
import { Badge, Card, Empty, Field, Modal, NumInput, Seg, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { ACTIVITY_LABEL, BUCKET_LABEL } from '../lib/defaults';
import { addDays, daysInRange, fmtDate, fmtDuration, monthGrid, monthKey, parseDate, timeToMin, toDateStr, weekStart } from '../lib/dates';
import { mockScore } from '../lib/mock';
import { OUTCOME_LABEL } from '../lib/revision';
import { topicPath } from '../lib/syllabusIndex';
import { computeDay, type DayProgress } from '../lib/targets';
import type { AppData, BucketId, Category } from '../lib/types';
import { addManualSession, categoryLabel, deleteSession } from '../store/actions';
import { useData } from '../store/store';

function summary(data: AppData, date: string) {
  const p = computeDay(data, date);
  return {
    p,
    pending: data.pending.filter((x) => x.fromDate === date && x.status === 'pending').length,
    revisions: data.revisions.filter((r) => r.doneOn === date).length,
  };
}

export default function CalendarPage() {
  const data = useData();
  const ui = useUI();
  const [cursor, setCursor] = useState(() => { const d = parseDate(ui.today); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [view, setView] = useState<'day' | 'week' | 'month'>('day');
  const [open, setOpen] = useState<string | null>(null);
  const grid = monthGrid(cursor.y, cursor.m);
  const sums = useMemo(() => {
    const out = new Map<string, ReturnType<typeof summary>>();
    for (const w of grid) for (const d of w) if (d && d <= ui.today) out.set(d, summary(data, d));
    return out;
  }, [data, grid, ui.today]);
  const move = (n: number) => setCursor((c) => { const d = new Date(c.y, c.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const label = new Date(cursor.y, cursor.m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Calendar</h1><p className="muted">Tap a date to open its full study record.</p></div>
        <Seg value={view} onChange={setView} label="History view" options={[{ value: 'day', label: 'Days' }, { value: 'week', label: 'Weeks' }, { value: 'month', label: 'Months' }]} />
      </div>
      {view === 'day' && (
        <Card title={label} actions={<>
          <button className="btn sm icon" onClick={() => move(-1)} aria-label="Previous month"><Icon name="left" /></button>
          <button className="btn sm" onClick={() => { const d = parseDate(ui.today); setCursor({ y: d.getFullYear(), m: d.getMonth() }); }}>This month</button>
          <button className="btn sm icon" onClick={() => move(1)} aria-label="Next month"><Icon name="chevron" /></button>
        </>}>
          <div className="cal" data-testid="calendar">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-dow">{d}</div>)}
            {grid.flat().map((d, i) => {
              if (!d) return <div key={i} className="cal-cell empty" />;
              const s = sums.get(d);
              const heat = s ? Math.min(4, Math.floor(s.p.completionPct * 5)) : 0;
              return (
                <button key={d} className={`cal-cell heat-${heat} ${d === ui.today ? 'today' : ''} ${d > ui.today ? 'future' : ''}`} onClick={() => setOpen(d)} aria-label={`Open ${fmtDate(d, { day: 'numeric', month: 'long' })}`}>
                  <span className="cal-day"><span>{parseDate(d).getDate()}</span>{s && s.pending > 0 && <span style={{ color: 'var(--amber)' }} title="Pending tasks">●</span>}</span>
                  {s && (s.p.studySec > 0 || s.p.questions.attempted > 0 || s.p.mock) ? (
                    <span className="cal-meta">
                      <div className="num">{fmtDuration(s.p.studySec)}</div>
                      <div className="num">{pctText(s.p.completionPct)}</div>
                      <div className="num hide-sm">{s.p.questions.attempted} Qs</div>
                      {s.p.mock && <div className="num hide-sm">Mock {mockScore(s.p.mock)}</div>}
                      {s.p.topicsCompleted.length > 0 && <div className="hide-sm">{s.p.topicsCompleted.length} topic{s.p.topicsCompleted.length > 1 ? 's' : ''}</div>}
                      {s.revisions > 0 && <div className="hide-sm">{s.revisions} rev</div>}
                      {s.pending > 0 && <div className="hide-sm" style={{ color: 'var(--amber)' }}>{s.pending} pending</div>}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="tiny faint" style={{ marginTop: 10 }}>Each date shows study hours, target completion, questions, mock score, topics completed, revisions and pending tasks. Darker = more of the day’s targets done.</p>
        </Card>
      )}
      {view !== 'day' && <PeriodTable data={data} today={ui.today} kind={view} onOpen={setOpen} />}
      {open && <DayDetail date={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function PeriodTable({ data, today, kind, onOpen }: { data: AppData; today: string; kind: 'week' | 'month'; onOpen: (d: string) => void }) {
  const rows = useMemo(() => {
    const first = data.meta.createdAt ? toDateStr(new Date(data.meta.createdAt)) : today;
    const start = addDays(today, kind === 'week' ? -7 * 11 : -365) < first ? first : addDays(today, kind === 'week' ? -7 * 11 : -365);
    const map = new Map<string, { key: string; days: number; study: number; q: number; correct: number; incorrect: number; topics: number; mocks: number[]; completion: number }>();
    for (const d of daysInRange(start, today)) {
      const k = kind === 'week' ? weekStart(d) : monthKey(d);
      const p: DayProgress = computeDay(data, d);
      const e = map.get(k) ?? { key: k, days: 0, study: 0, q: 0, correct: 0, incorrect: 0, topics: 0, mocks: [], completion: 0 };
      e.days++; e.study += p.studySec; e.q += p.questions.attempted; e.correct += p.questions.correct; e.incorrect += p.questions.incorrect;
      e.topics += p.topicsCompleted.length; if (p.mock) e.mocks.push(mockScore(p.mock)); e.completion += p.completionPct;
      map.set(k, e);
    }
    return [...map.values()].reverse();
  }, [data, today, kind]);
  if (!rows.length) return <Card><Empty title="No history yet" /></Card>;
  return (
    <Card title={kind === 'week' ? 'Weekly history' : 'Monthly history'}>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>{kind === 'week' ? 'Week of' : 'Month'}</th><th className="r">Study</th><th className="r">Avg/day</th><th className="r">Targets</th><th className="r">Questions</th><th className="r">Accuracy</th><th className="r">Topics</th><th className="r">Mocks (avg)</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{kind === 'week' ? <button className="btn xs ghost" onClick={() => onOpen(r.key)}>{fmtDate(r.key)}</button> : r.key}</td>
                <td className="r num">{fmtDuration(r.study)}</td>
                <td className="r num">{fmtDuration(r.study / r.days)}</td>
                <td className="r num">{pctText(r.completion / r.days)}</td>
                <td className="r num">{r.q}</td>
                <td className="r num">{pctText(r.correct + r.incorrect ? r.correct / (r.correct + r.incorrect) : null)}</td>
                <td className="r num">{r.topics}</td>
                <td className="r num">{r.mocks.length ? `${r.mocks.length} (${(r.mocks.reduce((a, b) => a + b, 0) / r.mocks.length).toFixed(1)})` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function DayDetail({ date, onClose }: { date: string; onClose: () => void }) {
  const data = useData();
  const ui = useUI();
  const p = computeDay(data, date);
  const sessions = data.sessions.filter((s) => s.date === date).sort((a, b) => a.startedAt - b.startedAt);
  const logs = data.questionLogs.filter((q) => q.date === date);
  const revs = data.revisions.filter((r) => r.doneOn === date);
  const pend = data.pending.filter((x) => x.fromDate === date);
  const words = data.vocab.filter((v) => v.studiedOn === date);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState<{ category: Category; bucket?: BucketId; start: string; minutes: number; questions: number; correct: number; incorrect: number }>({ category: 'study', bucket: 'quant', start: '06:00', minutes: 60, questions: 0, correct: 0, incorrect: 0 });
  const rows: [string, string][] = [
    ['SSC study', `${fmtDuration(p.studySec)} / ${p.targets.studyHours}h`],
    ['Job / class / work', fmtDuration(p.workSec)],
    ['Daily target completion', pctText(p.completionPct)],
    ['Questions', `${p.questions.attempted}/${p.questions.target} · accuracy ${pctText(p.questions.accuracy)}`],
    ['Mathematics', `${p.quant.topics.done}/${p.quant.topics.target} topic · ${p.quant.questions.done}/${p.quant.questions.target} Qs`],
    ['Reasoning', `${p.reasoning.topics.done}/${p.reasoning.topics.target} topic · ${p.reasoning.questions.done}/${p.reasoning.questions.target} Qs`],
    ['English', `${p.english.vocab.done} words · ${p.english.idioms.done} idioms · ${p.english.phrasal.done} phrasal · ${p.english.pyq.done} PYQs`],
    ['General Studies', `${p.gs.topics.done}/${p.gs.topics.target} topic · ${p.gs.questions.done}/${p.gs.questions.target} Qs`],
    ['Static GK', `${p.staticgk.topics.done}/${p.staticgk.topics.target} topic · ${p.staticgk.questions.done}/${p.staticgk.questions.target} Qs`],
    ['Mock', p.mock ? `${mockScore(p.mock)}/${p.mock.scheme.marks}` : 'Not taken'],
    ['Revisions completed', String(revs.length)],
  ];
  return (
    <Modal open wide onClose={onClose} title={fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
      <div className="table-wrap"><table className="table"><tbody>{rows.map(([k, v]) => <tr key={k}><td className="muted">{k}</td><td className="num">{v}</td></tr>)}</tbody></table></div>
      {p.topicsCompleted.length > 0 && <div><h3>Topics completed</h3><ul className="small" style={{ margin: '4px 0 0', paddingLeft: 18 }}>{p.topicsCompleted.map((t) => <li key={t}>{topicPath(t)}</li>)}</ul></div>}
      <div>
        <div className="row between"><h3>Sessions</h3><button className="btn xs" onClick={() => setAdd(!add)}>{add ? 'Cancel' : 'Add session manually'}</button></div>
        {add && (
          <div className="card flat stack" style={{ marginTop: 8 }}>
            <div className="form-grid">
              <Field label="Type"><select className="select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as Category })}><option value="study">SSC preparation</option><option value="work">Job / class / work</option><option value="rest">Rest</option></select></Field>
              {f.category === 'study' && <BucketSelect value={f.bucket} onChange={(b) => setF({ ...f, bucket: b })} />}
              <Field label="Start"><input className="input" type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
              <Field label="Minutes"><NumInput value={f.minutes} onChange={(n) => setF({ ...f, minutes: n })} /></Field>
              {f.category === 'study' && <Field label="Questions"><NumInput value={f.questions} onChange={(n) => setF({ ...f, questions: n })} /></Field>}
              {f.category === 'study' && <Field label="Correct"><NumInput value={f.correct} onChange={(n) => setF({ ...f, correct: n })} /></Field>}
              {f.category === 'study' && <Field label="Incorrect"><NumInput value={f.incorrect} onChange={(n) => setF({ ...f, incorrect: n })} /></Field>}
            </div>
            <div className="row end"><button className="btn primary sm" disabled={f.minutes <= 0 || f.correct + f.incorrect > f.questions} onClick={() => {
              const start = parseDate(date).getTime() + timeToMin(f.start) * 60000;
              addManualSession({ date, startedAt: start, endedAt: start + f.minutes * 60000, durationSec: f.minutes * 60, category: f.category, bucket: f.category === 'study' ? f.bucket : undefined, activity: f.category === 'study' ? 'practice' : undefined, questions: f.questions, correct: f.correct, incorrect: f.incorrect });
              setAdd(false); ui.toast('Session added');
            }}>Save session</button></div>
          </div>
        )}
        {sessions.length === 0 ? <p className="small muted">No sessions.</p> : (
          <div className="list">
            {sessions.map((s) => (
              <div className="list-item small" key={s.id}>
                <span className="nowrap num">{new Date(s.startedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
                <span className="grow truncate">{categoryLabel(s.category)}{s.bucket ? ` · ${BUCKET_LABEL[s.bucket]}` : ''}{s.activity ? ` · ${ACTIVITY_LABEL[s.activity]}` : ''}{s.topicId ? ` · ${topicPath(s.topicId)}` : ''}{s.questions ? ` · ${s.questions} Qs` : ''}{s.manual ? ' · manual' : ''}</span>
                <Badge tone={s.category === 'study' ? 'blue' : s.category === 'work' ? 'amber' : undefined}>{fmtDuration(s.durationSec)}</Badge>
                <button className="btn xs ghost" aria-label="Delete session" onClick={() => { if (confirm('Delete this session?')) deleteSession(s.id); }}>✕</button>
              </div>
            ))}
          </div>
        )}
      </div>
      {logs.length > 0 && <div><h3>Question logs</h3><div className="list">{logs.map((q) => <div key={q.id} className="list-item small"><span className="grow">{BUCKET_LABEL[q.bucket]}{q.topicId ? ` · ${topicPath(q.topicId)}` : ''}</span><span className="num">{q.correct}/{q.attempted}</span></div>)}</div></div>}
      {revs.length > 0 && <div><h3>Revisions</h3><div className="chip-row">{revs.map((r) => <span className="chip" key={r.id}>{topicPath(r.topicId)} — {OUTCOME_LABEL[r.outcome!]}</span>)}</div></div>}
      {words.length > 0 && <div><h3>Words, idioms and phrasal verbs ({words.length})</h3><p className="small muted">{words.slice(0, 40).map((w) => w.term).join(', ')}{words.length > 40 ? '…' : ''}</p></div>}
      {pend.length > 0 && <div><h3>Missed tasks from this day</h3><div className="list">{pend.map((x) => <div key={x.id} className="list-item small"><span className="grow">{x.title}</span><Badge tone={x.status === 'pending' ? 'amber' : undefined}>{x.status}</Badge></div>)}</div></div>}
      {date <= ui.today && <LifestyleCard date={date} studySec={p.studySec} />}
      {date > ui.today && <Empty title="This date is in the future" />}
    </Modal>
  );
}
