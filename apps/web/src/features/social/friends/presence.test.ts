import { describe, expect, it, vi } from 'vitest';
import { pingIfVisible } from './presence';

describe('pingIfVisible', () => {
  it('sends when the tab is visible', async () => {
    const send = vi.fn(async () => undefined);
    expect(await pingIfVisible('visible', send)).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('does nothing when the tab is hidden', async () => {
    const send = vi.fn(async () => undefined);
    expect(await pingIfVisible('hidden', send)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
  it('swallows a failed request', async () => {
    await expect(pingIfVisible('visible', async () => { throw new Error('offline'); })).resolves.toBe(false);
  });
});
