import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/icons';
import { Alert, Badge, Bar, Card, Field, Stat } from '../components/ui';
import { useNow, useUI } from '../components/UIContext';
import { addDays, fmt12, fmtDate, fmtDuration, minToTime, rangeMinutes, timeToMin } from '../lib/dates';
import { PRIORITY_LABEL, planDay, suggestSlot, type PlanTask } from '../lib/planner';
import type { Schedule, WorkBlock } from '../lib/types';
import { approvePending, ensureDay, saveSettings, setPendingStatus, setTaskDone } from '../store/actions';
import { getData, update, useData } from '../store/store';

const MANUAL_KEYS = new Set(['mock-analysis']);

export default function Planner() {
  const data = useData();
  const ui = useUI();
  const nav = useNavigate();
  const now = useNow(30000);
  const [date, setDate] = useState(ui.today);
  const plan = useMemo(() => planDay(data, date), [data, date]);
  const schedule = data.days[date]?.schedule ?? data.settings.schedule;
  const isToday = date === ui.today;
  const d = new Date(now);
  const nowMin = d.getHours() * 60 + d.getMinutes();
  const cmpNow = nowMin < 180 ? nowMin + 1440 : nowMin;
  const pending = data.pending.filter((p) => p.status === 'pending').sort((a, b) => (a.fromDate < b.fromDate ? -1 : 1));
  const history = data.pending.filter((p) => p.status !== 'pending').slice(-20).reverse();
  const doneMin = plan.tasks.reduce((a, t) => a + t.minutes * t.progress, 0);

  const act = (t: PlanTask) => {
    if (t.key.startsWith('topic-') && t.bucket) ui.openLog({ bucket: t.bucket, tab: 'topic', topicId: t.topicId, date });
    else if (t.key.startsWith('questions-') && t.bucket) ui.openLog({ bucket: t.bucket, tab: 'questions', date });
    else if (t.key === 'english-pyq') ui.openLog({ bucket: 'english', tab: 'questions', date });
    else if (['vocab', 'idioms', 'phrasal'].includes(t.key)) nav('/vocabulary');
    else if (t.key === 'mock' || t.key === 'mock-analysis') nav('/mocks');
    else if (t.key === 'revision') nav('/revision');
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Study Planner</h1><p className="muted">Targets are spread across your study windows in priority order. Work and rest blocks are never used for study.</p></div>
        <div className="row">
          <button className="btn sm icon" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><Icon name="left" /></button>
          <button className="btn sm" onClick={() => setDate(ui.today)} disabled={isToday}>Today</button>
          <span className="strong small nowrap">{fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          <button className="btn sm icon" onClick={() => setDate(addDays(date, 1))} aria-label="Next day"><Icon name="chevron" /></button>
        </div>
      </div>

      <div className="grid g-stats">
        <Stat testId="plan-capacity" label="Study time available" value={fmtDuration(plan.capacityMin * 60)} sub="7h morning + 5h evening by default" />
        <Stat label="Planned" value={fmtDuration(plan.plannedMin * 60)} sub={`${plan.tasks.length} tasks`} />
        <Stat label="Completed (by progress)" value={fmtDuration(doneMin * 60)} />
        <Stat label="Overload" value={plan.overloadMin ? fmtDuration(plan.overloadMin * 60) : 'None'} tone={plan.overloadMin ? 'bad' : 'good'} />
      </div>
      {plan.overflow.length > 0 && (
        <Alert tone="bad">
          Not everything fits. These don’t have a slot today: {plan.overflow.map((o) => `${o.task.title} (${fmtDuration(o.minutes * 60)})`).join('; ')}.
          Finish faster, drop a carried task, or adjust durations in Settings.
        </Alert>
      )}

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Timeline" sub="Study tasks are placed into free study time only">
          <div className="timeline" data-testid="timeline">
            {plan.blocks.map((b, i) => {
              const isNow = isToday && cmpNow >= b.start && cmpNow < b.end;
              const t = b.task;
              return (
                <div key={i} className={`tl-item ${b.kind} ${t?.done ? 'done' : ''} ${isNow ? 'now' : ''}`} data-kind={b.kind}>
                  <div className="tl-time">{fmt12(minToTime(b.start))} – {fmt12(minToTime(b.end))}</div>
                  <div className="stack tight" style={{ gap: 3 }}>
                    <div className="strong small">{b.title}{b.parts ? <span className="muted"> · part {b.part}/{b.parts}</span> : null}</div>
                    {t ? <div className="tiny muted">{PRIORITY_LABEL[t.priority]}{t.detail ? ` · ${t.detail}` : ''}</div> : <div className="tiny muted">{b.kind === 'work' ? 'Not SSC study time' : b.kind === 'rest' ? 'No study scheduled' : `${fmtDuration((b.end - b.start) * 60)}`}</div>}
                    {t && !t.done && t.progress > 0 && <Bar value={t.progress} thin />}
                  </div>
                  <div className="btn-group">
                    {t && (t.done ? <Badge tone="green">Done</Badge> : (
                      <>
                        {isToday && <button className="btn xs primary" onClick={() => ui.openTimer({ category: 'study', bucket: t.bucket, activity: t.activity, topicId: t.topicId })}>Start</button>}
                        {MANUAL_KEYS.has(t.key) || t.carriedPendingId
                          ? <button className="btn xs" onClick={() => setTaskDone(date, t.key, true)}>Mark done</button>
                          : <button className="btn xs" onClick={() => act(t)}>Log</button>}
                      </>
                    ))}
                    {t?.done && (MANUAL_KEYS.has(t.key) || t.carriedPendingId) && <button className="btn xs ghost" onClick={() => setTaskDone(date, t.key, false)}>Undo</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="stack loose">
          <WorkPlacement schedule={schedule} date={date} />
          <Card title="Missed tasks" sub="Unfinished tasks are never deleted. Approve a new slot to add them to a day’s plan." actions={pending.length ? <Badge tone="amber">{pending.length} pending</Badge> : undefined}>
            {pending.length === 0 ? <p className="muted small">Nothing pending.</p> : (
              <div className="list" data-testid="pending-list">
                {pending.map((p) => <PendingRow key={p.id} id={p.id} />)}
              </div>
            )}
            {history.length > 0 && (
              <details style={{ marginTop: 10 }}>
                <summary className="small muted" style={{ cursor: 'pointer' }}>History ({history.length})</summary>
                <div className="list">
                  {history.map((p) => (
                    <div className="list-item small" key={p.id}>
                      <span className="grow truncate">{p.title} <span className="muted">· from {fmtDate(p.fromDate)}</span></span>
                      <Badge tone={p.status === 'scheduled' ? 'blue' : undefined}>{p.status === 'scheduled' ? `Moved to ${fmtDate(p.scheduledFor!)}` : p.status}</Badge>
                      {p.status === 'dropped' && <button className="btn xs ghost" onClick={() => setPendingStatus(p.id, 'pending')}>Restore</button>}
                    </div>
                  ))}
                </div>
              </details>
            )}
          </Card>
          <Card title="Priority order" sub="How the planner fills your study time">
            <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <li key={k}>{v}</li>)}</ol>
          </Card>
        </div>
      </div>
    </div>
  );
}

function PendingRow({ id }: { id: string }) {
  const data = useData();
  const ui = useUI();
  const p = data.pending.find((x) => x.id === id)!;
  const sug = useMemo(() => suggestSlot(data, p, ui.today), [data, p, ui.today]);
  const [other, setOther] = useState(sug.date);
  return (
    <div className="list-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
      <div className="row between top">
        <div className="grow">
          <div className="strong small">{p.title}</div>
          <div className="tiny muted">Missed on {fmtDate(p.fromDate, { weekday: 'short', day: 'numeric', month: 'short' })} · about {fmtDuration(p.minutes * 60)}</div>
        </div>
      </div>
      {p.reschedulable ? (
        <>
          <div className="tiny">{sug.fits ? <>Suggested: <strong>{fmtDate(sug.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong> has free study time.</> : <span style={{ color: 'var(--amber)' }}>No free slot this week — adding it to today would overload the plan by {fmtDuration(sug.overloadBy * 60)}.</span>}</div>
          <div className="row wrap">
            <button className="btn xs primary" onClick={() => { approvePending(p.id, sug.date); ui.toast(`Moved to ${fmtDate(sug.date)}`); }}>Approve {sug.date === ui.today ? 'for today' : fmtDate(sug.date)}</button>
            <input className="input" type="date" value={other} min={ui.today} onChange={(e) => setOther(e.target.value)} style={{ width: 'auto', minHeight: 32 }} aria-label="Choose another date" />
            <button className="btn xs" onClick={() => { if (other) { approvePending(p.id, other); ui.toast(`Moved to ${fmtDate(other)}`); } }}>Schedule</button>
            <button className="btn xs ghost" onClick={() => setPendingStatus(p.id, 'dropped')}>Drop</button>
          </div>
        </>
      ) : (
        <div className="row wrap">
          <span className="tiny muted">Mocks aren’t doubled up — the plan stays at one full-length mock per day.</span>
          <button className="btn xs" onClick={() => setPendingStatus(p.id, 'acknowledged')}>Acknowledge</button>
        </div>
      )}
    </div>
  );
}

/** Choose where the two 2-hour work blocks sit inside the morning and evening windows. */
function WorkPlacement({ schedule, date }: { schedule: Schedule; date: string }) {
  const ui = useUI();
  const options = (w: 'morning' | 'evening', dur: number) => {
    const s = timeToMin(schedule[w].start);
    const len = rangeMinutes(schedule[w].start, schedule[w].end);
    const out: string[] = [];
    for (let m = s; m + dur <= s + len; m += 30) out.push(minToTime(m));
    return out;
  };
  const change = (block: WorkBlock, start: string) => {
    const d = getData();
    const settings = { ...d.settings, schedule: { ...d.settings.schedule, workBlocks: d.settings.schedule.workBlocks.map((b) => (b.id === block.id ? { ...b, start } : b)) } };
    const applyToday = date >= ui.today;
    saveSettings(settings, applyToday && date === ui.today);
    if (date > ui.today && d.days[date]) {
      update((x) => ({ days: { ...x.days, [date]: { ...x.days[date], schedule: settings.schedule } } }));
    } else if (date === ui.today) ensureDay(date);
    ui.toast('Work block moved — total study time unchanged');
  };
  const past = date < ui.today;
  return (
    <Card title="Job / class / work placement" sub="Two 2-hour blocks. Moving them never changes the 12-hour study allocation.">
      {past ? <p className="small muted">Past days keep the schedule they had.</p> : (
        <div className="form-grid">
          {schedule.workBlocks.map((b) => (
            <Field key={b.id} label={`${b.window === 'morning' ? 'Morning' : 'Evening'} work (${fmtDuration(b.durationMin * 60)})`}>
              <select className="select" value={b.start} onChange={(e) => change(b, e.target.value)} data-testid={`work-${b.window}`}>
                {options(b.window, b.durationMin).map((o) => <option key={o} value={o}>{fmt12(o)} – {fmt12(minToTime(timeToMin(o) + b.durationMin))}</option>)}
              </select>
            </Field>
          ))}
        </div>
      )}
    </Card>
  );
}
