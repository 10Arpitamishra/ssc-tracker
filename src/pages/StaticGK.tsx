import { useMemo } from 'react';
import { Badge, Bar, Card, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { STAGE_LABEL } from '../lib/defaults';
import { fmtDate } from '../lib/dates';
import { chapterPct, completedTopicCount, isTopicComplete, topicPct } from '../lib/progress';
import { chaptersForBucket, topicsForBucket } from '../lib/syllabusIndex';
import { accuracy, computeDay, pct } from '../lib/targets';
import { STAGES } from '../lib/types';
import { completeTopic, setStage } from '../store/actions';
import { useData } from '../store/store';

export default function StaticGK() {
  const data = useData();
  const ui = useUI();
  const p = computeDay(data, ui.today).staticgk;
  const chapters = chaptersForBucket('staticgk');
  const topics = topicsForBucket('staticgk');
  const ids = topics.map((t) => t.id);
  const stats = useMemo(() => {
    const m = new Map<string, { a: number; c: number; i: number }>();
    let a = 0, c = 0, i = 0;
    for (const q of data.questionLogs) {
      if (q.bucket !== 'staticgk') continue;
      a += q.attempted; c += q.correct; i += q.incorrect;
      if (!q.topicId) continue;
      const e = m.get(q.topicId) ?? { a: 0, c: 0, i: 0 };
      e.a += q.attempted; e.c += q.correct; e.i += q.incorrect;
      m.set(q.topicId, e);
    }
    return { m, a, c, i };
  }, [data.questionLogs]);
  const revDue = data.revisions.filter((r) => r.status === 'pending' && r.dueDate <= ui.today && ids.includes(r.topicId)).length;
  const avgPct = topics.reduce((a, t) => a + topicPct(data.topicProgress[t.id]), 0) / topics.length;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Static GK</h1><p className="muted">A separate tracker from General Studies. Daily target: {p.topics.target} topic and {p.questions.target} questions.</p></div>
        <button className="btn primary" onClick={() => ui.openTimer({ category: 'study', bucket: 'staticgk', activity: 'staticgk' })}>Start Static GK session</button>
      </div>
      <div className="grid g-stats">
        <Stat label="Topic today" value={`${p.topics.done}/${p.topics.target}`} tone={pct(p.topics) >= 1 ? 'good' : undefined} />
        <Stat label="Questions today" value={`${p.questions.done}/${p.questions.target}`} tone={pct(p.questions) >= 1 ? 'good' : undefined} />
        <Stat label="Topics complete" value={`${completedTopicCount(data.topicProgress, ids)}/${topics.length}`} sub={`${pctText(avgPct)} of stages`} />
        <Stat label="Questions attempted" value={stats.a} sub={`accuracy ${pctText(accuracy(stats.c, stats.i))}`} />
        <Stat label="Revisions due" value={revDue} tone={revDue ? 'warn' : undefined} />
      </div>
      <div className="row wrap">
        <button className="btn" onClick={() => ui.openLog({ bucket: 'staticgk', tab: 'topic' })}>Complete a topic</button>
        <button className="btn" onClick={() => ui.openLog({ bucket: 'staticgk', tab: 'questions', attempted: Math.max(0, p.questions.target - p.questions.done) })}>Log questions</button>
      </div>
      <div className="grid g-auto">
        {chapters.map((c) => (
          <Card key={c.id} title={c.name} sub={`${c.topics.length} topic${c.topics.length > 1 ? 's' : ''}`} actions={<span className="pct-pill">{pctText(chapterPct(c, data.topicProgress))}</span>}>
            <div className="stack">
              {c.topics.map((t) => {
                const tp = data.topicProgress[t.id];
                const s = stats.m.get(t.id);
                const next = data.revisions.filter((r) => r.topicId === t.id && r.status === 'pending').sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))[0];
                return (
                  <div key={t.id} className="stack tight" style={{ paddingTop: 8, borderTop: '1px dashed var(--border)' }}>
                    <div className="row between top">
                      <span className="small strong">{t.name}</span>
                      {isTopicComplete(tp) ? <Badge tone="green">Complete</Badge> : <span className="tiny num muted">{Math.round(topicPct(tp) * 100)}%</span>}
                    </div>
                    <Bar value={topicPct(tp)} thin />
                    <div className="tiny muted">{t.micro.join(' · ')}</div>
                    <div className="row wrap tiny" style={{ gap: 6 }}>
                      <span className="chip">{s ? `${s.a} Qs · ${pctText(accuracy(s.c, s.i))}` : 'No questions yet'}</span>
                      {next && <span className="chip">Revision {fmtDate(next.dueDate)}</span>}
                      {tp?.completedOn && <span className="chip">Done {fmtDate(tp.completedOn)}</span>}
                    </div>
                    <details>
                      <summary className="tiny muted" style={{ cursor: 'pointer' }}>Stages</summary>
                      <div className="stage-grid">
                        {STAGES.map((st) => (
                          <label key={st} className="check tiny"><input type="checkbox" checked={!!tp?.stages[st]} onChange={(e) => setStage(t.id, st, e.target.checked, ui.today)} />{STAGE_LABEL[st]}</label>
                        ))}
                      </div>
                    </details>
                    <div className="btn-group">
                      {!isTopicComplete(tp) && <button className="btn xs" onClick={() => { completeTopic(t.id, ui.today); ui.toast('Topic complete — revisions scheduled'); }}>Mark complete</button>}
                      <button className="btn xs ghost" onClick={() => ui.openLog({ bucket: 'staticgk', tab: 'questions', topicId: t.id })}>Log Qs</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
