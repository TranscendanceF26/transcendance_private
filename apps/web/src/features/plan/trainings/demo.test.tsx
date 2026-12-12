import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { clipKind, demoCues, mss, Thumb } from './Demo';
import { cueOf, cuesOf, figure, guide, patternOf, tempoAt, TEMPO } from './figure';

describe('animated figure', () => {
  it('maps the three exercises with no clip to a movement', () => {
    expect(patternOf('Incline dumbbell curl')).toBe('curl');
    expect(patternOf('Cable crunch')).toBe('crunch');
    expect(patternOf('Reverse crunch')).toBe('crunch');
  });
  it('maps other names, and falls back to a squat', () => {
    expect(patternOf('Bulgarian split squat')).toBe('lunge');
    expect(patternOf('Neutral lat pulldown')).toBe('pull');
    expect(patternOf('Something new')).toBe('squat');
  });
  it('walks the tempo: phase 1, pause, phase 2, pause, then the next rep', () => {
    const [l1, d1, l2] = TEMPO.curl;
    expect(tempoAt('curl', 0)).toMatchObject({ t: 0, lab: l1, rep: 1 });
    expect(tempoAt('curl', d1 + 0.1)).toMatchObject({ t: 1, lab: 'Pause' });
    expect(tempoAt('curl', d1 + 0.5).lab).toBe(l2);
    expect(tempoAt('curl', 4.3).rep).toBe(2);
  });
  it('lights the setup cue on pauses and the phase cue while moving', () => {
    expect(cueOf('curl', 'Pause')).toBe(0);
    expect(cueOf('curl', 'Curl')).toBe(1);
    expect(cueOf('curl', 'Lower slowly')).toBe(2);
  });
  it('draws the working muscle in red only in the full view, and an arrow while moving', () => {
    expect(figure('curl', 0.5, '#fff', true)).toContain('#ff6b5b');
    expect(figure('curl', 0.5)).not.toContain('#ff6b5b');
    expect(guide('curl', 0.5, 'Curl')).toContain('<polygon');
    expect(guide('curl', 1, 'Pause')).not.toContain('<polygon');
  });
});

describe('demo player', () => {
  it('labels the four AI clips, every other clip is real', () => {
    expect(clipKind('/video/wall-sit.mp4')).toBe('AI CLIP');
    expect(clipKind('/video/hack-squat.mp4')).toBe('REAL CLIP');
  });
  it('formats the clip time', () => expect(mss(9.4)).toBe('0:09'));
  it("puts the exercise's own cue before the movement's cues", () => {
    const ex = { name: 'Cable crunch', muscle: 'Abs', cue: 'Ribs to hips', videoUrl: null };
    expect(demoCues(ex)).toEqual({ cues: ['Ribs to hips', ...cuesOf('crunch')], offset: 1 });
    expect(demoCues({ ...ex, cue: null }).offset).toBe(0);
  });
  it('a thumb shows the clip, or a still of the figure when there is none', () => {
    const ex = { name: 'Cable crunch', muscle: 'Abs', cue: null, videoUrl: null };
    expect(renderToString(<Thumb ex={ex} onOpen={() => {}} />)).toMatch(/q-thumb[\s\S]*<svg[\s\S]*polyline/);
    expect(renderToString(<Thumb ex={{ ...ex, videoUrl: '/video/x.mp4' }} onOpen={() => {}} />)).toContain('<video');
  });
});
