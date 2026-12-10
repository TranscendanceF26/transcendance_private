// Owned by platform. The layout shared by the Privacy Policy and the Terms of Service (prototype: #v-privacy, #v-terms).
import { PageTitle } from '../../ui/PageTitle';

export interface LegalSection {
  title: string;
  body: string;
}

export const LEGAL_UPDATED = '10 December 2026';

export function LegalPage({ title, word, sections }: { title: string; word: string; sections: LegalSection[] }) {
  return (
    <article className="max-w-3xl">
      <PageTitle title={title} word={word} />
      <p className="text-sm text-muted">Last updated {LEGAL_UPDATED}. Written for the 42 Transcendence project.</p>
      {sections.map((s) => (
        <section key={s.title} className="mt-6">
          <h2 className="display text-xl">{s.title}</h2>
          <p className="mt-2 leading-relaxed text-ink/85">{s.body}</p>
        </section>
      ))}
    </article>
  );
}
