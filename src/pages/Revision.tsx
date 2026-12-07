import { useMemo, useState } from 'react';
import { TopicPicker } from '../components/TopicPicker';
import { Badge, Card, Empty, Field, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { revisionConsistency } from '../lib/analytics';
import { addDays, fmtDate } from '../lib/dates';
import { OUTCOME_LABEL, revisionLabel } from '../lib/revision';
import { bucketOfTopic, topicPath } from '../lib/syllabusIndex';
import type { BucketId, RevisionItem, RevisionOutcome } from '../lib/types';
import { BucketSelect } from '../components/TopicPicker';
import { addManualRevision, recordRevision } from '../store/actions';
import { useData } from '../store/store';

const TONE: Record<RevisionOutcome, 'green' | 'amber' | 'red' | 'blue'> = { remembered: 'green', revised: 'blue', 'needs-practice': 'amber', difficult: 'red', 'not-remembered': 'red' };

export default function Revision() {
  const data = useData();
  const ui = useUI();
  const today = ui.today;
  const due = data.revisions.filter((r) => r.status === 'pending' && r.dueDate <= today).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  const upcoming = data.revisions.filter((r) => r.status === 'pending' && r.dueDate > today && r.dueDate <= addDays(today, 30)).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  const done = data.revisions.filter((r) => r.status === 'done').sort((a, b) => ((a.doneOn ?? '') < (b.doneOn ?? '') ? 1 : -1)).slice(0, 40);
  const cons = useMemo(() => revisionConsistency(data, today), [data, today]);
  const difficult = Object.entries(data.topicProgress).filter(([, p]) => p.difficult).map(([id]) => id);
  const byDate = upcoming.reduce<Record<string, RevisionItem[]>>((a, r) => { (a[r.dueDate] ??= []).push(r); return a; }, {});
  const [bucket, setBucket] = useState<BucketId | undefined>('quant');
  const [topicId, setTopicId] = useState<string | undefined>();
  const [when, setWhen] = useState(today);

  return (
    <div className="page">
      <div className="page-head"><div><h1>Revision</h1><p className="muted">Every completed topic is revised the same day and on days 1, 3, 7, 15 and 30. Weak outcomes bring the topic back sooner.</p></div></div>
      <div className="grid g-stats">
        <Stat testId="rev-due" label="Due now" value={due.length} sub={`${due.filter((r) => r.dueDate < today).length} overdue`} tone={due.length ? 'warn' : 'good'} />
        <Stat label="Done today" value={data.revisions.filter((r) => r.doneOn === today).length} />
        <Stat label="Next 30 days" value={upcoming.length} />
        <Stat label="On-time rate (30 days)" value={pctText(cons.rate)} sub={cons.total ? `${cons.onTime}/${cons.total}` : 'No revisions due yet'} />
        <Stat label="Difficult topics" value={difficult.length} tone={difficult.length ? 'bad' : undefined} />
      </div>
      <Card title="Due now" sub="Record how the revision went">
        {due.length === 0 ? <Empty title="All caught up">Complete a topic to start its revision cycle.</Empty> : (
          <div className="list" data-testid="due-revisions">
            {due.map((r) => (
              <div className="list-item" key={r.id} style={{ flexWrap: 'wrap' }}>
                <div className="grow" style={{ minWidth: 200 }}>
                  <div className="strong small">{topicPath(r.topicId)} {data.topicProgress[r.topicId]?.difficult && <Badge tone="red">Difficult</Badge>}</div>
                  <div className="tiny muted">{revisionLabel(r)} · due {fmtDate(r.dueDate)}{r.dueDate < today ? ' · overdue' : ''}</div>
                </div>
                <div className="btn-group">
                  {(Object.keys(OUTCOME_LABEL) as RevisionOutcome[]).map((o) => (
                    <button key={o} className="btn xs" onClick={() => { recordRevision(r.id, o, today); ui.toast(`${OUTCOME_LABEL[o]}`); }}>{OUTCOME_LABEL[o]}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Upcoming (30 days)">
          {upcoming.length === 0 ? <Empty title="Nothing scheduled" /> : (
            <div className="stack">
              {Object.entries(byDate).map(([d, items]) => (
                <div key={d}>
                  <div className="tiny muted strong">{fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                  {items.map((r) => <div key={r.id} className="small row between"><span className="truncate">{topicPath(r.topicId)}</span><span className="tiny muted nowrap">{revisionLabel(r)}</span></div>)}
                </div>
              ))}
            </div>
          )}
        </Card>
        <div className="stack loose">
          <Card title="Add a revision" sub="Schedule an extra review for any topic">
            <div className="form-grid">
              <BucketSelect value={bucket} onChange={(b) => { setBucket(b); setTopicId(undefined); }} />
              <TopicPicker bucket={bucket} topicId={topicId} onChange={setTopicId} optional={false} />
              <Field label="Date"><input className="input" type="date" value={when} min={today} onChange={(e) => setWhen(e.target.value)} /></Field>
            </div>
            <div className="row end" style={{ marginTop: 10 }}><button className="btn" disabled={!topicId} onClick={() => { addManualRevision(topicId!, when); ui.toast('Revision scheduled'); }}>Schedule</button></div>
          </Card>
          <Card title="Recently revised">
            {done.length === 0 ? <Empty title="No revisions recorded yet" /> : (
              <div className="list">
                {done.map((r) => (
                  <div className="list-item small" key={r.id}>
                    <span className="grow truncate">{topicPath(r.topicId)}</span>
                    <span className="tiny muted nowrap">{fmtDate(r.doneOn!)}</span>
                    <Badge tone={TONE[r.outcome!]}>{OUTCOME_LABEL[r.outcome!]}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
          {difficult.length > 0 && (
            <Card title="Difficult topics" sub="These come back to the queue more often">
              <div className="chip-row">{difficult.map((id) => <span key={id} className="badge red" title={bucketOfTopic(id)}>{topicPath(id)}</span>)}</div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
