import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BucketSelect, TopicPicker } from '../components/TopicPicker';
import { Card, Empty, Field } from '../components/ui';
import { useUI } from '../components/UIContext';
import { BUCKET_LABEL } from '../lib/defaults';
import { bucketOfTopic, topicPath } from '../lib/syllabusIndex';
import type { BucketId, Note } from '../lib/types';
import { deleteNote, saveNote, setStage } from '../store/actions';
import { useData } from '../store/store';

export default function Notes() {
  const data = useData();
  const ui = useUI();
  const [params] = useSearchParams();
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<Partial<Note> & { title: string; body: string }>({ title: '', body: '' });
  const [markStage, setMarkStage] = useState(true);
  useEffect(() => {
    const t = params.get('topic');
    if (t) setDraft({ title: topicPath(t), body: '', topicId: t, bucket: bucketOfTopic(t) });
  }, [params]);
  const notes = data.notes.filter((n) => !q || `${n.title} ${n.body} ${topicPath(n.topicId)}`.toLowerCase().includes(q.toLowerCase()));

  const save = () => {
    if (!draft.title.trim() && !draft.body.trim()) return;
    saveNote({ ...draft, title: draft.title.trim() || 'Untitled note' });
    if (draft.topicId && markStage) setStage(draft.topicId, 'notes', true, ui.today);
    ui.toast('Note saved');
    setDraft({ title: '', body: '' });
  };

  return (
    <div className="page">
      <div className="page-head"><div><h1>Notes</h1><p className="muted">Short notes, formulas and tricks, linked to syllabus topics.</p></div></div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title={draft.id ? 'Edit note' : 'New note'}>
          <div className="stack">
            <Field label="Title"><input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <div className="form-grid">
              <BucketSelect allowNone value={draft.bucket} onChange={(b) => setDraft({ ...draft, bucket: b as BucketId | undefined, topicId: undefined })} />
              <TopicPicker bucket={draft.bucket} topicId={draft.topicId} onChange={(t) => setDraft({ ...draft, topicId: t })} />
            </div>
            <Field label="Note"><textarea className="textarea" rows={10} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} placeholder="Formulas, shortcuts, key facts…" /></Field>
            {draft.topicId && <label className="check small"><input type="checkbox" checked={markStage} onChange={(e) => setMarkStage(e.target.checked)} /> Tick the “Notes” stage for this topic</label>}
            <div className="row end">
              {draft.id && <button className="btn ghost" onClick={() => setDraft({ title: '', body: '' })}>New note</button>}
              <button className="btn primary" onClick={save}>Save note</button>
            </div>
          </div>
        </Card>
        <Card title={`All notes (${data.notes.length})`} actions={<input className="input" style={{ width: 180 }} placeholder="Search notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" />}>
          {notes.length === 0 ? <Empty title="No notes yet" /> : (
            <div className="list">
              {notes.map((n) => (
                <div className="list-item" key={n.id} style={{ alignItems: 'flex-start' }}>
                  <div className="grow">
                    <div className="strong small">{n.title}</div>
                    <div className="tiny muted">{n.bucket ? BUCKET_LABEL[n.bucket] : 'General'}{n.topicId ? ` · ${topicPath(n.topicId)}` : ''} · {new Date(n.updatedAt).toLocaleDateString('en-IN')}</div>
                    <div className="small" style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{n.body.length > 280 ? n.body.slice(0, 280) + '…' : n.body}</div>
                  </div>
                  <div className="btn-group">
                    <button className="btn xs" onClick={() => setDraft(n)}>Edit</button>
                    <button className="btn xs ghost" onClick={() => { if (confirm('Delete this note?')) deleteNote(n.id); }} aria-label="Delete note">✕</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
