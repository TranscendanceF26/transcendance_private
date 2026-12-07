// Owned by plan. Temporary body for pages not built yet.
export function Placeholder({ owner, spec }: { owner: string; spec: string }) {
  return (
    <div className="flex gap-4 border border-line bg-surface-2 p-4 text-sm">
      <b className="label shrink-0 pt-0.5">To build</b>
      <p>Owner: {owner}. Spec: {spec} in <code>docs/prototype/</code>.</p>
    </div>
  );
}
