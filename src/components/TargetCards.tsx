import { useNavigate } from 'react-router-dom';
import { pct, type Count, type DayProgress } from '../lib/targets';
import { nextTopic } from '../lib/planner';
import type { BucketId } from '../lib/types';
import { useData } from '../store/store';
import { Bar, Badge } from './ui';
import { useUI } from './UIContext';

interface Line { label: string; c: Count; unit?: string }

function TargetCard({ title, bucket, lines, startActivity, detailsTo, testId }: {
  title: string; bucket: BucketId; lines: Line[]; startActivity: 'concept' | 'vocabulary' | 'staticgk' | 'practice' | 'pyq'; detailsTo: string; testId: string;
}) {
  const ui = useUI();
  const nav = useNavigate();
  const data = useData();
  // each line weighted equally so "1 topic" matters as much as "100 questions"
  const overall = lines.length ? lines.reduce((a, l) => a + pct(l.c), 0) / lines.length : 0;
  const done = overall >= 1;
  const nt = bucket !== 'english' ? nextTopic(data, bucket) : undefined;
  const firstQ = lines.find((l) => l.unit === 'questions' && l.c.done < l.c.target);
  return (
    <section className={`card target-card ${done ? 'done' : ''}`} data-testid={testId}>
      <div className="row between top">
        <div>
          <h2>{title}</h2>
          <div className="small muted">{lines.map((l) => `${l.c.target} ${l.c.target === 1 ? l.label.toLowerCase().replace(/s$/, '') : l.label.toLowerCase()}`).join(' · ').replace('pyqs', 'PYQs')}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="target-pct" style={{ color: done ? 'var(--green)' : undefined }}>{Math.round(overall * 100)}%</div>
          {done ? <Badge tone="green">Completed</Badge> : <Badge tone="amber">Pending</Badge>}
        </div>
      </div>
      <Bar value={overall} label={`${title} completion`} />
      <div className="stack tight">
        {lines.map((l) => (
          <div className="target-line" key={l.label}>
            <div className="row between">
              <span>{l.label}</span>
              <span className="num">
                <strong data-testid={`${testId}-${l.label.toLowerCase().replace(/\s+/g, '-')}`}>{l.c.done}/{l.c.target}</strong>
                <span className="muted small"> · {Math.max(0, l.c.target - l.c.done)} left</span>
              </span>
            </div>
            <Bar value={pct(l.c)} thin />
          </div>
        ))}
      </div>
      {nt && lines[0]?.c.done < lines[0]?.c.target && <p className="small muted">Next topic: <strong style={{ color: 'var(--text)' }}>{nt.name}</strong></p>}
      <div className="target-actions">
        <button className="btn sm primary" onClick={() => ui.openTimer({ category: 'study', bucket, activity: startActivity, topicId: nt?.id })}>Start</button>
        <button className="btn sm" onClick={() => ui.openLog({ bucket, attempted: firstQ ? firstQ.c.target - firstQ.c.done : undefined, tab: bucket === 'english' ? 'vocab' : 'topic' })}>Mark complete</button>
        <button className="btn sm ghost" onClick={() => nav(detailsTo)}>View details</button>
      </div>
    </section>
  );
}

export function TargetCards({ p }: { p: DayProgress }) {
  return (
    <div className="grid g-auto">
      <TargetCard testId="target-quant" title="Mathematics" bucket="quant" startActivity="concept" detailsTo="/syllabus?subject=quant"
        lines={[{ label: 'Topics', c: p.quant.topics }, { label: 'Questions', c: p.quant.questions, unit: 'questions' }]} />
      <TargetCard testId="target-reasoning" title="Reasoning" bucket="reasoning" startActivity="concept" detailsTo="/syllabus?subject=reasoning"
        lines={[{ label: 'Topics', c: p.reasoning.topics }, { label: 'Questions', c: p.reasoning.questions, unit: 'questions' }]} />
      <TargetCard testId="target-english" title="English" bucket="english" startActivity="vocabulary" detailsTo="/vocabulary"
        lines={[
          { label: 'Vocabulary', c: p.english.vocab }, { label: 'Idioms', c: p.english.idioms },
          { label: 'Phrasal verbs', c: p.english.phrasal }, { label: 'PYQs', c: p.english.pyq, unit: 'questions' },
        ]} />
      <TargetCard testId="target-gs" title="General Studies" bucket="gs" startActivity="concept" detailsTo="/syllabus?subject=ga"
        lines={[{ label: 'Topics', c: p.gs.topics }, { label: 'Questions', c: p.gs.questions, unit: 'questions' }]} />
      <TargetCard testId="target-staticgk" title="Static GK" bucket="staticgk" startActivity="staticgk" detailsTo="/static-gk"
        lines={[{ label: 'Topics', c: p.staticgk.topics }, { label: 'Questions', c: p.staticgk.questions, unit: 'questions' }]} />
    </div>
  );
}
