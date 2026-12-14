import { describe, expect, it } from 'vitest';
import { badgeText, bellLabel, emptyBellMessage, notificationTarget, PREF_ROWS } from './notifications-logic';

describe('badgeText and bellLabel', () => {
  it('hides the badge at 0, shows the number up to 9, then 9+', () => {
    expect([0, -1, 1, 9, 10, 250].map(badgeText)).toEqual(['', '', '1', '9', '9+', '9+']);
  });
  it('says the unread count to screen readers', () => {
    expect(bellLabel(0)).toBe('Notifications');
    expect(bellLabel(3)).toBe('Notifications, 3 unread');
  });
});

describe('notificationTarget', () => {
  it('goes to My friends, on the group of the post when known', () => {
    expect(notificationTarget({ ref: { type: 'post', id: 'p1', groupId: 'g1' } })).toEqual({ path: '/friends', groupId: 'g1' });
    expect(notificationTarget({ ref: { type: 'activity', id: 'e1', groupId: null } })).toEqual({ path: '/friends', groupId: null });
    expect(notificationTarget({ ref: null })).toEqual({ path: '/friends', groupId: null });
  });
});

describe('emptyBellMessage', () => {
  it('explains when everything is turned off, with the prototype wording', () => {
    expect(emptyBellMessage({ done: false, miss: false, social: false, rank: false })).toBe('All notifications are off. Turn them on in My friends.');
  });
  it('is friendly when there is simply nothing yet', () => {
    expect(emptyBellMessage({ done: true, miss: false, social: false, rank: false })).toMatch(/^Nothing yet/);
    expect(emptyBellMessage(undefined)).toMatch(/^Nothing yet/);
  });
});

describe('PREF_ROWS', () => {
  it('lists the four types of the prototype', () => {
    expect(PREF_ROWS.map((r) => r.key)).toEqual(['done', 'miss', 'social', 'rank']);
    expect(PREF_ROWS.find((r) => r.key === 'rank')!.sub).toBe('Sunday at 20:00');
  });
});
