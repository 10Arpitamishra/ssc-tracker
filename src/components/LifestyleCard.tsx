import { addDays, fmtDuration, todayStr } from '../lib/dates';
import { consistency, sleepMinutes } from '../lib/lifestyle';
import { setLifestyle } from '../store/actions';
import { useData } from '../store/store';
import { Alert, Badge, Card, Field, NumInput, pctText } from './ui';

export function LifestyleCard({ date, studySec }: { date: string; studySec: number }) {
  const data = useData();
  const day = data.days[date];
  const l = day?.lifestyle ?? {};
  const lt = day?.lifestyleTargets ?? data.settings.lifestyle;
  const prevBed = data.days[addDays(date, -1)]?.lifestyle.bed;
  const sleep = sleepMinutes(data, date);
  const c = consistency(data, date, studySec, date === todayStr());
  return (
    <Card title="Lifestyle" sub={`Targets: wake ${lt.wake} · bed ${lt.bed} · ${lt.waterGlasses} glasses water · ${lt.exerciseMin} min exercise`}
      actions={c.score !== null ? <Badge tone={c.score >= 0.8 ? 'green' : 'amber'}>Consistency {pctText(c.score)}</Badge> : undefined}>
      <div className="form-grid">
        <Field label="Actual wake-up"><input className="input" type="time" value={l.wake ?? ''} onChange={(e) => setLifestyle(date, { wake: e.target.value || undefined })} data-testid="wake-input" /></Field>
        <Field label="Actual bedtime (tonight)"><input className="input" type="time" value={l.bed ?? ''} onChange={(e) => setLifestyle(date, { bed: e.target.value || undefined })} /></Field>
        <Field label="Rest (min)"><NumInput value={l.restMin ?? 0} onChange={(n) => setLifestyle(date, { restMin: n })} /></Field>
        <Field label="Exercise (min)"><NumInput value={l.exerciseMin ?? 0} onChange={(n) => setLifestyle(date, { exerciseMin: n })} /></Field>
        <Field label="Water (glasses)">
          <div className="row">
            <button className="btn sm icon" onClick={() => setLifestyle(date, { water: Math.max(0, (l.water ?? 0) - 1) })} aria-label="One glass less">−</button>
            <span className="num strong" style={{ minWidth: 28, textAlign: 'center' }}>{l.water ?? 0}</span>
            <button className="btn sm icon" onClick={() => setLifestyle(date, { water: (l.water ?? 0) + 1 })} aria-label="One more glass">+</button>
          </div>
        </Field>
      </div>
      <div className="row wrap" style={{ marginTop: 12 }}>
        <span className="small">Sleep last night: <strong className="num">{sleep !== null ? fmtDuration(sleep * 60) : '—'}</strong></span>
        {sleep === null && <span className="tiny faint">{prevBed ? 'Enter today’s wake-up time' : 'Needs yesterday’s bedtime and today’s wake-up time'}</span>}
      </div>
      {sleep !== null && sleep < lt.sleepWarnHours * 60 && (
        <div style={{ marginTop: 8 }}><Alert tone={sleep < 300 ? 'bad' : 'warn'}>You slept {fmtDuration(sleep * 60)}. Very short sleep lowers recall and accuracy — consider a short nap in the rest block.</Alert></div>
      )}
      <div className="chip-row" style={{ marginTop: 10 }}>
        {c.checks.map((x) => <span key={x.label} className={`badge ${x.ok === null ? '' : x.ok ? 'green' : 'amber'}`}>{x.ok === null ? '○' : x.ok ? '✓' : '✗'} {x.label}</span>)}
      </div>
    </Card>
  );
}
