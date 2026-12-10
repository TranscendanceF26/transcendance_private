// Owned by platform. The legal pages the subject requires: real text, linked in the footer, nothing left to build.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PRIVACY, PrivacyPage } from './PrivacyPage';
import { TERMS, TermsPage } from './TermsPage';

describe('legal pages', () => {
  it('cover what a GDPR privacy policy must say', () => {
    const titles = PRIVACY.map((s) => s.title);
    for (const t of ['Who we are', 'What we collect', 'Why', 'Retention', 'Your rights', 'Security']) expect(titles).toContain(t);
  });

  it('have real text and unique headings', () => {
    for (const page of [PRIVACY, TERMS]) {
      expect(new Set(page.map((s) => s.title)).size).toBe(page.length);
      for (const s of page) expect(s.body.length).toBeGreaterThan(40);
    }
  });

  it('say first that the plan is not medical advice', () => {
    expect(TERMS[0]?.title).toBe('Not medical advice');
  });

  it('render a heading per section and no placeholder', () => {
    for (const [Page, sections, title] of [[PrivacyPage, PRIVACY, 'Privacy Policy'], [TermsPage, TERMS, 'Terms of Service']] as const) {
      const html = renderToString(<Page />);
      expect(html).toContain(`<h1`);
      expect(html).toContain(title);
      expect(html.match(/<h2/g)?.length).toBe(sections.length);
      expect(html).not.toContain('To build');
    }
  });
});
