import { useEffect, useState } from 'react';
import { BUCKET_LABEL } from '../lib/defaults';
import { nextTopic } from '../lib/planner';
import { isTopicComplete } from '../lib/progress';
import { TOPIC_BY_ID, topicPath } from '../lib/syllabusIndex';
import type { VocabKind } from '../lib/types';
import { addVocab, completeTopic, parseBulkVocab } from '../store/actions';
import { useData } from '../store/store';
import { QuestionForm } from './QuestionForm';
import { TopicPicker } from './TopicPicker';
import { Alert, Field, Modal, Tabs } from './ui';
import { useUI } from './UIContext';

/** "Mark complete" from a target card: records real progress instead of flipping a flag. */
export function LogModal() {
  const ui = useUI();
  const data = useData();
  const p = ui.logPreset;
  const [tab, setTab] = useState<'topic' | 'questions' | 'vocab'>('topic');
  const [topicId, setTopicId] = useState<string | undefined>();
  const [kind, setKind] = useState<VocabKind>('vocab');
  const [bulk, setBulk] = useState('');
  const [learned, setLearned] = useState(true);

  useEffect(() => {
    if (!p) return;
    setTab(p.tab ?? (p.bucket === 'english' ? 'vocab' : 'topic'));
    setTopicId(p.topicId ?? nextTopic(data, p.bucket)?.id);
  }, [p]);

  if (!p) return null;
  const isEnglish = p.bucket === 'english';
  const tabs = isEnglish
    ? [{ value: 'vocab' as const, label: 'Vocabulary / idioms / phrasal verbs' }, { value: 'questions' as const, label: 'English PYQs' }]
    : [{ value: 'topic' as const, label: 'Complete a topic' }, { value: 'questions' as const, label: 'Log questions' }];
  const already = topicId ? isTopicComplete(data.topicProgress[topicId]) : false;
  const parsed = parseBulkVocab(bulk, kind);

  return (
    <Modal open onClose={ui.closeLog} title={`Log progress · ${BUCKET_LABEL[p.bucket]}`} wide>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'topic' && (
        <div className="stack">
          <p className="muted small">Marking a topic complete ticks its concept, notes, beginner, intermediate, advanced and PYQ stages, and schedules its spaced revisions.</p>
          <div className="form-grid"><TopicPicker bucket={p.bucket} topicId={topicId} onChange={setTopicId} optional={false} /></div>
          {topicId && <p className="small">{topicPath(topicId)} {TOPIC_BY_ID.get(topicId)?.official ? '' : '· additional subdivision'}</p>}
          {already && <Alert tone="good">This topic is already complete.</Alert>}
          <div className="row end">
            <button className="btn primary" disabled={!topicId || already} data-testid="complete-topic" onClick={() => {
              completeTopic(topicId!);
              ui.toast('Topic completed — revisions scheduled');
              ui.closeLog();
            }}>Mark topic complete</button>
          </div>
        </div>
      )}
      {tab === 'questions' && <QuestionForm key={JSON.stringify(p)} bucket={p.bucket} topicId={p.topicId} attempted={p.attempted} date={p.date} onSaved={ui.closeLog} />}
      {tab === 'vocab' && (
        <div className="stack">
          <div className="form-grid">
            <Field label="Type">
              <select className="select" value={kind} onChange={(e) => setKind(e.target.value as VocabKind)}>
                <option value="vocab">Vocabulary words</option><option value="idiom">Idioms and phrases</option><option value="phrasal">Phrasal verbs</option>
              </select>
            </Field>
          </div>
          <Field label="One per line: term - meaning" hint="Separate the term and meaning with -, : or a tab. Add synonyms, examples and more on the Vocabulary page.">
            <textarea className="textarea" rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Abate - to become less intense\nCandid - truthful and straightforward'} data-testid="bulk-vocab" />
          </Field>
          <label className="check"><input type="checkbox" checked={learned} onChange={(e) => setLearned(e.target.checked)} /> Mark these as learned today</label>
          <div className="row end">
            <button className="btn primary" disabled={!parsed.length} data-testid="bulk-vocab-save" onClick={() => {
              addVocab(parsed.map((v) => ({ ...v, status: learned ? 'learned' : 'new' })));
              ui.toast(`Added ${parsed.length} ${kind === 'vocab' ? 'words' : kind === 'idiom' ? 'idioms' : 'phrasal verbs'}`);
              setBulk('');
              ui.closeLog();
            }}>Add {parsed.length || ''}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
