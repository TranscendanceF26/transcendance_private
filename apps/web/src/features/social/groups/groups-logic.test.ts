import { describe, expect, it } from 'vitest';
import {
  buildPostForm, dayLine, formatSteps, mealChoices, mealsText, reactionCount,
  stepsPercent, timeAgo, validateGroupMembers, validateGroupName, validatePost,
  validatePostPhoto, workoutAttachment
} from './groups-logic';

describe('group form', () => {
  it('names: 2 to 30 characters, trimmed, prototype wording', () => {
    expect(validateGroupName(' a ')).toBe('Give the group a name (2 characters or more).');
    expect(validateGroupName('42 Crew')).toBe('');
    expect(validateGroupName('x'.repeat(31))).toBe('Group name is too long (30 characters max).');
  });
  it('members: at least one friend, at most 29', () => {
    expect(validateGroupMembers([])).toBe('Pick at least one friend.');
    expect(validateGroupMembers(['a'])).toBe('');
    expect(validateGroupMembers(Array(30).fill('a'))).toBe('A group has 30 members at most.');
  });
});

describe('validatePostPhoto', () => {
  it('accepts jpeg, png, webp up to 4 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) expect(validatePostPhoto({ type, size: 4 * 1024 * 1024 })).toBe('');
  });
  it('refuses other types and big files', () => {
    expect(validatePostPhoto({ type: 'image/gif', size: 10 })).toBe('Use a JPEG, PNG or WebP image.');
    expect(validatePostPhoto({ type: 'image/png', size: 4 * 1024 * 1024 + 1 })).toBe('Image is too large (4 MB max).');
  });
});

describe('validatePost', () => {
  it('needs text, a photo or an attachment', () => {
    expect(validatePost({ text: '  ', hasPhoto: false, attachment: null })).toBe('Write something or add a photo.');
    expect(validatePost({ text: 'hi', hasPhoto: false, attachment: null })).toBe('');
    expect(validatePost({ text: '', hasPhoto: true, attachment: null })).toBe('');
    expect(validatePost({ text: '', hasPhoto: false, attachment: { kind: 'cooked', recipeId: 'a', recipeName: 'b' } })).toBe('');
  });
  it('limits the text to 500 characters', () => {
    expect(validatePost({ text: 'a'.repeat(501), hasPhoto: false, attachment: null })).toBe('A post is 500 characters at most.');
  });
});

describe('attachments from today\'s plan', () => {
  const plan = {
    meals: [{ recipeId: 'fajita', name: 'Fajita skillet', kcal: 700 }, { recipeId: '', name: 'broken' }] as never,
    workout: { name: 'Lower 2', exercises: [{ sets: 4 }, { sets: 3 }, { sets: 3 }] },
  };
  it('lists the meals with an id and a name, and nothing else', () => {
    expect(mealChoices(plan)).toEqual([{ recipeId: 'fajita', recipeName: 'Fajita skillet' }]);
    expect(mealChoices(undefined)).toEqual([]);
  });
  it('summarises the workout as exercises and sets only', () => {
    expect(workoutAttachment(plan)).toEqual({ name: 'Lower 2', stats: ['3 exercises', '10 sets'] });
    expect(workoutAttachment({ workout: { name: 'Solo', exercises: [{ sets: 1 }] } })).toEqual({ name: 'Solo', stats: ['1 exercise', '1 set'] });
  });
  it('gives nothing on a rest day', () => {
    expect(workoutAttachment({ workout: null })).toBeNull();
    expect(workoutAttachment(undefined)).toBeNull();
  });
});

describe('buildPostForm', () => {
  it('sends trimmed text, the photo, and a cooked attachment as plain fields', () => {
    const photo = new File(['x'], 'a.png', { type: 'image/png' });
    const f = buildPostForm({ text: ' hi ', photo, attachment: { kind: 'cooked', recipeId: 'fajita', recipeName: 'Fajita skillet' } });
    expect(f.get('text')).toBe('hi');
    expect((f.get('file') as File).name).toBe('a.png');
    expect(f.get('recipeId')).toBe('fajita');
    expect(f.get('recipeName')).toBe('Fajita skillet');
    expect(f.get('workout')).toBeNull();
  });
  it('sends a workout as JSON and leaves out empty fields', () => {
    const f = buildPostForm({ text: '  ', attachment: { kind: 'workout', workout: { name: 'Lower 2', stats: ['3 exercises'] } } });
    expect(JSON.parse(f.get('workout') as string)).toEqual({ name: 'Lower 2', stats: ['3 exercises'] });
    expect(f.get('text')).toBeNull();
    expect(f.get('file')).toBeNull();
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-12-10T12:00:00Z').getTime();
  const at = (s: number) => new Date(now - s * 1000).toISOString();
  it('speaks in minutes, hours and days', () => {
    expect(timeAgo(at(5), now)).toBe('just now');
    expect(timeAgo(at(120), now)).toBe('2 min ago');
    expect(timeAgo(at(3 * 3600), now)).toBe('3 h ago');
    expect(timeAgo(at(2 * 86400), now)).toBe('2 d ago');
  });
  it('never shows a negative time', () => expect(timeAgo(at(-30), now)).toBe('just now'));
});

describe('Today board helpers', () => {
  it('formats steps', () => {
    expect(formatSteps(8200)).toBe('8.2k');
    expect(formatSteps(13200)).toBe('13.2k');
    expect(formatSteps(950)).toBe('950');
  });
  it('computes the bar width between 0 and 100', () => {
    expect(stepsPercent(5000, 10000)).toBe(50);
    expect(stepsPercent(15000, 10000)).toBe(100);
    expect(stepsPercent(null, 10000)).toBe(0);
    expect(stepsPercent(5000, null)).toBe(0);
    expect(stepsPercent(5000, 0)).toBe(0);
  });
  const day = { workout: { name: 'Lower 2', done: true }, steps: 1, stepsTarget: 2, stepsHit: false, meals: null, streakDays: 4 };
  it('writes the line under a name', () => {
    expect(dayLine({ you: false, shares: true, day })).toBe('✓ Lower 2 · 4-day streak');
    expect(dayLine({ you: false, shares: true, day: { ...day, workout: { name: 'Push', done: false } } })).toBe('Push · 4-day streak');
    expect(dayLine({ you: true, shares: false, day: { ...day, workout: null, streakDays: 0 } })).toBe('Rest day');
  });
  it('says nothing about a workout that a non-sharer did not do (no "rest day" guess)', () => {
    expect(dayLine({ you: false, shares: false, day: { ...day, workout: null } })).toBe('4-day streak');
  });
  it('says "No data yet" without data', () => expect(dayLine({ you: false, shares: true, day: null })).toBe('No data yet'));
  it('writes meals as followed/planned, or a dash', () => {
    expect(mealsText({ meals: { followed: 2, planned: 3 } })).toBe('2/3');
    expect(mealsText({ meals: null })).toBe('–');
    expect(mealsText(null)).toBe('–');
  });
  it('counts cheers and nudges', () => {
    expect(reactionCount(1, false)).toBe('1 cheer');
    expect(reactionCount(3, true)).toBe('3 nudges');
  });
});
