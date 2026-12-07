import { useMemo, useState } from 'react';
import { BarChart, HBars, LineChart } from '../components/Charts';
import { Alert, Badge, Card, Empty, Field, Modal, NumInput, Seg, Stat, pctText } from '../components/ui';
import { useUI } from '../components/UIContext';
import { MOCK_SECTION_LABEL } from '../lib/defaults';
import { fmtDate } from '../lib/dates';
import {
  blankQuestions, compareWithPrevious, mistakeTypeCounts, mockAccuracy, mockMistakeTopics, mockScore, mockTotals, mockTrend,
  repeatedMistakes, sectionAverages, sectionScore, sectionsFromQuestions, sortMocks, validateSections,
} from '../lib/mock';
import { CHAPTERS, bucketOfChapter } from '../lib/syllabusIndex';
import { MOCK_SECTIONS, type MistakeType, type MockMistake, type MockQuestion, type MockSectionId, type MockTest } from '../lib/types';
import { uid } from '../lib/id';
import { deleteMock, saveMock } from '../store/actions';
import { useData } from '../store/store';

const MISTAKE_LABEL: Record<MistakeType, string> = {
  concept: 'Concept gap', calculation: 'Calculation error', silly: 'Silly mistake', time: 'Ran out of time', guess: 'Wrong guess', 'not-studied': 'Topic not studied',
};
const SECTION_BUCKETS: Record<MockSectionId, string[]> = { reasoning: ['reasoning'], quant: ['quant'], english: ['english'], ga: ['gs', 'staticgk'] };

function TopicSelect({ section, value, onChange }: { section: MockSectionId; value?: string; onChange: (v: string | undefined) => void }) {
  const chapters = useMemo(() => CHAPTERS.filter((c) => SECTION_BUCKETS[section].includes(bucketOfChapter(c))), [section]);
  return (
    <select className="select" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} aria-label="Topic">
      <option value="">— Topic —</option>
      {chapters.map((c) => <optgroup key={c.id} label={c.name}>{c.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>)}
    </select>
  );
}

