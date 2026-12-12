// Owned by plan. On every Quest Mode page the art runs down under the shell's footer, so a page never ends on a black band.
// This measures the footer and gives its height to the shell as --foot-h; quest.css pulls the footer up over the art by that much.
import { useEffect, type RefObject } from 'react';

export function useFooterOnArt(page: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const main = page.current?.closest('main'), shell = main?.parentElement, foot = main?.nextElementSibling;
    if (!shell || !(foot instanceof HTMLElement) || foot.tagName !== 'FOOTER') return;
    const set = () => shell.style.setProperty('--foot-h', `${foot.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(foot);
    return () => { ro.disconnect(); shell.style.removeProperty('--foot-h'); };
  }, [page]);
}
