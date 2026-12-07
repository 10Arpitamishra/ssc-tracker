import { useRef, useState } from 'react';
import { scheduleTotals } from '../components/ScheduleCard';
import { Alert, Badge, Card, Field, NumInput } from '../components/ui';
import { useUI } from '../components/UIContext';
import { defaultSettings } from '../lib/defaults';
import { fmt12, minToTime, rangeMinutes, timeToMin, todayStr } from '../lib/dates';
import { totalPracticeTarget } from '../lib/targets';
import type { Settings, TimeRange } from '../lib/types';
import { saveSettings } from '../store/actions';
import { cloudConfigured, signInWithEmail, signOut } from '../store/cloud';
import { exportJson, flush, importJson, resetAll, syncNow, useData, useSyncStatus } from '../store/store';

const h = (m: number) => `${+(m / 60).toFixed(1)}h`;

function download(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const csv = (rows: (string | number | undefined)[][]) => rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');

export default function SettingsPage() {
  const data = useData();
  const ui = useUI();
  const [s, setS] = useState<Settings>(() => structuredClone(data.settings));
  const [applyToday, setApplyToday] = useState(true);
  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);
  const t = scheduleTotals(s.schedule);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const range = (k: 'morning' | 'rest' | 'evening' | 'sleep', patch: Partial<TimeRange>) => setS({ ...s, schedule: { ...s.schedule, [k]: { ...s.schedule[k], ...patch } } });
  const workOpts = (w: 'morning' | 'evening', dur: number) => {
    const st = timeToMin(s.schedule[w].start), len = rangeMinutes(s.schedule[w].start, s.schedule[w].end);
    const out: string[] = [];
    for (let m = st; m + dur <= st + len; m += 30) out.push(minToTime(m));
    return out;
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Settings</h1><p className="muted">Your permanent routine and daily targets. Changes never rewrite past days.</p></div>
        <div className="row wrap">
          <label className="check small"><input type="checkbox" checked={applyToday} onChange={(e) => setApplyToday(e.target.checked)} /> Also apply to today</label>
          <button className="btn ghost" disabled={!dirty} onClick={() => setS(structuredClone(data.settings))}>Discard</button>
          <button className="btn primary" disabled={!dirty} data-testid="save-settings" onClick={() => { saveSettings(s, applyToday); ui.toast('Settings saved'); }}>Save changes</button>
        </div>
      </div>
      {dirty && <Alert tone="info">You have unsaved changes.</Alert>}

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Daily schedule" sub={`Study ${h(t.studyMin)} · work ${h(t.workMin)} · rest ${h(t.restMin)} · sleep ${h(t.sleepMin)}`}>
          <div className="stack">
            {(['morning', 'rest', 'evening', 'sleep'] as const).map((k) => (
              <div key={k} className="form-grid">
                <Field label={`${k[0].toUpperCase() + k.slice(1)} starts`}><input className="input" type="time" value={s.schedule[k].start} onChange={(e) => range(k, { start: e.target.value })} /></Field>
                <Field label="ends" hint={h(rangeMinutes(s.schedule[k].start, s.schedule[k].end))}><input className="input" type="time" value={s.schedule[k].end} onChange={(e) => range(k, { end: e.target.value })} /></Field>
              </div>
            ))}
            <div className="divider" />
            <div className="form-grid">
              {s.schedule.workBlocks.map((b, i) => (
                <Field key={b.id} label={`${b.window === 'morning' ? 'Morning' : 'Evening'} work block (2h)`}>
                  <select className="select" value={b.start} onChange={(e) => setS({ ...s, schedule: { ...s.schedule, workBlocks: s.schedule.workBlocks.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)) } })}>
                    {workOpts(b.window, b.durationMin).map((o) => <option key={o} value={o}>{fmt12(o)} – {fmt12(minToTime(timeToMin(o) + b.durationMin))}</option>)}
                  </select>
                </Field>
              ))}
            </div>
            <p className="tiny muted">Morning study {h(t.morningStudy)} · evening study {h(t.eveningStudy)}. Work time is never counted as study.</p>
            {t.sleepMin < s.lifestyle.sleepWarnHours * 60 && <Alert tone="warn">The sleep window is {h(t.sleepMin)} — below your {s.lifestyle.sleepWarnHours}h warning level.</Alert>}
            {t.studyMin !== s.targets.studyHours * 60 && <Alert tone="info">Study windows give {h(t.studyMin)}; the study target is {s.targets.studyHours}h.</Alert>}
          </div>
        </Card>

        <Card title="Daily targets" sub={`Practice questions total: ${totalPracticeTarget(s.targets)}`}>
          <div className="stack">
            <div className="form-grid">
              <Field label="Study hours"><NumInput value={s.targets.studyHours} step={0.5} onChange={(n) => set('targets', { ...s.targets, studyHours: n })} /></Field>
              <Field label="Mocks per day"><NumInput value={s.targets.mocksPerDay} onChange={(n) => set('targets', { ...s.targets, mocksPerDay: Math.max(0, Math.round(n)) })} /></Field>
            </div>
            {(['quant', 'reasoning', 'gs', 'staticgk'] as const).map((b) => (
              <div className="form-grid" key={b}>
                <Field label={`${{ quant: 'Maths', reasoning: 'Reasoning', gs: 'Gen. Studies', staticgk: 'Static GK' }[b]} topics`}><NumInput value={s.targets[b].topics} onChange={(n) => set('targets', { ...s.targets, [b]: { ...s.targets[b], topics: n } })} /></Field>
                <Field label="questions"><NumInput value={s.targets[b].questions} onChange={(n) => set('targets', { ...s.targets, [b]: { ...s.targets[b], questions: n } })} /></Field>
              </div>
            ))}
            <div className="form-grid">
              {(['vocab', 'idioms', 'phrasal', 'pyq'] as const).map((k) => (
                <Field key={k} label={{ vocab: 'Vocabulary', idioms: 'Idioms', phrasal: 'Phrasal verbs', pyq: 'English PYQs' }[k]}><NumInput value={s.targets.english[k]} onChange={(n) => set('targets', { ...s.targets, english: { ...s.targets.english, [k]: n } })} /></Field>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Planner durations (minutes)" sub="Used to fit targets into your study windows">
          <div className="form-grid">
            {(['quant', 'reasoning', 'gs', 'staticgk'] as const).map((b) => (
              <Field key={`t${b}`} label={`${b === 'quant' ? 'Maths' : b === 'gs' ? 'GS' : b === 'staticgk' ? 'Static GK' : 'Reasoning'} topic`}><NumInput value={s.durations.topic[b]} onChange={(n) => set('durations', { ...s.durations, topic: { ...s.durations.topic, [b]: n } })} /></Field>
            ))}
            {(['quant', 'reasoning', 'gs', 'staticgk'] as const).map((b) => (
              <Field key={`q${b}`} label={`${b === 'quant' ? 'Maths' : b === 'gs' ? 'GS' : b === 'staticgk' ? 'Static GK' : 'Reasoning'} questions`}><NumInput value={s.durations.questions[b]} onChange={(n) => set('durations', { ...s.durations, questions: { ...s.durations.questions, [b]: n } })} /></Field>
            ))}
            {(['vocab', 'idioms', 'phrasal', 'englishPyq', 'mock', 'mockAnalysis', 'revisionEach'] as const).map((k) => (
              <Field key={k} label={{ vocab: 'Vocabulary', idioms: 'Idioms', phrasal: 'Phrasal verbs', englishPyq: 'English PYQs', mock: 'Mock test', mockAnalysis: 'Mock analysis', revisionEach: 'Each revision' }[k]}><NumInput value={s.durations[k]} onChange={(n) => set('durations', { ...s.durations, [k]: n })} /></Field>
            ))}
          </div>
        </Card>

        <Card title="Mock test scheme" sub="SSC CGL Tier I: 100 Q · 200 marks · 60 min · 25 per section · −0.50 per wrong answer">
          <div className="stack">
            <div className="form-grid">
              <Field label="Questions"><NumInput value={s.mockScheme.questions} onChange={(n) => set('mockScheme', { ...s.mockScheme, questions: n })} /></Field>
              <Field label="Per section"><NumInput value={s.mockScheme.perSection} onChange={(n) => set('mockScheme', { ...s.mockScheme, perSection: n })} /></Field>
              <Field label="Total marks"><NumInput value={s.mockScheme.marks} onChange={(n) => set('mockScheme', { ...s.mockScheme, marks: n })} /></Field>
              <Field label="Minutes"><NumInput value={s.mockScheme.minutes} onChange={(n) => set('mockScheme', { ...s.mockScheme, minutes: n })} /></Field>
              <Field label="Marks per correct"><NumInput value={s.mockScheme.correctMarks} step={0.25} onChange={(n) => set('mockScheme', { ...s.mockScheme, correctMarks: n })} /></Field>
              <Field label="Negative per wrong"><NumInput value={s.mockScheme.negative} step={0.25} onChange={(n) => set('mockScheme', { ...s.mockScheme, negative: n })} /></Field>
            </div>
            <label className="check small"><input type="checkbox" checked={s.allowExtraMock} onChange={(e) => set('allowExtraMock', e.target.checked)} /> Allow logging more than the daily mock limit</label>
            <label className="check small"><input type="checkbox" checked={s.includeMockInPractice} onChange={(e) => set('includeMockInPractice', e.target.checked)} /> Count mock questions toward daily practice targets</label>
            <p className="tiny muted">Past mocks keep the scheme they were scored with.</p>
          </div>
        </Card>

        <Card title="Lifestyle targets">
          <div className="form-grid">
            <Field label="Target wake-up"><input className="input" type="time" value={s.lifestyle.wake} onChange={(e) => set('lifestyle', { ...s.lifestyle, wake: e.target.value })} /></Field>
            <Field label="Target bedtime"><input className="input" type="time" value={s.lifestyle.bed} onChange={(e) => set('lifestyle', { ...s.lifestyle, bed: e.target.value })} /></Field>
            <Field label="Warn below (hours of sleep)"><NumInput value={s.lifestyle.sleepWarnHours} step={0.5} onChange={(n) => set('lifestyle', { ...s.lifestyle, sleepWarnHours: n })} /></Field>
            <Field label="Water (glasses)"><NumInput value={s.lifestyle.waterGlasses} onChange={(n) => set('lifestyle', { ...s.lifestyle, waterGlasses: n })} /></Field>
            <Field label="Exercise (min)"><NumInput value={s.lifestyle.exerciseMin} onChange={(n) => set('lifestyle', { ...s.lifestyle, exerciseMin: n })} /></Field>
          </div>
        </Card>

        <Card title="Plan and revision">
          <div className="form-grid">
            <Field label="Your name (optional)"><input className="input" value={s.studentName ?? ''} onChange={(e) => set('studentName', e.target.value || undefined)} /></Field>
            <Field label="Preparation start"><input className="input" type="date" value={s.prepStartDate} onChange={(e) => set('prepStartDate', e.target.value)} /></Field>
            <Field label="Finish syllabus by"><input className="input" type="date" value={s.syllabusDeadline} onChange={(e) => set('syllabusDeadline', e.target.value)} /></Field>
            <Field label="Exam date (optional)"><input className="input" type="date" value={s.examDate ?? ''} onChange={(e) => set('examDate', e.target.value || undefined)} /></Field>
            <Field label="Revision days after completion" hint="Comma-separated; default 0, 1, 3, 7, 15, 30">
              <input className="input" defaultValue={s.revisionIntervals.join(', ')} onBlur={(e) => {
                const v = e.target.value.split(',').map((x) => parseInt(x.trim(), 10)).filter((x) => Number.isFinite(x) && x >= 0);
                if (v.length) set('revisionIntervals', [...new Set(v)].sort((a, b) => a - b));
              }} />
            </Field>
          </div>
          <div className="row end" style={{ marginTop: 10 }}>
            <button className="btn sm ghost" onClick={() => { if (confirm('Restore the default routine and targets? (Not saved until you press Save.)')) setS({ ...defaultSettings(), prepStartDate: s.prepStartDate, syllabusDeadline: s.syllabusDeadline, examDate: s.examDate, studentName: s.studentName }); }}>Restore defaults</button>
          </div>
        </Card>
      </div>

      <DataCard />
    </div>
  );
}

function DataCard() {
  const data = useData();
  const ui = useUI();
  const st = useSyncStatus();
  const file = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const stamp = todayStr();
  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <Card title="Backup and export" sub={`Storage: ${st.local === 'indexeddb' ? 'IndexedDB database on this device' : st.local === 'localstorage' ? 'browser local storage (fallback)' : 'memory only — data will be lost on refresh'}`}>
        <div className="stack">
          {st.local === 'memory' && <Alert tone="bad">This browser is blocking storage. Export a backup before closing the tab.</Alert>}
          {st.saveError && <Alert tone="bad">Last save failed: {st.saveError}</Alert>}
          <div className="row wrap">
            <button className="btn" data-testid="export-json" onClick={async () => { await flush(); download(`ssc-tracker-backup-${stamp}.json`, exportJson()); }}>Download full backup (JSON)</button>
            <button className="btn" onClick={() => download(`ssc-sessions-${stamp}.csv`, csv([['date', 'category', 'subject', 'topic', 'activity', 'minutes', 'questions', 'correct', 'incorrect', 'notes'], ...data.sessions.map((s) => [s.date, s.category, s.bucket, s.topicId, s.activity, Math.round(s.durationSec / 60), s.questions, s.correct, s.incorrect, s.notes])]), 'text/csv')}>Sessions (CSV)</button>
            <button className="btn" onClick={() => download(`ssc-questions-${stamp}.csv`, csv([['date', 'subject', 'topic', 'type', 'attempted', 'correct', 'incorrect', 'seconds'], ...data.questionLogs.map((q) => [q.date, q.bucket, q.topicId, q.level, q.attempted, q.correct, q.incorrect, q.timeSec])]), 'text/csv')}>Questions (CSV)</button>
          </div>
          <div className="row wrap">
            <input ref={file} type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (!confirm('Restoring replaces all current data with the backup. Continue?')) { e.target.value = ''; return; }
              try { importJson(await f.text()); ui.toast('Backup restored'); } catch (err) { ui.toast(err instanceof Error ? err.message : 'Could not read the file', 'bad'); }
              e.target.value = '';
            }} />
            <button className="btn" onClick={() => file.current?.click()}>Restore from backup…</button>
            <button className="btn danger" onClick={async () => { if (confirm('Erase ALL data on this device? Download a backup first. This cannot be undone.') && confirm('Really erase everything?')) { await resetAll(); ui.toast('All data erased'); } }}>Erase all data</button>
          </div>
          <p className="tiny muted">{data.sessions.length} sessions · {data.questionLogs.length} question logs · {data.vocab.length} words · {data.mocks.length} mocks · {Object.keys(data.days).length} days recorded.</p>
        </div>
      </Card>
      <Card title="Cloud sync" actions={<Badge tone={st.cloud === 'synced' ? 'green' : st.cloud === 'error' ? 'red' : undefined}>{st.cloud === 'off' ? 'Not configured' : st.cloud}</Badge>}>
        {!cloudConfigured ? (
          <p className="small muted">Cloud sync is optional. To turn it on, create a free Supabase project, run <code>supabase/schema.sql</code>, and set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> when building (see README). Until then, everything is saved in this browser’s database.</p>
        ) : st.email ? (
          <div className="stack">
            <p className="small">Signed in as <strong>{st.email}</strong>.{st.lastSync ? ` Last synced ${new Date(st.lastSync).toLocaleTimeString('en-IN')}.` : ''}</p>
            {st.error && <Alert tone="bad">{st.error} — your data is still saved on this device.</Alert>}
            <div className="row wrap"><button className="btn" onClick={() => syncNow()}>Sync now</button><button className="btn ghost" onClick={() => signOut()}>Sign out</button></div>
          </div>
        ) : (
          <form className="stack" onSubmit={async (e) => { e.preventDefault(); try { await signInWithEmail(email); ui.toast('Check your email for the sign-in link'); } catch (err) { ui.toast(err instanceof Error ? err.message : 'Sign-in failed', 'bad'); } }}>
            <p className="small muted">Sign in with a one-time email link to sync across your phone and computer.</p>
            <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <div className="row end"><button className="btn primary" type="submit">Send sign-in link</button></div>
          </form>
        )}
      </Card>
    </div>
  );
}
