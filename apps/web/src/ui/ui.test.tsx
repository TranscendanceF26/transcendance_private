// Owned by plan. The ui/ components, rendered to markup (no DOM in this app's tests): the roles, states and labels that
// assistive tech and the other pillars depend on.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { Tiles } from './controls';
import { Field, Input } from './Field';
import { TabPanel, Tabs } from './Tabs';
import { ToastProvider } from './Toast';
import { Toggle } from './Toggle';
import { WeekStrip } from './WeekStrip';

const html = (el: React.ReactElement) => renderToString(el);

describe('ui', () => {
  it('Button is a button that never submits by accident, and the main one is white', () => {
    expect(html(<Button>Go</Button>)).toContain('type="button"');
    expect(html(<Button primary>Go</Button>)).toContain('bg-ink');
    expect(html(<Button type="submit">Go</Button>)).toContain('type="submit"');
  });

  it('Chip is a toggle button when it has a click, a plain tag when not', () => {
    expect(html(<Chip on onClick={() => {}}>Sick</Chip>)).toMatch(/<button[^>]*aria-pressed="true"/);
    expect(html(<Chip onClick={() => {}}>Sick</Chip>)).not.toContain('aria-pressed');
    expect(html(<Chip>New</Chip>)).toMatch(/^<span/);
  });

  it('Card renders the tag asked for, with an edge when asked', () => {
    expect(html(<Card as="section" edge="warn">x</Card>)).toMatch(/^<section[^>]*border-warn/);
  });

  it('Toggle is a switch that says whether it is on', () => {
    expect(html(<Toggle checked onChange={() => {}}>Table view</Toggle>)).toMatch(/role="switch"[^>]*aria-checked="true"/);
    expect(html(<Toggle checked={false} onChange={() => {}}>Table view</Toggle>)).toContain('aria-checked="false"');
  });

  it('Field ties the label, the hint and the error to the input', () => {
    const out = html(<Field label="Weight" hint="In kg" error="Enter a number">{(a) => <Input {...a} />}</Field>);
    const id = /for="([^"]+)"/.exec(out)![1]!;
    expect(out).toContain(`id="${id}"`);
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain(`aria-describedby="${id}-err"`);
    expect(out).toContain('role="alert"');
    expect(out).not.toContain('In kg'); // the error replaces the hint
    expect(html(<Field label="Weight" hint="In kg">{(a) => <Input {...a} />}</Field>)).toContain('In kg');
  });

  it('Tabs: one tab stop, the selected one, each pointing at its panel', () => {
    const tabs = [{ value: 'a' as const, label: 'A' }, { value: 'b' as const, label: 'B' }];
    const out = html(<><Tabs id="t" label="Sections" tabs={tabs} value="b" onChange={() => {}} /><TabPanel id="t" value="a" active="b">panel-A-text</TabPanel><TabPanel id="t" value="b" active="b">panel-B-text</TabPanel></>);
    expect(out).toContain('role="tablist"');
    expect(out).toMatch(/id="t-tab-b"[^>]*aria-selected="true"[^>]*aria-controls="t-panel-b"[^>]*tabindex="0"/);
    expect(out).toMatch(/id="t-tab-a"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
    expect(out).toContain("panel-B-text");
    expect(out).not.toContain("panel-A-text"); // the hidden panel renders nothing
  });

  it('WeekStrip marks the selected day and today, and labels every day', () => {
    const days = [{ date: '2026-12-07', weekday: 'Mon', label: 'Mon 7: rest day', mark: '' }, { date: '2026-12-08', weekday: 'Tue', label: 'Tue 8: Lower 1', dots: ['done', 'open'] as ('done' | 'open')[] }];
    const out = html(<WeekStrip label="Week" days={days} value="2026-12-08" today="2026-12-07" onPick={() => {}} />);
    expect(out).toContain('aria-label="Week"');
    expect(out).toMatch(/aria-pressed="true"[^>]*aria-label="Tue 8: Lower 1"/);
    expect(out).toMatch(/aria-current="date"[^>]*aria-label="Mon 7: rest day"/);
    expect(out).toContain('<b class="display text-lg leading-none">8</b>');
  });

  it('Tiles are toggle buttons in the onboarding skin, the none tile first', () => {
    const out = html(<Tiles options={[{ value: 'a', title: 'A' }, { value: 'b', title: 'B' }]} isOn={(v) => v === 'b'} onPick={() => {}} none={{ label: 'None', on: false, onPick: () => {} }} />);
    expect(out).toMatch(/^<div class="tiles"><button type="button" class="tile skip" aria-pressed="false">None/);
    expect(out).toMatch(/class="tile" aria-pressed="true"><span>B/);
  });

  it('Toast puts a polite live region on the page', () => {
    expect(html(<ToastProvider>page</ToastProvider>)).toMatch(/role="status"[^>]*aria-live="polite"/);
  });
});
