// Owned by plan (ui/ = the design system). Grainy title band with the huge outlined word behind (§2b).
export function PageTitle({ title, word }: { title: string; word: string }) {
  return (
    <div className="relative mb-6 overflow-hidden border border-line bg-surface px-5 py-8">
      <span aria-hidden className="display pointer-events-none absolute -right-2 -top-4 select-none text-8xl text-transparent [-webkit-text-stroke:1px_var(--color-line)]">{word}</span>
      <h1 className="display relative text-3xl">{title}</h1>
    </div>
  );
}
