// Owned by plan. The coach (docs/product.md §1), opened from My data only. ABOUT picks today's workout or one of today's
// meals: each subject is its own thread with its own history. The answer streams in; what the user tells it is saved as a
// note for the plan, and a change it proposes shows the engine's answer, applied or refused with the reason.
// A native <dialog>: a side panel on a desktop, a bottom sheet on a phone; Escape closes it and focus returns to the button.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ChangeResult } from '@stepzero/contracts';
import { errorText } from '../api';
import { askCoach, useCoachHistory } from './api';
import { refusal, SUGGESTIONS, type Subject } from './format';

interface Live { question: string; answer: string; notes: string[]; changes: ChangeResult[] }

const icon = (s: Subject) => (s.thread === 'workout' ? '/quest/icons/icon-dumbbell.svg' : '/quest/icons/icon-mealbox.svg');

/** `context`: the line under the title, e.g. "The Grind · week 3". */
export function CoachDrawer({ subjects, context, onClose }: { subjects: Subject[]; context: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), end = useRef<HTMLDivElement>(null), stop = useRef<AbortController | null>(null);
  const [subject, setSubject] = useState(subjects[0]!);
  const [picking, setPicking] = useState(false);
  const { thread, refId } = subject;
  const qc = useQueryClient();
  const history = useCoachHistory(thread, refId, true);
  const [text, setText] = useState(''), [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState<{ question: string; reason: string } | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const h = history.data, busy = live !== null, unavailable = h?.available === false;
  const remaining = left ?? h?.left ?? null;

  useEffect(() => { ref.current?.showModal(); return () => stop.current?.abort(); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [h?.messages.length, live?.answer, live?.notes.length, live?.changes.length, failed]);

  const pick = (s: Subject) => { setSubject(s); setPicking(false); setFailed(null); setText(''); };
  const send = async (message: string) => {
    const m = message.trim();
    if (!m || busy || unavailable || remaining === 0) return;
    setFailed(null);
    setText('');
    const state: Live = { question: m, answer: '', notes: [], changes: [] };
    const push = (patch: Partial<Live>) => setLive({ ...Object.assign(state, patch) });
    push({});
    stop.current = new AbortController();
    let bad = false;
    try {
      await askCoach({ thread, refId, message: m }, (e) => {
        if (e.type === 'text') push({ answer: state.answer + e.text });
        else if (e.type === 'note') push({ notes: [...state.notes, e.text] });
        else if (e.type === 'changes') push({ changes: [...state.changes, ...e.results] });
        else if (e.type === 'done') setLeft(e.left);
        else if (e.type === 'error') { bad = true; setFailed({ question: m, reason: e.message }); }
      }, stop.current.signal);
    } catch (e) {
      bad = true;
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed({ question: m, reason: errorText(e) });
    } finally {
      // The saved conversation replaces the live one. After a failure the server may be down: don't wait for the refetch (it retries for seconds).
      if (bad) void qc.invalidateQueries({ queryKey: ['plan', 'coach', thread, refId] });
      else await qc.invalidateQueries({ queryKey: ['plan', 'coach', thread, refId] });
      if (state.changes.some((c) => c.applied) || state.notes.length) void qc.invalidateQueries({ queryKey: ['plan'] }); // the plan may have changed
      setLive(null);
    }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); void send(text); };
  const key = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(text); } };
  const listKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setPicking(false); } };
  const empty = h && !h.messages.length && !live && !failed && !unavailable;
  const workout = subjects.filter((s) => s.thread === 'workout'), meals = subjects.filter((s) => s.thread === 'meal');

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="coach-title" className="q-coach">
      <header>
        <img src="/quest/coach/coach.svg" alt="" width={36} height={36} className="coach-icon" />
        <div><h2 id="coach-title">Stepzero Coach</h2><small>{[context, h && `${h.limit} messages a day`].filter(Boolean).join(' · ')}</small></div>
        <button type="button" className="x" aria-label="Close coach" onClick={() => ref.current?.close()}>×</button>
      </header>

      <div className="q-about" onKeyDown={picking ? listKey : undefined}>
        <span className="lab" id="about-lab">ABOUT</span>
        <button type="button" aria-haspopup="listbox" aria-expanded={picking} aria-controls="about-list" aria-describedby="about-lab"
          disabled={busy || subjects.length < 2} onClick={() => setPicking(!picking)}>
          <img src={icon(subject)} alt="" width={28} height={28} className="q-ticon" />
          <div><b>{subject.title}</b><small>{subject.sub}{subjects.length > 1 ? ' · tap to switch' : ''}</small></div>
          {subjects.length > 1 && <span className="car" aria-hidden>{picking ? '▲' : '▼'}</span>}
        </button>
        {picking && (
          <ul role="listbox" id="about-list" aria-label="What to talk about">
            {workout.length > 0 && <li className="hd" role="presentation">TODAY'S WORKOUT</li>}
            {workout.map((s) => <Option key={s.refId} s={s} on={s.refId === refId} onPick={pick} />)}
            {meals.length > 0 && <li className="hd" role="presentation">TODAY'S MEALS</li>}
            {meals.map((s) => <Option key={s.refId} s={s} on={s.refId === refId} onPick={pick} />)}
          </ul>
        )}
      </div>

      <div role="log" aria-live="polite" aria-label="Conversation" className="log">
        {history.isError && <p role="alert" className="msg sys err"><b>NO HISTORY</b>{errorText(history.error)}</p>}
        {history.isPending && <p className="typing" role="status">Loading the conversation…</p>}
        {unavailable && <p className="msg sys"><b>COACH OFF</b>The coach is switched off on this server. Your plan keeps working: it just can't answer questions here.</p>}
        {empty && (
          <>
            <p className="hint">Tell the coach what's going on with <b>{subject.title}</b>. It remembers what matters and can adjust your plan.</p>
            <div className="chips">
              {SUGGESTIONS[thread].map((s) => <button key={s} type="button" className="q-btn" disabled={remaining === 0} onClick={() => void send(s)}>{s}</button>)}
            </div>
          </>
        )}
        {h?.messages.map((m) => <Msg key={m.id} who={m.role}>{m.content}</Msg>)}
        {live && (
          <>
            <Msg who="user">{live.question}</Msg>
            {live.notes.map((n) => <p key={n} className="msg sys"><b>SAVED TO YOUR PLAN</b>{n}</p>)}
            {live.changes.map((c, i) => (
              <p key={i} className={c.applied ? 'msg sys' : 'msg sys err'}><b>{c.applied ? 'PLAN CHANGED' : 'NOT CHANGED'}</b>{c.applied ? c.reason : refusal(c.reason)}</p>
            ))}
            {live.answer ? <Msg who="assistant">{live.answer}</Msg> : <p className="typing" role="status">The coach is typing…</p>}
          </>
        )}
        {failed && !live && (
          <>
            <Msg who="user">{failed.question}</Msg>
            <div role="alert" className="msg sys err">
              <b>NO ANSWER</b>The coach could not answer. Your message is kept.{failed.reason ? ` ${failed.reason}` : ''}
              <br /><button type="button" className="q-btn" onClick={() => void send(failed.question)}>Try again</button>
            </div>
          </>
        )}
        {remaining === 0 && h && <p className="msg sys"><b>TODAY'S LIMIT</b>That's all of today's {h.limit} messages. The coach is back tomorrow. Your plan keeps working.</p>}
        <div ref={end} />
      </div>

      <form onSubmit={submit} noValidate>
        <div className="row">
          <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} maxLength={1000} rows={2} aria-label="Your message" placeholder="Ask or tell the coach…"
            disabled={unavailable || remaining === 0} />
          <button type="submit" className="q-btn q-primary" disabled={busy || !text.trim() || unavailable || remaining === 0}>Send</button>
        </div>
        {remaining !== null && (
          <p className={remaining === 0 ? 'count zero' : 'count'}>
            {remaining === 0 ? 'No messages left today.' : <><b>{remaining}</b> message{remaining === 1 ? '' : 's'} left today</>}
          </p>
        )}
      </form>
    </dialog>
  );
}

function Option({ s, on, onPick }: { s: Subject; on: boolean; onPick: (s: Subject) => void }) {
  return (
    <li role="presentation">
      <button type="button" role="option" aria-selected={on} onClick={() => onPick(s)}>
        <img src={icon(s)} alt="" width={28} height={28} className="q-ticon" />
        <div><b>{s.title}</b><small>{s.sub}</small></div>
        {on && <span className="car" aria-hidden>✓</span>}
      </button>
    </li>
  );
}

function Msg({ who, children }: { who: 'user' | 'assistant'; children: string }) {
  return (
    <div className={who === 'user' ? 'msg me' : 'msg coach'}>
      <span className="sr-only">{who === 'user' ? 'You: ' : 'Coach: '}</span>{children}
    </div>
  );
}
