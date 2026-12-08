// Owned by plan. "Ask the coach" (docs/product.md §1; prototype: the sheet's "Ask the coach" button): a drawer on every
// workout and meal. The answer streams in; what the user tells it is saved as a note for the plan, and a change it
// proposes shows the engine's answer, applied or refused with the reason. The ui/ Sheet: a bottom sheet on a phone, a side panel on a desktop.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ChangeResult, CoachAsk } from '@stepzero/contracts';
import { Button } from '../../../ui/Button';
import { Chip } from '../../../ui/Chip';
import { Sheet } from '../../../ui/Sheet';
import { errorText } from '../api';
import { askCoach, useCoachHistory } from './api';
import { refusal, SUGGESTIONS } from './format';

interface Live { question: string; answer: string; notes: string[]; changes: ChangeResult[] }

export function CoachButton({ thread, refId, about }: Pick<CoachAsk, 'thread' | 'refId'> & { about: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} aria-haspopup="dialog">Ask the coach</Button>
      {open && <Drawer thread={thread} refId={refId} about={about} onClose={() => setOpen(false)} />}
    </>
  );
}

function Drawer({ thread, refId, about, onClose }: Pick<CoachAsk, 'thread' | 'refId'> & { about: string; onClose: () => void }) {
  const end = useRef<HTMLDivElement>(null), stop = useRef<AbortController | null>(null);
  const qc = useQueryClient();
  const history = useCoachHistory(thread, refId, true);
  const [text, setText] = useState(''), [live, setLive] = useState<Live | null>(null), [error, setError] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const h = history.data, busy = live !== null, unavailable = h?.available === false;
  const remaining = left ?? h?.left ?? null;

  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [h?.messages.length, live?.answer, live?.notes.length, live?.changes.length]);

  const send = async (message: string) => {
    const m = message.trim();
    if (!m || busy || unavailable || remaining === 0) return;
    setError('');
    setText('');
    const state: Live = { question: m, answer: '', notes: [], changes: [] };
    const push = (patch: Partial<Live>) => setLive({ ...Object.assign(state, patch) });
    push({});
    stop.current = new AbortController();
    try {
      await askCoach({ thread, refId, message: m }, (e) => {
        if (e.type === 'text') push({ answer: state.answer + e.text });
        else if (e.type === 'note') push({ notes: [...state.notes, e.text] });
        else if (e.type === 'changes') push({ changes: [...state.changes, ...e.results] });
        else if (e.type === 'done') setLeft(e.left);
        else if (e.type === 'error') setError(e.message);
      }, stop.current.signal);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) { setError(errorText(e)); setText(m); }
    } finally {
      await qc.invalidateQueries({ queryKey: ['plan', 'coach', thread, refId] }); // the saved conversation replaces the live one
      if (state.changes.some((c) => c.applied) || state.notes.length) void qc.invalidateQueries({ queryKey: ['plan'] }); // the plan may have changed
      setLive(null);
    }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); void send(text); };
  const key = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(text); } };

  const form = (
    <form onSubmit={submit} noValidate>
      {error && <p role="alert" className="mb-2 text-sm text-warn">{error}</p>}
      <div className="flex items-end gap-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} maxLength={1000} rows={2} aria-label="Your message" placeholder="Ask or tell the coach…"
          disabled={unavailable || remaining === 0} className="min-h-12 w-full resize-none border border-ink/30 bg-ground p-2.5 text-base disabled:opacity-40" />
        <Button primary type="submit" disabled={busy || !text.trim() || unavailable || remaining === 0}>Send</Button>
      </div>
      {remaining !== null && <p className="mt-2 text-xs text-muted">{remaining === 0 ? "That's all of today's messages. The coach is back tomorrow." : `${remaining} message${remaining === 1 ? '' : 's'} left today`}</p>}
    </form>
  );

  return (
    <Sheet open onClose={onClose} title="Ask the coach" subtitle={about} footer={form}>
      <div role="log" aria-live="polite" aria-label="Conversation" className="space-y-3">
        {history.isError && <p role="alert" className="text-warn">{errorText(history.error)}</p>}
        {unavailable && <p className="border-l-[3px] border-ink bg-surface-2 p-3 text-sm">The coach is switched off on this server. Your plan keeps working: it just can't answer questions here.</p>}
        {h && !h.messages.length && !live && !unavailable && (
          <div>
            <p className="text-sm text-muted">Tell the coach what's going on. It remembers what matters and can adjust your plan.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS[thread].map((s) => <Chip key={s} onClick={() => void send(s)}>{s}</Chip>)}
            </div>
          </div>
        )}
        {h?.messages.map((m) => <Bubble key={m.id} who={m.role}>{m.content}</Bubble>)}
        {live && (
          <>
            <Bubble who="user">{live.question}</Bubble>
            {live.notes.map((n) => <p key={n} className="border-l-[3px] border-ink bg-surface-2 px-3 py-2 text-sm"><b className="label !text-ink">Saved to your plan</b><br />{n}</p>)}
            {live.changes.map((c, i) => (
              <p key={i} className={`border-l-[3px] bg-surface-2 px-3 py-2 text-sm ${c.applied ? 'border-ink' : 'border-warn'}`}>
                <b className={`label ${c.applied ? '!text-ink' : '!text-warn'}`}>{c.applied ? 'Plan changed' : 'Not changed'}</b><br />{c.applied ? c.reason : refusal(c.reason)}
              </p>
            ))}
            {live.answer ? <Bubble who="assistant">{live.answer}</Bubble> : <p className="text-sm text-muted" role="status">The coach is typing…</p>}
          </>
        )}
        <div ref={end} />
      </div>
    </Sheet>
  );
}

function Bubble({ who, children }: { who: 'user' | 'assistant'; children: string }) {
  return (
    <div className={who === 'user' ? 'ml-8 bg-ink px-3 py-2 text-sm text-ground' : 'mr-8 bg-surface-2 px-3 py-2 text-sm'}>
      <span className="sr-only">{who === 'user' ? 'You: ' : 'Coach: '}</span><span className="whitespace-pre-wrap">{children}</span>
    </div>
  );
}
