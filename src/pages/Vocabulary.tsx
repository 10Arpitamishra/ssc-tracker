import { useMemo, useState } from 'react';
import { Alert, Badge, Bar, Card, Empty, Field, Modal, NumInput, Stat, Tabs, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { SYLLABUS } from '../data/syllabus';
import { fmtDate } from '../lib/dates';
import { computeDay, pct } from '../lib/targets';
import type { Difficulty, VocabItem, VocabKind, WordStatus } from '../lib/types';
import { addEnglishPyq, addVocab, deleteQuestionLog, deleteVocab, parseBulkVocab, setVocabStatus, updateVocab } from '../store/actions';
import { useData } from '../store/store';

type Tab = VocabKind | 'pyq';
const KIND_LABEL: Record<VocabKind, { one: string; many: string }> = {
  vocab: { one: 'Word', many: 'Vocabulary' },
  idiom: { one: 'Idiom', many: 'Idioms & phrases' },
  phrasal: { one: 'Phrasal verb', many: 'Phrasal verbs' },
};
const STATUS: { value: WordStatus; label: string; tone?: 'green' | 'amber' | 'red' }[] = [
  { value: 'learned', label: 'Learned', tone: 'green' },
  { value: 'difficult', label: 'Difficult', tone: 'red' },
  { value: 'revision', label: 'Needs revision', tone: 'amber' },
];

export default function Vocabulary() {
  const data = useData();
  const ui = useUI();
  const [tab, setTab] = useState<Tab>('vocab');
  const p = computeDay(data, ui.today);
  const today = { vocab: p.english.vocab, idiom: p.english.idioms, phrasal: p.english.phrasal };
  return (
    <div className="page">
      <div className="page-head"><div><h1>Vocabulary</h1><p className="muted">English trackers: 25 words, 25 idioms, 25 phrasal verbs and 100 PYQs every day.</p></div></div>
      <div className="grid g-stats">
        <Stat testId="vocab-today" label="Words today" value={`${p.english.vocab.done}/${p.english.vocab.target}`} />
        <Stat label="Idioms today" value={`${p.english.idioms.done}/${p.english.idioms.target}`} />
        <Stat label="Phrasal verbs today" value={`${p.english.phrasal.done}/${p.english.phrasal.target}`} />
        <Stat label="PYQs today" value={`${p.english.pyq.done}/${p.english.pyq.target}`} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'vocab', label: 'Vocabulary' }, { value: 'idiom', label: 'Idioms' }, { value: 'phrasal', label: 'Phrasal verbs' }, { value: 'pyq', label: 'English PYQs' },
      ]} />
      {tab === 'pyq' ? <PyqTracker /> : <WordTracker kind={tab} today={today[tab]} />}
    </div>
  );
}

