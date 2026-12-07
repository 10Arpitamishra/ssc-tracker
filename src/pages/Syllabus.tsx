import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/icons';
import { Badge, Bar, Card, Seg, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { SYLLABUS } from '../data/syllabus';
import { STAGE_LABEL } from '../lib/defaults';
import { fmtDate } from '../lib/dates';
import { mockMistakeTopics } from '../lib/mock';
import { chapterPct, completedTopicCount, isTopicComplete, overallPct, subjectPct, topicPct } from '../lib/progress';
import { TOPICS, bucketOfTopic } from '../lib/syllabusIndex';
import { STAGES, type AppData, type SyllabusTopic } from '../lib/types';
import { completeTopic, setStage, setTopicDifficult } from '../store/actions';
import { useData } from '../store/store';

type Filter = 'all' | 'todo' | 'progress' | 'done' | 'difficult';

export function topicQuestionStats(data: AppData) {
  const m = new Map<string, Record<string, { a: number; c: number; i: number }>>();
  for (const q of data.questionLogs) {
    if (!q.topicId) continue;
    const e = m.get(q.topicId) ?? {};
    const l = (e[q.level] ??= { a: 0, c: 0, i: 0 });
    l.a += q.attempted; l.c += q.correct; l.i += q.incorrect;
    m.set(q.topicId, e);
  }
  return m;
}

export default function Syllabus() {
  const data = useData();
  const [params] = useSearchParams();
  const [open, setOpen] = useState<Set<string>>(() => new Set(params.get('subject') ? [params.get('subject')!] : []));
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [officialOnly, setOfficialOnly] = useState(false);
  const tp = data.topicProgress;
  const qStats = useMemo(() => topicQuestionStats(data), [data]);
  const mockMap = useMemo(() => new Map(mockMistakeTopics(data.mocks).map((m) => [m.topicId, m.count])), [data.mocks]);
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const searching = q.trim().length > 1 || filter !== 'all' || officialOnly;

  const matches = (t: SyllabusTopic) => {
    const p = tp[t.id];
    if (officialOnly && !t.official) return false;
    if (filter === 'todo' && topicPct(p) > 0) return false;
    if (filter === 'progress' && !(topicPct(p) > 0 && !isTopicComplete(p))) return false;
    if (filter === 'done' && !isTopicComplete(p)) return false;
    if (filter === 'difficult' && !p?.difficult) return false;
    if (q.trim().length > 1) {
      const s = q.toLowerCase();
      return t.name.toLowerCase().includes(s) || t.micro.some((m) => m.toLowerCase().includes(s));
    }
    return true;
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Complete Syllabus</h1><p className="muted">SSC CGL Tier I — four subjects, every chapter, topic and micro-topic. Each topic tracks 7 stages independently.</p></div>
      </div>
      <div className="grid g-stats">
        <Stat testId="syllabus-overall" label="Overall syllabus" value={pctText(overallPct(tp), 1)} sub={`${completedTopicCount(tp)}/${TOPICS.length} topics complete`} />
        {SYLLABUS.map((s) => <Stat key={s.id} label={s.name} value={pctText(subjectPct(s, tp), 1)} sub={`${completedTopicCount(tp, s.chapters.flatMap((c) => c.topics.map((t) => t.id)))}/${s.chapters.reduce((a, c) => a + c.topics.length, 0)} topics`} />)}
      </div>

      <Card>
        <div className="row wrap">
          <input className="input grow" style={{ minWidth: 200 }} placeholder="Search topics and micro-topics…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search syllabus" />
          <Seg value={filter} onChange={setFilter} label="Filter" options={[{ value: 'all', label: 'All' }, { value: 'todo', label: 'Not started' }, { value: 'progress', label: 'In progress' }, { value: 'done', label: 'Complete' }, { value: 'difficult', label: 'Difficult' }]} />
          <label className="check"><input type="checkbox" checked={officialOnly} onChange={(e) => setOfficialOnly(e.target.checked)} /> Official topics only</label>
        </div>
        <p className="tiny faint" style={{ marginTop: 8 }}><Badge tone="blue">Official</Badge> = in the published Tier I syllabus · <Badge>Additional</Badge> = extra preparation subdivision</p>
      </Card>

      <div className="stack">
        {SYLLABUS.map((s) => {
          const chapters = s.chapters.map((c) => ({ c, topics: c.topics.filter(matches) })).filter((x) => x.topics.length);
          if (searching && !chapters.length) return null;
          const sOpen = open.has(s.id) || searching;
          return (
            <div className="tree-subject" key={s.id} data-testid={`subject-${s.id}`}>
              <button className="tree-head" onClick={() => toggle(s.id)} aria-expanded={sOpen}>
                <Icon name="chevron" className={`caret ${sOpen ? 'open' : ''}`} />
                <div className="grow"><h2>{s.name}</h2><div className="tiny muted">{s.chapters.length} chapters · {s.chapters.reduce((a, c) => a + c.topics.length, 0)} topics</div></div>
                <div className="mini-bar"><Bar value={subjectPct(s, tp)} thin /></div>
                <span className="pct-pill">{pctText(subjectPct(s, tp))}</span>
              </button>
              {sOpen && chapters.map(({ c, topics }) => {
                const cOpen = open.has(c.id) || searching;
                return (
                  <div className="tree-chapter" key={c.id}>
                    <button className="tree-head" onClick={() => toggle(c.id)} aria-expanded={cOpen}>
                      <Icon name="chevron" className={`caret ${cOpen ? 'open' : ''}`} />
                      <div className="grow">
                        <div className="strong">{c.name}</div>
                        <div className="tiny muted">{c.area ? `${c.area} · ` : ''}{c.topics.length} topics {c.official ? '' : '· additional'}</div>
                      </div>
                      <div className="mini-bar"><Bar value={chapterPct(c, tp)} thin /></div>
                      <span className="pct-pill">{pctText(chapterPct(c, tp))}</span>
                    </button>
                    {cOpen && topics.map((t) => <TopicRow key={t.id} t={t} open={open.has(t.id)} onToggle={() => toggle(t.id)} stats={qStats.get(t.id)} mockMistakes={mockMap.get(t.id) ?? 0} />)}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TopicRow({ t, open, onToggle, stats, mockMistakes }: { t: SyllabusTopic; open: boolean; onToggle: () => void; stats?: Record<string, { a: number; c: number; i: number }>; mockMistakes: number }) {
  const data = useData();
  const ui = useUI();
  const nav = useNavigate();
  const p = data.topicProgress[t.id];
  const done = isTopicComplete(p);
  const pct = topicPct(p);
  const revs = data.revisions.filter((r) => r.topicId === t.id);
  const nextRev = revs.filter((r) => r.status === 'pending').sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))[0];
  const bucket = bucketOfTopic(t.id)!;
  const totalA = stats ? Object.values(stats).reduce((a, x) => a + x.a, 0) : 0;
  return (
    <div className="tree-topic" data-testid={`topic-${t.id}`}>
      <button className="tree-topic-head" onClick={onToggle} aria-expanded={open}>
        <Icon name="chevron" size={15} className={`caret ${open ? 'open' : ''}`} />
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="small strong">{t.name}</span>{' '}
          {t.official ? <Badge tone="blue">Official</Badge> : <Badge>Additional</Badge>}{' '}
          {done && <Badge tone="green">Complete</Badge>}{' '}
          {p?.difficult && <Badge tone="red">Difficult</Badge>}
        </span>
        <span className="mini-bar"><Bar value={pct} thin /></span>
        <span className="pct-pill">{Math.round(pct * 100)}%</span>
      </button>
      {open && (
        <div>
          <div className="stage-grid">
            {STAGES.map((s) => (
              <label className="check small" key={s}>
                <input type="checkbox" checked={!!p?.stages[s]} onChange={(e) => setStage(t.id, s, e.target.checked, ui.today)} data-testid={`stage-${s}`} />
                {STAGE_LABEL[s]}
              </label>
            ))}
          </div>
          <div className="row wrap small" style={{ gap: 6 }}>
            {(['beginner', 'intermediate', 'advanced', 'pyq'] as const).map((l) => {
              const x = stats?.[l];
              return <span key={l} className="chip">{STAGE_LABEL[l]}: {x ? `${x.a} · ${pctText(x.c + x.i ? x.c / (x.c + x.i) : null)}` : '0'}</span>;
            })}
            <span className="chip">Mock mistakes: {mockMistakes}</span>
            {p?.completedOn && <span className="chip">Completed {fmtDate(p.completedOn)}</span>}
            {nextRev && <span className="chip">Next revision {fmtDate(nextRev.dueDate)}</span>}
            {revs.length > 0 && <span className="chip">Revisions {revs.filter((r) => r.status === 'done').length}/{revs.length}</span>}
            {totalA > 0 && <span className="chip">{totalA} questions logged</span>}
          </div>
          <details style={{ marginTop: 8 }}>
            <summary className="small muted" style={{ cursor: 'pointer' }}>Micro-topics ({t.micro.length})</summary>
            <ul className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>{t.micro.map((m) => <li key={m}>{m}</li>)}</ul>
          </details>
          <div className="btn-group" style={{ marginTop: 10 }}>
            {!done && <button className="btn xs primary" onClick={() => { completeTopic(t.id, ui.today); ui.toast('Topic complete — revisions scheduled'); }}>Mark topic complete</button>}
            <button className="btn xs" onClick={() => ui.openTimer({ category: 'study', bucket, topicId: t.id, activity: bucket === 'staticgk' ? 'staticgk' : 'concept' })}>Start timer</button>
            <button className="btn xs" onClick={() => ui.openLog({ bucket, tab: 'questions', topicId: t.id })}>Log questions</button>
            <button className="btn xs" onClick={() => nav(`/notes?topic=${encodeURIComponent(t.id)}`)}>Notes</button>
            <button className="btn xs ghost" onClick={() => setTopicDifficult(t.id, !p?.difficult)}>{p?.difficult ? 'Clear difficult' : 'Mark difficult'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
