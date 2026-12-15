import { describe, expect, it } from 'vitest';
import { isTouchFirstDevice, urlBase64ToUint8Array } from './push';

describe('urlBase64ToUint8Array', () => {
  it('decodes base64url without padding', () => {
    expect([...urlBase64ToUint8Array('AQID')]).toEqual([1, 2, 3]);
    expect([...urlBase64ToUint8Array('AQIDBA')]).toEqual([1, 2, 3, 4]); // needs "==" padding
  });
  it('understands the - and _ of base64url', () => {
    // 0xfb 0xff 0xfe is "+//+" in base64 and "-__-" in base64url
    expect([...urlBase64ToUint8Array('-__-')]).toEqual([0xfb, 0xff, 0xfe]);
  });
  it('decodes a VAPID-sized key to 65 bytes', () => {
    const key = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';
    const bytes = urlBase64ToUint8Array(key);
    expect(bytes).toHaveLength(65);
    expect(bytes[0]).toBe(0x04); // an uncompressed P-256 point
  });
});

describe('isTouchFirstDevice', () => {
  it('is true on a phone or tablet (finger, no hover)', () => {
    const asked: string[] = [];
    expect(isTouchFirstDevice((q) => { asked.push(q); return { matches: true }; })).toBe(true);
    expect(asked).toEqual(['(hover: none) and (pointer: coarse)']);
  });
  it('is false on a computer', () => {
    expect(isTouchFirstDevice(() => ({ matches: false }))).toBe(false);
  });
  it('is false when the browser cannot tell', () => {
    expect(isTouchFirstDevice(undefined)).toBe(false);
  });
});
