// Owned by crew. DEV STUBS of other pillars' Settings sections, so the page can be built and reviewed alone
// (CLAUDE.md §1: "write a stub on your side that returns the prototype's sample data").
//   plan:     "Your plan" (weight, meals per day, weekly food budget) and "What the coach remembers"
//   platform: "Your data" (download, delete, redo onboarding)
// Nothing here is saved or sent anywhere. settings-sections.ts uses them only in dev and only while the real section is not registered.
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../../ui/Button';

const field = 'w-full border border-line bg-ground px-3 py-3 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none';
const label = 'mb-1 block text-xs uppercase tracking-wider text-ink/60';
const note = 'mt-3 text-xs text-ink/50';

export function DataStub() {
  const [showExport, setShowExport] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <div>
      <p className="text-sm text-ink/60">Health data is only used to build your plan. Download it or delete everything at any time.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => setShowExport((v) => !v)}>Download my data</Button>
        <Button className="border-red-400 text-red-400" onClick={() => setConfirming(true)}>Delete my account</Button>
        <Link to="/onboarding" className="inline-flex min-h-12 items-center justify-center px-5 text-sm font-bold uppercase tracking-wide underline">Redo onboarding</Link>
      </div>

      {showExport && <pre className="mt-3 max-h-60 overflow-auto border border-line p-3 text-xs">{JSON.stringify({}, null, 2)}</pre>}

      {confirming && (
        <div className="mt-4 border border-red-400 p-4">
          <h3 className="display text-lg">Delete your account?</h3>
          <p className="mt-2 text-sm">All your logs, plans, chats and profile will be erased within 30 days, backups included. This can&apos;t be undone. We&apos;ll email you a confirmation.</p>
          <label htmlFor="del-c" className={`${label} mt-3`}>Type DELETE to confirm</label>
          <input id="del-c" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={field} />
          <div className="mt-3 flex justify-end gap-2">
            <Button onClick={() => { setConfirming(false); setTyped(''); }}>Cancel</Button>
            <Button className="border-red-400 text-red-400" disabled={typed !== 'DELETE'} onClick={() => setMsg('Preview only: nothing was deleted.')}>Delete</Button>
          </div>
        </div>
      )}
      <div role="status" className="mt-3 min-h-5 text-sm text-ink/60">{msg}</div>
      <p className={note}>Preview: this section belongs to the platform pillar and does nothing yet.</p>
    </div>
  );
}
