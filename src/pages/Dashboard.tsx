import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LifestyleCard } from '../components/LifestyleCard';
import { ScheduleCard } from '../components/ScheduleCard';
import { TargetCards } from '../components/TargetCards';
import { Alert, Badge, Bar, Card, Stat, pctText } from '../components/ui';
import { useNow, useUI } from '../components/UIContext';
import { onTrack } from '../lib/analytics';
import { addDays, fmt12, fmtDate, fmtDuration, minToTime } from '../lib/dates';
import { mockScore } from '../lib/mock';
import { planDay } from '../lib/planner';
import { overallPct } from '../lib/progress';
import { OUTCOME_LABEL, revisionLabel } from '../lib/revision';
import { topicPath } from '../lib/syllabusIndex';
import { computeDay } from '../lib/targets';
import type { RevisionOutcome } from '../lib/types';
import { recordRevision } from '../store/actions';
import { useData } from '../store/store';

export default function Dashboard() {
  const data = useData();
  const ui = useUI();
  const now = useNow(15000);
  const today = ui.today;
  const p = computeDay(data, today, { now, includeLive: true });
  const plan = useMemo(() => planDay(data, today, computeDay(data, today)), [data, today]);
  const day = data.days[today];
  const schedule = day?.schedule ?? data.settings.schedule;
  const d = new Date(now);
  const nowMin = d.getHours() * 60 + d.getMinutes();
  const syl = overallPct(data.topicProgress);
  const track = onTrack(syl, data.settings.prepStartDate, data.settings.syllabusDeadline, today);
  const week = Array.from({ length: 7 }, (_, i) => computeDay(data, addDays(today, -i - 1)).completionPct);
  const weekAvg = week.reduce((a, b) => a + b, 0) / week.length;
  const due = data.revisions.filter((r) => r.status === 'pending' && r.dueDate <= today).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  const pending = data.pending.filter((x) => x.status === 'pending');
  const studyLeft = Math.max(0, p.studyTargetSec - p.studySec);

  // current and next study blocks from the plan
  const cmpNow = nowMin < 180 ? nowMin + 1440 : nowMin;
  const nowBlock = plan.blocks.find((b) => cmpNow >= b.start && cmpNow < b.end);
  const nextBlock = plan.blocks.find((b) => b.kind === 'study' && b.start > cmpNow && !b.task?.done);
  const nextWork = plan.blocks.find((b) => b.kind === 'work' && b.end > cmpNow);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{greeting(d.getHours())}{data.settings.studentName ? `, ${data.settings.studentName}` : ''}</h1>
          <p className="muted">{fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="row wrap">
          <Badge tone={track.onTrack ? 'green' : 'amber'}>{track.onTrack ? 'Syllabus on track' : 'Behind syllabus plan'}</Badge>
          <button className="btn primary" onClick={() => ui.openTimer({ category: 'study', bucket: nextBlock?.task?.bucket, activity: nextBlock?.task?.activity, topicId: nextBlock?.task?.topicId })}>Start studying</button>
        </div>
      </div>

      <div className="grid g-stats">
        <Stat testId="stat-study" label="SSC study today" value={`${fmtDuration(p.studySec)}`} sub={`of ${p.targets.studyHours}h target · work not counted`} tone={p.studySec >= p.studyTargetSec ? 'good' : undefined} />
        <Stat testId="stat-remaining" label="Study hours remaining" value={fmtDuration(studyLeft)} sub={`Work logged: ${fmtDuration(p.workSec)}`} />
        <Stat label="Daily targets" value={pctText(p.completionPct)} sub="all targets combined" tone={p.completionPct >= 1 ? 'good' : undefined} />
        <Stat testId="stat-questions" label="Questions" value={`${p.questions.attempted}/${p.questions.target}`} sub={`${p.questions.remaining} left · accuracy ${pctText(p.questions.accuracy)}`} />
        <Stat testId="stat-mock" label="Daily mock (exactly 1)" value={p.mock ? `${mockScore(p.mock)}` : 'Not taken'} sub={p.mock ? `out of ${p.mock.scheme.marks}` : 'Scheduled for today'} tone={p.mock ? 'good' : 'warn'} />
        <Stat label="Revisions due" value={due.length} sub={`${p.revisionsDoneToday} done today`} tone={due.length ? 'warn' : undefined} />
      </div>

      <div className="grid g2">
        <Card title="Right now" sub="From today’s study plan">
          <div className="stack">
            <div>
              <div className="tiny muted">Now</div>
              <div className="strong">{nowBlock ? nowBlock.title : 'Free time'}</div>
              {nowBlock && <div className="small muted">{fmt12(minToTime(nowBlock.start))} – {fmt12(minToTime(nowBlock.end))}{nowBlock.task?.detail ? ` · ${nowBlock.task.detail}` : ''}</div>}
            </div>
            {nextBlock && <div><div className="tiny muted">Next study task</div><div className="strong">{nextBlock.title}</div><div className="small muted">{fmt12(minToTime(nextBlock.start))}{nextBlock.task?.detail ? ` · ${nextBlock.task.detail}` : ''}</div></div>}
            {nextWork && nextWork !== nowBlock && <div><div className="tiny muted">Job / class / work</div><div className="small">{fmt12(minToTime(nextWork.start))} – {fmt12(minToTime(nextWork.end))}</div></div>}
            {plan.overloadMin > 0 && <Alert tone="warn">Today’s plan is {fmtDuration(plan.overloadMin * 60)} over the available study time. <Link to="/planner">See the planner</Link>.</Alert>}
            {pending.length > 0 && <Alert tone="warn">{pending.length} missed task{pending.length > 1 ? 's' : ''} waiting for a new slot. <Link to="/planner">Review</Link></Alert>}
            <div className="row wrap">
              <Link className="btn sm" to="/planner">Open planner</Link>
              <Link className="btn sm ghost" to="/targets">All targets</Link>
            </div>
          </div>
        </Card>
        <Card title="Overall preparation" sub={`Syllabus deadline ${fmtDate(data.settings.syllabusDeadline, { day: 'numeric', month: 'short', year: 'numeric' })}`}>
          <div className="stack">
            <div className="row between"><span>Syllabus completed</span><strong className="num">{pctText(syl, 1)}</strong></div>
            <Bar value={syl} />
            <div className="row between small"><span className="muted">Expected by today</span><span className="num">{pctText(track.expected, 1)}</span></div>
            <div className="row between small"><span className="muted">Last 7 days target completion</span><span className="num">{pctText(weekAvg)}</span></div>
            <Alert tone={track.onTrack ? 'good' : 'warn'}>
              {track.onTrack ? 'You are keeping pace with your syllabus plan.' : `You are ${pctText(-track.gap, 1)} behind the pace needed to finish the syllabus by the deadline.`}
            </Alert>
          </div>
        </Card>
      </div>

      <div>
        <div className="row between" style={{ marginBottom: 10 }}>
          <h2>Today’s Targets</h2>
          <Link to="/targets" className="small">Details</Link>
        </div>
        <TargetCards p={p} />
      </div>

      <div className="grid g2">
        <ScheduleCard schedule={schedule} sleepWarnHours={day?.lifestyleTargets.sleepWarnHours ?? data.settings.lifestyle.sleepWarnHours} nowMin={nowMin} studyHoursTarget={p.targets.studyHours} />
        <Card title="Revisions due" sub="Spaced revision queue" actions={<Link to="/revision" className="btn sm ghost">All</Link>}>
          {due.length === 0 ? <p className="muted small">Nothing due. Revisions appear here automatically when you complete topics.</p> : (
            <div className="list">
              {due.slice(0, 6).map((r) => (
                <div className="list-item" key={r.id} style={{ flexWrap: 'wrap' }}>
                  <div className="grow">
                    <div className="strong small">{topicPath(r.topicId)}</div>
                    <div className="tiny muted">{revisionLabel(r)} · due {r.dueDate === today ? 'today' : fmtDate(r.dueDate)}{r.dueDate < today ? ' (overdue)' : ''}</div>
                  </div>
                  <select className="select" style={{ width: 'auto', minHeight: 34 }} value="" aria-label="Record revision outcome" onChange={(e) => { if (e.target.value) { recordRevision(r.id, e.target.value as RevisionOutcome); ui.toast('Revision recorded'); } }}>
                    <option value="">Mark as…</option>
                    {Object.entries(OUTCOME_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <LifestyleCard date={today} studySec={p.studySec} />
    </div>
  );
}

function greeting(h: number) {
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
