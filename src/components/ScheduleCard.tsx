import { fmt12, minToTime, rangeMinutes, timeToMin } from '../lib/dates';
import { studySlots, workIntervals } from '../lib/planner';
import type { Schedule } from '../lib/types';
import { Alert, Card } from './ui';

const h = (min: number) => `${+(min / 60).toFixed(1)}h`;

export function scheduleTotals(s: Schedule) {
  const studyMin = studySlots(s).reduce((a, x) => a + x.end - x.start, 0);
  const workMin = workIntervals(s).reduce((a, x) => a + x.end - x.start, 0);
  return {
    studyMin,
    workMin,
    restMin: rangeMinutes(s.rest.start, s.rest.end),
    sleepMin: rangeMinutes(s.sleep.start, s.sleep.end),
    morningStudy: studySlots(s).filter((x) => x.window === 'morning').reduce((a, x) => a + x.end - x.start, 0),
    eveningStudy: studySlots(s).filter((x) => x.window === 'evening').reduce((a, x) => a + x.end - x.start, 0),
  };
}

export function ScheduleCard({ schedule, sleepWarnHours, nowMin, studyHoursTarget }: { schedule: Schedule; sleepWarnHours: number; nowMin?: number; studyHoursTarget: number }) {
  const t = scheduleTotals(schedule);
  const work = workIntervals(schedule);
  const wr = (w: 'morning' | 'evening') => work.filter((x) => x.window === w).map((x) => `${fmt12(minToTime(x.start))}–${fmt12(minToTime(x.end))}`).join(', ');
  const inRange = (start: string, end: string) => {
    if (nowMin === undefined) return false;
    const s = timeToMin(start), len = rangeMinutes(start, end);
    const n = nowMin < s ? nowMin + 1440 : nowMin;
    return n >= s && n < s + len;
  };
  const blocks = [
    { key: 'morning', cls: 'study', title: 'Morning preparation block', r: schedule.morning, chips: [<span key="s" className="chip study">{h(t.morningStudy)} SSC study</span>, <span key="w" className="chip work">{h(work.filter((x) => x.window === 'morning').reduce((a, x) => a + x.end - x.start, 0))} job/class/work · {wr('morning')}</span>] },
    { key: 'rest', cls: 'rest', title: 'Rest block', r: schedule.rest, chips: [<span key="r" className="chip">Rest, meals, personal time — no study scheduled</span>] },
    { key: 'evening', cls: 'study', title: 'Evening preparation block', r: schedule.evening, chips: [<span key="s" className="chip study">{h(t.eveningStudy)} SSC study</span>, <span key="w" className="chip work">{h(work.filter((x) => x.window === 'evening').reduce((a, x) => a + x.end - x.start, 0))} job/class/work · {wr('evening')}</span>] },
    { key: 'sleep', cls: 'sleep', title: 'Sleep window', r: schedule.sleep, chips: [<span key="z" className="chip">{h(t.sleepMin)} sleep</span>] },
  ];
  return (
    <Card title="Daily schedule" sub="Your permanent routine — edit it in Settings or move work blocks in the Planner" actions={<span className="badge outline">{h(t.studyMin)} study · {h(t.workMin)} work</span>}>
      <div className="sched" data-testid="schedule">
        {blocks.map((b) => (
          <div key={b.key} className={`sched-block ${b.cls} ${inRange(b.r.start, b.r.end) ? 'now' : ''}`} data-testid={`sched-${b.key}`}>
            <div>
              <div className="sched-time">{fmt12(b.r.start)} – {fmt12(b.r.end)}</div>
              <div className="tiny muted">{h(rangeMinutes(b.r.start, b.r.end))} total{inRange(b.r.start, b.r.end) ? ' · now' : ''}</div>
            </div>
            <div><div className="strong">{b.title}</div><div className="chip-row">{b.chips}</div></div>
          </div>
        ))}
      </div>
      {t.sleepMin < sleepWarnHours * 60 && (
        <div style={{ marginTop: 12 }}>
          <Alert tone="warn">
            Your sleep window is only {h(t.sleepMin)}. Most adults need 7–9 hours; long-term short sleep hurts memory, accuracy and focus. You can change the sleep and block times in Settings.
          </Alert>
        </div>
      )}
      {t.studyMin !== studyHoursTarget * 60 && (
        <div style={{ marginTop: 8 }}><Alert tone="info">The study windows give {h(t.studyMin)}, but your study target is {studyHoursTarget}h.</Alert></div>
      )}
    </Card>
  );
}
