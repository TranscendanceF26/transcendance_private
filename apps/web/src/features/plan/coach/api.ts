// Owned by plan. The coach chat from the web app: the history (React Query) and the streamed answer (fetch + SSE).
import { useQuery } from '@tanstack/react-query';
import type { CoachAsk, CoachEvent, CoachHistory } from '@stepzero/contracts';
import { api, ApiError } from '../../../app/api';
import { parseSse } from './format';

export const useCoachHistory = (thread: CoachAsk['thread'], refId: string, enabled: boolean) =>
  useQuery({
    queryKey: ['plan', 'coach', thread, refId], enabled,
    queryFn: () => api<CoachHistory>(`/plan/coach?thread=${thread}&ref=${encodeURIComponent(refId)}`),
  });

/**
 * Sends a message and calls `on` for every event as it arrives. Rejects with an ApiError for what is refused before the
 * stream opens (the daily limit, an answer still running, a thread that doesn't exist); a problem during the answer arrives
 * as an `error` event instead.
 */
export async function askCoach(ask: CoachAsk, on: (e: CoachEvent) => void, signal: AbortSignal): Promise<void> {
  const res = await fetch('/api/plan/coach', { method: 'POST', credentials: 'include', signal, headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify(ask) });
  if (!res.ok || !res.body) {
    // A proxy answers a server that is down with plain text ("Bad Gateway"): say it as a sentence.
    if (res.status >= 500) throw new ApiError(res.status, JSON.stringify({ message: "The coach couldn't be reached. Try again in a moment." }));
    throw new ApiError(res.status, (await res.text()) || res.statusText);
  }
  const reader = res.body.getReader(), decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const r = parseSse((buffer += decoder.decode(value, { stream: true })));
    buffer = r.rest;
    r.events.forEach(on);
  }
}
