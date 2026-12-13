// Owned by plan. The only file that talks to the Claude API for the in-app "Ask the coach" chat (the team's key, server side
// only: docs/product.md §7). Everything else in the coach works against the CoachLlm interface, so the tests run without a key.
import Anthropic from '@anthropic-ai/sdk';

export interface CoachTurn { role: 'user' | 'assistant'; content: string }
export interface CoachTool { name: string; description: string; input_schema: Anthropic.Tool['input_schema'] }
export interface CoachHandlers {
  /** A piece of the answer, as it is written. */
  text(t: string): void;
  /** Runs a tool the model called; what it returns is what the model reads next. */
  tool(name: string, input: unknown): Promise<string>;
}
/** The system prompt in two parts: `fixed` is the same on every message (cached), `live` is rebuilt each time. */
export interface CoachSystem { fixed: string; live: string }
export type CoachFailure = 'unavailable' | 'busy' | 'failed';
/** Thrown by an LLM: the code says what the user is told. */
export class CoachError extends Error {
  constructor(public readonly code: CoachFailure, message: string) {
    super(message);
  }
}

/** Nest injection token (an abstract class, so the provider can be swapped in tests). */
export abstract class CoachLlm {
  /** Whether a Claude API key is configured. */
  abstract readonly available: boolean;
  abstract chat(i: { system: CoachSystem; history: CoachTurn[]; tools: CoachTool[]; signal: AbortSignal }, on: CoachHandlers): Promise<void>;
}

const MAX_ROUNDS = 3; // answer, one round of tool calls, the answer that explains them

export class ClaudeCoachLlm extends CoachLlm {
  private readonly key = process.env.ANTHROPIC_API_KEY ?? '';
  private readonly model = process.env.COACH_MODEL || 'claude-haiku-5-5';
  private client?: Anthropic;
  /** .env.example ships a dummy key: it counts as "no key". */
  readonly available = this.key.length > 0 && !this.key.includes('dummy');

  async chat(i: { system: CoachSystem; history: CoachTurn[]; tools: CoachTool[]; signal: AbortSignal }, on: CoachHandlers) {
    if (!this.available) throw new CoachError('unavailable', 'The coach is switched off on this server.');
    this.client ??= new Anthropic({ apiKey: this.key, maxRetries: 1 });
    const messages: Anthropic.MessageParam[] = i.history.map((t) => ({ role: t.role, content: t.content }));
    try {
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const stream = this.client.messages.stream(
          {
            model: this.model, max_tokens: 800, tools: i.tools, messages,
            // The coach's rules and the program never change: a breakpoint there is read back on every message of every
            // user of that kind; the user's file follows, then the conversation (cached by the top-level field below).
            system: [{ type: 'text', text: i.system.fixed, cache_control: { type: 'ephemeral' } }, { type: 'text', text: i.system.live }],
            output_config: { effort: 'low' }, // a short chat answer: the cheapest depth of thinking
            cache_control: { type: 'ephemeral' }, // the context and the conversation so far are re-read on every message
          },
          { signal: i.signal },
        );
        stream.on('text', (t) => on.text(t));
        const msg = await stream.finalMessage();
        if (msg.stop_reason === 'refusal') throw new CoachError('failed', "The coach couldn't answer that one.");
        const calls = msg.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
        if (msg.stop_reason !== 'tool_use' || !calls.length) return;
        messages.push({ role: 'assistant', content: msg.content });
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const c of calls) results.push({ type: 'tool_result', tool_use_id: c.id, content: await on.tool(c.name, c.input) });
        messages.push({ role: 'user', content: results }); // all the results of a round in one message
      }
    } catch (e) {
      throw toCoachError(e);
    }
  }
}

/** What the user is told, whatever the SDK threw: never the raw API message (it can name the key or the account). */
export function toCoachError(e: unknown): CoachError {
  if (e instanceof CoachError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new CoachError('unavailable', 'The coach is switched off on this server.');
  if (e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 503))) return new CoachError('busy', 'The coach is busy right now. Try again in a minute.');
  return new CoachError('failed', "The coach couldn't answer. Try again.");
}
