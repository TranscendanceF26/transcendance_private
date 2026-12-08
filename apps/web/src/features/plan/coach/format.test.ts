import { describe, expect, it } from 'vitest';
import { parseSse, refusal } from './format';

describe('parseSse', () => {
  it('reads whole messages and keeps a half message for the next chunk', () => {
    const a = parseSse('data: {"type":"text","text":"Hel"}\n\ndata: {"type":"text","text":"lo"}\n\ndata: {"type":"do');
    expect(a.events).toEqual([{ type: 'text', text: 'Hel' }, { type: 'text', text: 'lo' }]);
    const b = parseSse(a.rest + 'ne","left":3}\n\n');
    expect(b.events).toEqual([{ type: 'done', left: 3 }]);
    expect(b.rest).toBe('');
  });
  it('skips comments, broken lines and CRLF line ends', () => {
    expect(parseSse(': ping\n\ndata: {oops}\n\ndata: {"type":"done","left":0}\r\n\r\n').events).toEqual([{ type: 'done', left: 0 }]);
    expect(parseSse('data: 12\n\n').events).toEqual([]);
  });
});

describe('refusal', () => {
  it('ends the engine reason like a sentence', () => {
    expect(refusal('Reps stay between 5 and 30')).toBe('Reps stay between 5 and 30.');
    expect(refusal('No.')).toBe('No.');
  });
});