function WordTracker({ kind, today }: { kind: VocabKind; today: { done: number; target: number } }) {
  const data = useData();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<WordStatus | ''>('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulk, setBulk] = useState('');
  const [edit, setEdit] = useState<VocabItem | null>(null);
  const empty = { term: '', meaning: '', synonyms: '', antonyms: '', example: '', difficulty: 'medium' as Difficulty };
  const [f, setF] = useState(empty);
  const items = useMemo(() => data.vocab.filter((v) => v.kind === kind), [data.vocab, kind]);
  const shown = items.filter((v) => (!status || v.status === status) && (!q || `${v.term} ${v.meaning}`.toLowerCase().includes(q.toLowerCase()))).slice(0, 300);
  const L = KIND_LABEL[kind];
  const counts = { total: items.length, learned: items.filter((v) => v.status === 'learned').length, difficult: items.filter((v) => v.status === 'difficult').length, revision: items.filter((v) => v.status === 'revision').length };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.term.trim()) return;
    addVocab([{ kind, term: f.term.trim(), meaning: f.meaning.trim(), synonyms: f.synonyms || undefined, antonyms: f.antonyms || undefined, example: f.example || undefined, difficulty: f.difficulty, status: 'learned' }]);
    setF(empty);
    ui.toast(`${L.one} added and marked learned`);
  };

  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <div className="stack loose">
        <Card title={`Today: ${today.done}/${today.target}`} sub="Counts items you mark learned, difficult or needing revision today">
          <Bar value={pct(today)} />
          <div className="chip-row" style={{ marginTop: 10 }}>
            <span className="chip">Total {counts.total}</span><span className="chip">Learned {counts.learned}</span><span className="chip">Difficult {counts.difficult}</span><span className="chip">Needs revision {counts.revision}</span>
          </div>
        </Card>
        <Card title={`Add ${L.one.toLowerCase()}`} actions={<button className="btn sm" onClick={() => setBulkOpen(true)}>Bulk add</button>}>
          <form className="stack" onSubmit={add} data-testid={`add-${kind}`}>
            <div className="form-grid">
              <Field label={L.one}><input className="input" value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} required aria-label={L.one} /></Field>
              <Field label="Meaning"><input className="input" value={f.meaning} onChange={(e) => setF({ ...f, meaning: e.target.value })} /></Field>
              {kind === 'vocab' && <Field label="Synonyms"><input className="input" value={f.synonyms} onChange={(e) => setF({ ...f, synonyms: e.target.value })} /></Field>}
              {kind === 'vocab' && <Field label="Antonyms"><input className="input" value={f.antonyms} onChange={(e) => setF({ ...f, antonyms: e.target.value })} /></Field>}
              {kind === 'vocab' && (
                <Field label="Difficulty">
                  <select className="select" value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value as Difficulty })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
                </Field>
              )}
            </div>
            <Field label="Example sentence"><input className="input" value={f.example} onChange={(e) => setF({ ...f, example: e.target.value })} /></Field>
            <div className="row end"><button className="btn primary" type="submit">Add as learned</button></div>
          </form>
        </Card>
      </div>
      <Card title={L.many} actions={
        <div className="row wrap">
          <input className="input" style={{ width: 160 }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value as WordStatus | '')} aria-label="Filter by status">
            <option value="">All</option><option value="new">Not marked</option><option value="learned">Learned</option><option value="difficult">Difficult</option><option value="revision">Needs revision</option>
          </select>
        </div>
      }>
        {shown.length === 0 ? <Empty title="Nothing here yet">Add items with the form or bulk add.</Empty> : (
          <div className="list">
            {shown.map((v) => (
              <div className="list-item" key={v.id} style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="grow" style={{ minWidth: 180 }}>
                  <div className="strong">{v.term} {v.difficulty === 'hard' && <Badge tone="red">hard</Badge>}</div>
                  {v.meaning && <div className="small">{v.meaning}</div>}
                  {(v.synonyms || v.antonyms) && <div className="tiny muted">{v.synonyms && `Syn: ${v.synonyms}`}{v.synonyms && v.antonyms && ' · '}{v.antonyms && `Ant: ${v.antonyms}`}</div>}
                  {v.example && <div className="tiny muted" style={{ fontStyle: 'italic' }}>“{v.example}”</div>}
                  <div className="tiny faint">Added {fmtDate(v.addedOn)}{v.studiedOn ? ` · studied ${fmtDate(v.studiedOn)}` : ''}</div>
                </div>
                <div className="btn-group">
                  {STATUS.map((s) => (
                    <button key={s.value} className={`btn xs ${v.status === s.value ? (s.tone === 'green' ? 'green' : 'dark') : ''}`} aria-pressed={v.status === s.value} onClick={() => setVocabStatus(v.id, s.value, ui.today)}>{s.label}</button>
                  ))}
                  <button className="btn xs ghost" onClick={() => setEdit(v)} aria-label="Edit">Edit</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title={`Bulk add ${L.many.toLowerCase()}`} footer={<>
        <button className="btn ghost" onClick={() => setBulkOpen(false)}>Cancel</button>
        <button className="btn primary" disabled={!bulk.trim()} onClick={() => {
          const rows = parseBulkVocab(bulk, kind).map((r) => ({ ...r, status: 'learned' as WordStatus }));
          addVocab(rows);
          ui.toast(`Added ${rows.length}`);
          setBulk(''); setBulkOpen(false);
        }}>Add {parseBulkVocab(bulk, kind).length || ''} as learned</button>
      </>}>
        <Field label="One per line: term - meaning"><textarea className="textarea" rows={10} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={kind === 'idiom' ? 'A bolt from the blue - a complete surprise' : kind === 'phrasal' ? 'Call off - cancel' : 'Abate - become less intense'} /></Field>
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={`Edit ${L.one.toLowerCase()}`} footer={<>
        <button className="btn danger" onClick={() => { if (edit && confirm('Delete this item?')) { deleteVocab(edit.id); setEdit(null); } }}>Delete</button>
        <button className="btn primary" onClick={() => { if (edit) { updateVocab(edit.id, edit); setEdit(null); } }}>Save</button>
      </>}>
        {edit && (
          <div className="form-grid">
            <Field label={L.one}><input className="input" value={edit.term} onChange={(e) => setEdit({ ...edit, term: e.target.value })} /></Field>
            <Field label="Meaning"><input className="input" value={edit.meaning} onChange={(e) => setEdit({ ...edit, meaning: e.target.value })} /></Field>
            {kind === 'vocab' && <Field label="Synonyms"><input className="input" value={edit.synonyms ?? ''} onChange={(e) => setEdit({ ...edit, synonyms: e.target.value })} /></Field>}
            {kind === 'vocab' && <Field label="Antonyms"><input className="input" value={edit.antonyms ?? ''} onChange={(e) => setEdit({ ...edit, antonyms: e.target.value })} /></Field>}
            <Field label="Example"><input className="input" value={edit.example ?? ''} onChange={(e) => setEdit({ ...edit, example: e.target.value })} /></Field>
            {kind === 'vocab' && <Field label="Difficulty"><select className="select" value={edit.difficulty ?? 'medium'} onChange={(e) => setEdit({ ...edit, difficulty: e.target.value as Difficulty })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></Field>}
          </div>
        )}
      </Modal>
    </div>
  );
}

function PyqTracker() {
  const data = useData();
  const ui = useUI();
  const chapters = SYLLABUS.find((s) => s.id === 'english')!.chapters;
  const [f, setF] = useState({ chapter: chapters[1].name, question: '', correctAnswer: '', studentAnswer: '', timeSec: 30 });
  const [err, setErr] = useState('');
  const items = data.englishPyq.slice().reverse();
  const correct = data.englishPyq.filter((i) => i.isCorrect).length;
  const avgTime = data.englishPyq.length ? data.englishPyq.reduce((a, i) => a + i.timeSec, 0) / data.englishPyq.length : 0;
  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <Card title="Log a PYQ" sub="Each question counts toward today’s 100 English PYQs. For a batch, use “Mark complete” on the English target or the Question Tracker.">
        <form className="stack" onSubmit={(e) => {
          e.preventDefault();
          if (!f.question.trim() || !f.correctAnswer.trim() || !f.studentAnswer.trim()) { setErr('Fill in the question, correct answer and your answer.'); return; }
          addEnglishPyq({ chapter: f.chapter, question: f.question.trim(), correctAnswer: f.correctAnswer.trim(), studentAnswer: f.studentAnswer.trim(), timeSec: f.timeSec });
          ui.toast(f.studentAnswer.trim().toLowerCase() === f.correctAnswer.trim().toLowerCase() ? 'Correct — logged' : 'Incorrect — logged for review');
          setF({ ...f, question: '', correctAnswer: '', studentAnswer: '' });
          setErr('');
        }}>
          <Field label="Chapter"><select className="select" value={f.chapter} onChange={(e) => setF({ ...f, chapter: e.target.value })}>{chapters.map((c) => <option key={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Question"><textarea className="textarea" rows={3} value={f.question} onChange={(e) => setF({ ...f, question: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="Correct answer"><input className="input" value={f.correctAnswer} onChange={(e) => setF({ ...f, correctAnswer: e.target.value })} placeholder="e.g. B or the word" /></Field>
            <Field label="Your answer"><input className="input" value={f.studentAnswer} onChange={(e) => setF({ ...f, studentAnswer: e.target.value })} /></Field>
            <Field label="Time taken (sec)"><NumInput value={f.timeSec} onChange={(n) => setF({ ...f, timeSec: n })} /></Field>
          </div>
          {err && <Alert tone="bad">{err}</Alert>}
          <div className="row end"><button className="btn primary" type="submit">Save PYQ</button></div>
        </form>
      </Card>
      <Card title="PYQ log" sub={`${data.englishPyq.length} questions · accuracy ${pctText(data.englishPyq.length ? correct / data.englishPyq.length : null)} · avg ${Math.round(avgTime)}s`}>
        {items.length === 0 ? <Empty title="No individual PYQs logged" /> : (
          <div className="list">
            {items.slice(0, 100).map((i) => (
              <div className="list-item" key={i.id} style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <div className="small">{i.question}</div>
                  <div className="tiny muted">{i.chapter} · {fmtDate(i.date)} · {i.timeSec}s · correct: {i.correctAnswer}{!i.isCorrect && ` · yours: ${i.studentAnswer}`}</div>
                </div>
                <Badge tone={i.isCorrect ? 'green' : 'red'}>{i.isCorrect ? 'Correct' : 'Wrong'}</Badge>
                <button className="btn xs ghost" aria-label="Delete" onClick={() => { if (confirm('Delete this PYQ?')) deleteQuestionLog(i.logId); }}>✕</button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
