// Owned by crew. "Share my missed targets with my groups": off = friends only see what you did.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSharing, setSharing } from '../groups/groups-api';

export function SharingBox() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['sharing'], queryFn: getSharing });
  const save = useMutation({
    mutationFn: setSharing,
    onSuccess: (v) => {
      qc.setQueryData(['sharing'], v);
      void qc.invalidateQueries({ queryKey: ['board'] });
      void qc.invalidateQueries({ queryKey: ['feed'] });
    },
  });
  return (
    <section className="q-board" aria-labelledby="sh-title">
      <span className="q-kicker">What the crew sees</span>
      <h2 id="sh-title">Privacy</h2>
      <label className="mt-3 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block">Share my missed targets with my groups</span>
          <span className="block text-sm text-ink/60">Off: friends only see what you did, and you are not in the ranking for them.</span>
        </span>
        <input type="checkbox" className="mt-1 h-5 w-5" checked={!!q.data?.shareMisses} disabled={q.isPending || save.isPending} onChange={(e) => save.mutate(e.target.checked)} />
      </label>
      {(q.isError || save.isError) && <p role="alert" className="mt-2 text-sm text-red-400">Could not save. Try again.</p>}
    </section>
  );
}
