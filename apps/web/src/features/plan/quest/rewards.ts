// Owned by plan. Small rewards, ported from the reference's anim.js: sparks that burst from an element, a pop on a quest's
// new "Done" state, and "today was celebrated" kept in localStorage so the day-complete cheer plays once a day.
// DOM helpers, no React. With reduced motion they do nothing (the toasts and states still say it).

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** n sparks flying out of the element's centre (Web Animations API, removed when done). */
export function sparkle(el: Element | null | undefined, n = 10) {
  if (!el || !el.isConnected || reducedMotion()) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'g-spark';
    s.setAttribute('aria-hidden', 'true');
    s.style.left = `${cx}px`;
    s.style.top = `${cy}px`;
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = 26 + Math.random() * 34;
    s.animate(
      [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d - 14}px)) scale(.3)`, opacity: 0 }],
      { duration: 520 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' },
    ).onfinish = () => s.remove();
  }
}

/** The quest row's "Done" pops and sparkles. */
export function popState(row: Element | null | undefined) {
  const el = row?.querySelector('.q-state.good');
  if (!el || reducedMotion()) return;
  el.classList.remove('g-pop');
  void (el as HTMLElement).offsetWidth; // restart the animation
  el.classList.add('g-pop');
  sparkle(el, 9);
}

export const celebratedKey = (date: string) => `sz-celebrated:${date}`;
export function wasCelebrated(date: string): boolean {
  try { return localStorage.getItem(celebratedKey(date)) === '1'; } catch { return false; }
}
export function markCelebrated(date: string) {
  try { localStorage.setItem(celebratedKey(date), '1'); } catch { /* private mode: it may play again */ }
}
