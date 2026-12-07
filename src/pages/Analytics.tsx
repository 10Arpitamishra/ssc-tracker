import { useMemo } from 'react';
import { BarChart, HBars, LineChart } from '../components/Charts';
import { Bar, Card, Empty, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { SYLLABUS } from '../data/syllabus';
import { chapterStrength, questionTotals, revisionConsistency, studyByDay, studyByMonth, studyByWeek, subjectTime, vocabCounts } from '../lib/analytics';
import { BUCKET_LABEL } from '../lib/defaults';
import { addDays, fmtDate, fmtDuration } from '../lib/dates';
import { mockAccuracy, mockScore, sortMocks } from '../lib/mock';
import { completedTopicCount, overallPct, subjectPct } from '../lib/progress';
import { TOPICS, topicsForBucket } from '../lib/syllabusIndex';
import { computeDay } from '../lib/targets';
import { useData } from '../store/store';

const hrs = (s: number) => +(s / 3600).toFixed(1);

export default function Analytics() {
  const data = useData();
  const ui = useUI();
  const today = ui.today;
  const from14 = addDays(today, -13);
  const m = useMemo(() => {
    const days = studyByDay(data, from14, today);
    const daily = days.map((d) => ({ date: d.date, p: computeDay(data, d.date) }));
    return {
      days,
      daily,
      weeks: studyByWeek(data, 8, today),
      months: studyByMonth(data),
      subj: subjectTime(data),
      q: questionTotals(data),
      strength: chapterStrength(data),
      rev: revisionConsistency(data, today),
      vocab: vocabCounts(data),
      mocks: sortMocks(data.mocks),
    };
  }, [data, from14, today]);
  const todayP = computeDay(data, today);
  const anyData = data.sessions.length || data.questionLogs.length || data.mocks.length || Object.keys(data.topicProgress).length || data.vocab.length;
  const sgkIds = topicsForBucket('staticgk').map((t) => t.id);
  const pyqLogged = data.questionLogs.filter((q) => q.level === 'pyq').reduce((a, q) => a + q.attempted, 0);
  const totalStudy = data.sessions.filter((s) => s.category === 'study').reduce((a, s) => a + s.durationSec, 0);
  const weekStudy = m.days.slice(-7).reduce((a, d) => a + d.study, 0);
  const monthStudy = data.sessions.filter((s) => s.category === 'study' && s.date >= addDays(today, -29)).reduce((a, s) => a + s.durationSec, 0);

  return (
    <div className="page">
      <div className="page-head"><div><h1>Analytics</h1><p className="muted">Calculated only from what you have logged — no sample data.</p></div></div>
      {!anyData && <Card><Empty title="Nothing logged yet">Start a study session, log questions or complete a topic and your analytics will appear here.</Empty></Card>}

      <div className="grid g-stats">
        <Stat label="Today vs 12h target" value={pctText(todayP.studySec / todayP.studyTargetSec)} sub={`${fmtDuration(todayP.studySec)} studied`} />
        <Stat label="Last 7 days" value={`${hrs(weekStudy)}h`} sub={`avg ${hrs(weekStudy / 7)}h/day`} />
        <Stat label="Last 30 days" value={`${hrs(monthStudy)}h`} />
        <Stat label="All-time study" value={`${hrs(totalStudy)}h`} />
        <Stat label="Questions solved" value={m.q.attempted} sub={`accuracy ${pctText(m.q.accuracy)}`} />
        <Stat label="Syllabus" value={pctText(overallPct(data.topicProgress), 1)} sub={`${completedTopicCount(data.topicProgress)}/${TOPICS.length} topics`} />
      </div>

      <div className="grid g2">
        <Card title="Daily study hours" sub="Last 14 days · dashed line = 12h target">
          <BarChart ariaLabel="Daily study hours" bars={m.days.map((d) => ({ label: fmtDate(d.date, { day: 'numeric' }), value: hrs(d.study), color: d.study >= 12 * 3600 ? 'var(--green)' : 'var(--accent)' }))} target={12} max={Math.max(14, ...m.days.map((d) => hrs(d.study)))} format={(v) => `${v.toFixed(0)}h`} />
        </Card>
        <Card title="Daily target completion" sub="Last 14 days, all targets combined">
          <LineChart ariaLabel="Daily target completion" points={m.daily.map((d) => ({ label: fmtDate(d.date, { day: 'numeric' }), value: d.p.completionPct * 100 }))} max={100} format={(v) => `${v.toFixed(0)}%`} color="var(--green)" />
        </Card>
        <Card title="Weekly study hours"><BarChart ariaLabel="Weekly study hours" bars={m.weeks.map((w) => ({ label: fmtDate(w.week), value: hrs(w.study) }))} target={84} format={(v) => `${v.toFixed(0)}h`} /></Card>
        <Card title="Monthly study hours"><BarChart ariaLabel="Monthly study hours" bars={m.months.map((x) => ({ label: x.month, value: hrs(x.study) }))} format={(v) => `${v.toFixed(0)}h`} /></Card>
        <Card title="Subject-wise study time"><HBars rows={m.subj.map((s) => ({ label: s.label, value: s.sec }))} format={(v) => fmtDuration(v)} /></Card>
        <Card title="Daily questions" sub="Last 14 days · dashed line = 400 target">
          <BarChart ariaLabel="Daily questions" bars={m.daily.map((d) => ({ label: fmtDate(d.date, { day: 'numeric' }), value: d.p.questions.attempted }))} target={todayP.questions.target} />
        </Card>
        <Card title="Questions by subject" sub="All time">
          {m.q.attempted ? (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Subject</th><th className="r">Attempted</th><th className="r">Correct</th><th className="r">Accuracy</th></tr></thead>
              <tbody>{Object.entries(m.q.by).map(([b, v]) => <tr key={b}><td>{BUCKET_LABEL[b]}</td><td className="r num">{v.attempted}</td><td className="r num">{v.correct}</td><td className="r num">{pctText(v.correct + v.incorrect ? v.correct / (v.correct + v.incorrect) : null)}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty title="No questions logged yet" />}
        </Card>
        <Card title="Syllabus and topic completion">
          <div className="stack">
            {SYLLABUS.map((s) => (
              <div key={s.id} className="stack tight"><div className="row between small"><span>{s.name}</span><span className="num">{pctText(subjectPct(s, data.topicProgress), 1)}</span></div><Bar value={subjectPct(s, data.topicProgress)} thin /></div>
            ))}
            <div className="stack tight"><div className="row between small"><span>Static GK topics</span><span className="num">{completedTopicCount(data.topicProgress, sgkIds)}/{sgkIds.length}</span></div><Bar value={completedTopicCount(data.topicProgress, sgkIds) / sgkIds.length} thin /></div>
          </div>
        </Card>
        <Card title="English: vocabulary and PYQs">
          <div className="grid g-stats">
            <Stat label="Words learned" value={m.vocab.vocab.learned} sub={`${m.vocab.vocab.total} saved · ${m.vocab.vocab.difficult} difficult`} />
            <Stat label="Idioms learned" value={m.vocab.idiom.learned} sub={`${m.vocab.idiom.total} saved`} />
            <Stat label="Phrasal verbs learned" value={m.vocab.phrasal.learned} sub={`${m.vocab.phrasal.total} saved`} />
            <Stat label="PYQs solved" value={pyqLogged} sub="all subjects" />
          </div>
        </Card>
        <Card title="Mock scores">
          <LineChart ariaLabel="Mock scores" points={m.mocks.map((x) => ({ label: `#${x.number}`, value: mockScore(x) }))} max={data.settings.mockScheme.marks} />
        </Card>
        <Card title="Mock accuracy">
          <LineChart ariaLabel="Mock accuracy" color="var(--green)" points={m.mocks.map((x) => ({ label: `#${x.number}`, value: (mockAccuracy(x) ?? 0) * 100 }))} max={100} format={(v) => `${v.toFixed(0)}%`} />
        </Card>
        <Card title="Revision consistency" sub="Revisions due in the last 30 days done on time">
          {m.rev.total ? (
            <div className="stack"><div className="row between"><span>On time</span><strong className="num">{m.rev.onTime}/{m.rev.total} ({pctText(m.rev.rate)})</strong></div><Bar value={m.rev.rate ?? 0} /><div className="small muted">{m.rev.overdue} overdue</div></div>
          ) : <Empty title="No revisions due yet" />}
        </Card>
        <Card title="Weakest and strongest chapters" sub="Practice accuracy (min. 10 answered), lowered by repeated mock mistakes">
          {m.strength.rows.length ? (
            <div className="grid g2" style={{ gap: 12 }}>
              <div><h3 className="small muted" style={{ marginBottom: 6 }}>Weakest</h3><HBars rows={m.strength.weakest.map((r) => ({ label: r.name, value: Math.round(r.accuracy * 100), tone: 'amber' as const }))} max={100} format={(v) => `${v}%`} /></div>
              <div><h3 className="small muted" style={{ marginBottom: 6 }}>Strongest</h3><HBars rows={m.strength.strongest.map((r) => ({ label: r.name, value: Math.round(r.accuracy * 100), tone: 'green' as const }))} max={100} format={(v) => `${v}%`} /></div>
            </div>
          ) : <Empty title="Not enough data">Log at least 10 questions against a chapter’s topics.</Empty>}
        </Card>
      </div>
    </div>
  );
}