export default function Mocks() {
  const data = useData();
  const ui = useUI();
  const [editing, setEditing] = useState<MockTest | 'new' | null>(null);
  const mocks = useMemo(() => sortMocks(data.mocks), [data.mocks]);
  const todays = mocks.filter((m) => m.date === ui.today);
  const trend = mockTrend(mocks);
  const secAvg = sectionAverages(mocks);
  const weak = mockMistakeTopics(mocks).slice(0, 8);
  const repeated = repeatedMistakes(mocks).slice(0, 8);
  const types = mistakeTypeCounts(mocks);
  const best = trend.length ? Math.max(...trend.map((t) => t.score)) : null;
  const avg = trend.length ? trend.reduce((a, t) => a + t.score, 0) / trend.length : null;
  const last = mocks[mocks.length - 1];
  const cmp = last ? compareWithPrevious(mocks, last.id) : null;
  const limit = data.settings.targets.mocksPerDay;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Mock Tests</h1><p className="muted">Exactly {limit} full-length Tier I mock per day · {data.settings.mockScheme.questions} questions · {data.settings.mockScheme.marks} marks · {data.settings.mockScheme.minutes} min · −{data.settings.mockScheme.negative} per wrong answer</p></div>
        <button className="btn primary" data-testid="log-mock" onClick={() => setEditing('new')} disabled={todays.length >= limit && !data.settings.allowExtraMock}>{todays.length ? 'Today’s mock logged' : 'Log today’s mock'}</button>
      </div>
      {todays.length > 0
        ? <Alert tone="good">Today’s mock is done: {mockScore(todays[0])}/{todays[0].scheme.marks}. {todays[0].analysed ? 'Analysis saved.' : 'Next: analyse every wrong and skipped question.'}</Alert>
        : <Alert tone="warn">Today’s full-length mock is still pending.</Alert>}
      <div className="grid g-stats">
        <Stat label="Mocks taken" value={mocks.length} />
        <Stat label="Latest score" value={last ? mockScore(last) : '—'} sub={cmp ? `${cmp.scoreDelta >= 0 ? '+' : ''}${cmp.scoreDelta} vs previous` : undefined} tone={cmp ? (cmp.scoreDelta >= 0 ? 'good' : 'bad') : undefined} />
        <Stat label="Average score" value={avg !== null ? avg.toFixed(1) : '—'} />
        <Stat label="Best score" value={best ?? '—'} />
        <Stat label="Latest accuracy" value={pctText(last ? mockAccuracy(last) : null)} />
      </div>

      <div className="grid g2">
        <Card title="Score trend"><LineChart ariaLabel="Mock score trend" points={trend.map((t) => ({ label: `#${t.number}`, value: t.score }))} max={data.settings.mockScheme.marks} format={(v) => v.toFixed(0)} /></Card>
        <Card title="Accuracy trend"><LineChart ariaLabel="Mock accuracy trend" color="var(--green)" points={trend.map((t) => ({ label: `#${t.number}`, value: t.accuracy === null ? null : t.accuracy * 100 }))} max={100} format={(v) => `${v.toFixed(0)}%`} /></Card>
        <Card title="Subject-wise performance" sub="Average section score across all mocks">
          {mocks.length ? (
            <>
              <BarChart ariaLabel="Average section score" bars={MOCK_SECTIONS.map((s) => ({ label: MOCK_SECTION_LABEL[s].split(' ')[0], value: secAvg[s].avgScore }))} max={secAvg.reasoning.max || 50} format={(v) => v.toFixed(0)} />
              <div className="table-wrap"><table className="table"><tbody>
                {MOCK_SECTIONS.map((s) => <tr key={s}><td>{MOCK_SECTION_LABEL[s]}</td><td className="r num">{secAvg[s].avgScore}/{secAvg[s].max}</td><td className="r num">{pctText(secAvg[s].accuracy)}</td></tr>)}
              </tbody></table></div>
            </>
          ) : <Empty title="No mocks yet" />}
        </Card>
        <Card title="Mistake analysis">
          <div className="stack">
            <div><h3 className="small muted" style={{ marginBottom: 6 }}>Weak topics (most mock mistakes)</h3><HBars rows={weak.map((w) => ({ label: w.name, value: w.count, tone: 'amber' as const }))} /></div>
            <div><h3 className="small muted" style={{ marginBottom: 6 }}>Repeated across mocks</h3>{repeated.length ? <div className="chip-row">{repeated.map((r) => <span key={r.topicId} className="badge red">{r.name} · {r.mockCount} mocks</span>)}</div> : <p className="small muted">No repeated mistakes yet.</p>}</div>
            <div><h3 className="small muted" style={{ marginBottom: 6 }}>Mistake types</h3>{Object.keys(types).length ? <HBars rows={Object.entries(types).map(([k, v]) => ({ label: MISTAKE_LABEL[k as MistakeType] ?? k, value: v }))} /> : <p className="small muted">Tag wrong answers with a mistake type to see patterns.</p>}</div>
          </div>
        </Card>
      </div>

      <Card title="All mocks">
        {mocks.length === 0 ? <Empty title="No mocks logged yet">Take today’s full-length mock and log it here.</Empty> : (
          <div className="table-wrap">
            <table className="table" data-testid="mock-table">
              <thead><tr><th>#</th><th>Date</th><th className="r">Score</th><th className="r">Correct</th><th className="r">Wrong</th><th className="r">Skipped</th><th className="r">Accuracy</th>{MOCK_SECTIONS.map((s) => <th key={s} className="r">{MOCK_SECTION_LABEL[s].split(' ')[0]}</th>)}<th className="r">Time</th><th className="r">vs prev</th><th /></tr></thead>
              <tbody>
                {mocks.slice().reverse().map((m) => {
                  const t = mockTotals(m);
                  const c = compareWithPrevious(mocks, m.id);
                  return (
                    <tr key={m.id}>
                      <td>{m.number}</td>
                      <td className="nowrap">{fmtDate(m.date)}<div className="tiny muted">{m.name}</div></td>
                      <td className="r num strong">{mockScore(m)}</td>
                      <td className="r num">{t.correct}</td><td className="r num">{t.incorrect}</td><td className="r num">{t.unattempted}</td>
                      <td className="r num">{pctText(mockAccuracy(m))}</td>
                      {MOCK_SECTIONS.map((s) => <td key={s} className="r num">{sectionScore(m.sections[s], m.scheme)}</td>)}
                      <td className="r num">{m.timeMin}m</td>
                      <td className="r num">{c ? <span style={{ color: c.scoreDelta >= 0 ? 'var(--green)' : 'var(--red)' }}>{c.scoreDelta >= 0 ? '+' : ''}{c.scoreDelta}</span> : '—'}</td>
                      <td className="nowrap"><button className="btn xs" onClick={() => setEditing(m)}>{m.analysed ? 'Open' : 'Analyse'}</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <MockEditor mock={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function MockEditor({ mock, onClose }: { mock: MockTest | null; onClose: () => void }) {
  const data = useData();
  const ui = useUI();
  const scheme = mock?.scheme ?? data.settings.mockScheme;
  const [date, setDate] = useState(mock?.date ?? ui.today);
  const [name, setName] = useState(mock?.name ?? `Full-length mock`);
  const [mode, setMode] = useState<'manual' | 'questionwise'>(mock?.mode ?? 'manual');
  const [sections, setSections] = useState(mock?.sections ?? Object.fromEntries(MOCK_SECTIONS.map((s) => [s, { correct: 0, incorrect: 0, unattempted: scheme.perSection }])) as MockTest['sections']);
  const [questions, setQuestions] = useState<MockQuestion[]>(mock?.questions ?? blankQuestions(scheme));
  const [timeMin, setTimeMin] = useState(mock?.timeMin ?? scheme.minutes);
  const [mistakes, setMistakes] = useState<MockMistake[]>(mock?.mistakes ?? []);
  const [notes, setNotes] = useState(mock?.analysisNotes ?? '');
  const [analysed, setAnalysed] = useState(mock?.analysed ?? false);
  const [err, setErr] = useState<string | null>(null);
  const live = mode === 'questionwise' ? sectionsFromQuestions(questions) : sections;
  const preview = { sections: live, scheme };
  const t = mockTotals(preview);

  const setSec = (s: MockSectionId, k: 'correct' | 'incorrect', v: number) => {
    const next = { ...sections[s], [k]: Math.max(0, v) };
    next.unattempted = scheme.perSection - next.correct - next.incorrect;
    setSections({ ...sections, [s]: next });
  };
  const cycle = (n: number) => setQuestions((qs) => qs.map((q) => q.n === n ? { ...q, status: q.status === 'unattempted' ? 'correct' : q.status === 'correct' ? 'incorrect' : 'unattempted' } : q));
  const save = () => {
    const v = validateSections(live, scheme);
    if (v) { setErr(v); return; }
    const r = saveMock({ id: mock?.id, date, name, mode, sections: live, questions: mode === 'questionwise' ? questions : undefined, timeMin, mistakes, analysisNotes: notes, analysed, scheme });
    if (!r.ok) { setErr(r.error!); return; }
    ui.toast(`Mock saved: ${mockScore(preview)}/${scheme.marks}`);
    onClose();
  };

  return (
    <Modal open onClose={onClose} wide title={mock ? `Mock #${mock.number}` : 'Log full-length mock'} footer={<>
      {mock && <button className="btn danger" onClick={() => { if (confirm('Delete this mock?')) { deleteMock(mock.id); onClose(); } }}>Delete</button>}
      <button className="btn ghost" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={save} data-testid="save-mock">Save mock</button>
    </>}>
      <div className="form-grid">
        <Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} max={ui.today} /></Field>
        <Field label="Name / source"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Time taken (min)"><NumInput value={timeMin} onChange={setTimeMin} /></Field>
      </div>
      <Seg value={mode} onChange={setMode} label="Entry mode" options={[{ value: 'manual', label: 'Section totals' }, { value: 'questionwise', label: 'Question-wise' }]} />
      <div className="grid g-stats">
        <Stat testId="mock-score-preview" label="Score" value={`${mockScore(preview)}`} sub={`out of ${scheme.marks}`} />
        <Stat label="Correct" value={t.correct} tone="good" />
        <Stat label="Incorrect" value={t.incorrect} tone={t.incorrect ? 'bad' : undefined} sub={`−${t.incorrect * scheme.negative} marks`} />
        <Stat label="Unattempted" value={t.unattempted} />
        <Stat label="Accuracy" value={pctText(t.attempted ? t.correct / t.attempted : null)} />
      </div>
      {mode === 'manual' ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Section ({scheme.perSection} Q each)</th><th>Correct</th><th>Incorrect</th><th className="r">Unattempted</th><th className="r">Marks</th></tr></thead>
            <tbody>
              {MOCK_SECTIONS.map((s) => (
                <tr key={s}>
                  <td>{MOCK_SECTION_LABEL[s]}</td>
                  <td style={{ minWidth: 80 }}><NumInput value={sections[s].correct} max={scheme.perSection} onChange={(n) => setSec(s, 'correct', n)} aria-label={`${MOCK_SECTION_LABEL[s]} correct`} /></td>
                  <td style={{ minWidth: 80 }}><NumInput value={sections[s].incorrect} max={scheme.perSection} onChange={(n) => setSec(s, 'incorrect', n)} aria-label={`${MOCK_SECTION_LABEL[s]} incorrect`} /></td>
                  <td className="r num" style={{ color: sections[s].unattempted < 0 ? 'var(--red)' : undefined }}>{sections[s].unattempted}</td>
                  <td className="r num">{sectionScore(sections[s], scheme)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="stack">
          <p className="small muted">Tap a question to cycle: unattempted → correct → wrong. Order: Reasoning 1–{scheme.perSection}, GA, Quant, English.</p>
          {MOCK_SECTIONS.map((s, si) => (
            <div key={s}>
              <div className="small strong" style={{ marginBottom: 4 }}>{MOCK_SECTION_LABEL[s]} <span className="muted num">· {live[s].correct}✓ {live[s].incorrect}✗</span></div>
              <div className="qgrid">
                {questions.slice(si * scheme.perSection, (si + 1) * scheme.perSection).map((q) => (
                  <button key={q.n} type="button" className={`qbtn ${q.status}`} onClick={() => cycle(q.n)} aria-label={`Question ${q.n}: ${q.status}`}>{q.n}</button>
                ))}
              </div>
            </div>
          ))}
          {questions.some((q) => q.status === 'incorrect') && (
            <div className="stack">
              <h3>Tag wrong answers</h3>
              {questions.filter((q) => q.status === 'incorrect').map((q) => (
                <div key={q.n} className="row wrap">
                  <span className="badge red num">Q{q.n}</span>
                  <div className="grow" style={{ minWidth: 180 }}><TopicSelect section={q.section} value={q.topicId} onChange={(v) => setQuestions((qs) => qs.map((x) => x.n === q.n ? { ...x, topicId: v } : x))} /></div>
                  <select className="select" style={{ width: 'auto' }} value={q.mistakeType ?? ''} onChange={(e) => setQuestions((qs) => qs.map((x) => x.n === q.n ? { ...x, mistakeType: (e.target.value || undefined) as MistakeType } : x))} aria-label="Mistake type">
                    <option value="">— Mistake type —</option>{Object.entries(MISTAKE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="stack">
        <div className="row between"><h3>Mistake analysis</h3><button className="btn xs" onClick={() => setMistakes([...mistakes, { id: uid('mm'), section: 'quant', type: 'concept', note: '' }])}>Add mistake</button></div>
        {mistakes.length === 0 && <p className="small muted">Add the questions you got wrong or skipped, with the topic and reason.</p>}
        {mistakes.map((mm, i) => (
          <div key={mm.id} className="row wrap card flat" style={{ padding: 10 }}>
            <select className="select" style={{ width: 'auto' }} value={mm.section} onChange={(e) => setMistakes(mistakes.map((x, j) => j === i ? { ...x, section: e.target.value as MockSectionId, topicId: undefined } : x))} aria-label="Section">
              {MOCK_SECTIONS.map((s) => <option key={s} value={s}>{MOCK_SECTION_LABEL[s]}</option>)}
            </select>
            <div className="grow" style={{ minWidth: 180 }}><TopicSelect section={mm.section} value={mm.topicId} onChange={(v) => setMistakes(mistakes.map((x, j) => j === i ? { ...x, topicId: v } : x))} /></div>
            <select className="select" style={{ width: 'auto' }} value={mm.type} onChange={(e) => setMistakes(mistakes.map((x, j) => j === i ? { ...x, type: e.target.value as MistakeType } : x))} aria-label="Mistake type">
              {Object.entries(MISTAKE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input className="input grow" style={{ minWidth: 160 }} placeholder="Note" value={mm.note} onChange={(e) => setMistakes(mistakes.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} />
            <button className="btn xs ghost" onClick={() => setMistakes(mistakes.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
          </div>
        ))}
        <Field label="Analysis notes"><textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Time management, section order, what to fix before the next mock…" /></Field>
        <label className="check"><input type="checkbox" checked={analysed} onChange={(e) => setAnalysed(e.target.checked)} /> Analysis complete <Badge>counts as today’s mock-analysis task</Badge></label>
      </div>
      {err && <Alert tone="bad">{err}</Alert>}
    </Modal>
  );
}
