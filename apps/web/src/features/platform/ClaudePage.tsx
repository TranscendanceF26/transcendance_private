// Owned by platform. "Use with Claude" (prototype #v-claude): add the Stepzero connector (MCP server at /mcp) to the
// Claude app, Claude Code or another client, sign in once with OAuth, then ask. Lists and disconnects connected apps.
// In Quest Mode (Fable's reference): the signal outpost of the current world, each part a board.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../ui/Button';
import { QuestRoom } from '../../ui/QuestRoom';
import { TabPanel, Tabs } from '../../ui/Tabs';
import { claudeCodeCommand, clientConfig, connectorUrl, disconnect, isLocal, listConnections, status } from './claude/connector';

type Client = 'app' | 'code' | 'json';
const CLIENTS: { value: Client; label: string }[] = [
  { value: 'app', label: 'Claude app' },
  { value: 'code', label: 'Claude Code' },
  { value: 'json', label: 'Other clients' },
];

export const ASKS = [
  'Plan my meals for next week.',
  'Review my week and adapt my plan.',
  "What's my workout today?",
  'What do I cook tonight?',
  'Am I progressing?',
  'I skipped leg day, my knee hurt.',
];

export const WHO: { what: string; who: string; when: string; maths: boolean }[] = [
  { what: 'Grams in every meal', who: 'Stepzero', when: 'Every night, from your weight trend, steps and what you ate', maths: true },
  { what: 'Sets, reps and loads', who: 'Stepzero', when: 'After each workout: more reps, then more weight; lighter after a bad week', maths: true },
  { what: 'Daily step target', who: 'Stepzero', when: 'Every night, so you still hit the weekly total', maths: true },
  { what: "Next week's meals", who: 'Your Claude, or the free quick plan', when: 'When you ask', maths: false },
  { what: 'Weekly review: what went wrong and what to change', who: 'Your Claude', when: 'When you ask, e.g. on Sunday', maths: false },
];

const CONNECTIONS = ['platform', 'connections'];

function CopyRow({ text, block }: { text: string; block?: boolean }) {
  const [said, setSaid] = useState('');
  const copy = () => navigator.clipboard.writeText(text).then(() => setSaid('Copied.'), () => setSaid('Select it and copy it by hand.'));
  return (
    <div className="mt-3">
      {block ? <pre className="overflow-x-auto border border-line bg-ground p-3 text-sm">{text}</pre> : <code className="block break-all border border-line bg-ground p-3 text-sm">{text}</code>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button primary onClick={() => void copy()}>Copy</Button>
        <span role="status" className="text-sm text-muted">{said}</span>
      </div>
    </div>
  );
}

function Connections() {
  const qc = useQueryClient();
  const apps = useQuery({ queryKey: CONNECTIONS, queryFn: listConnections });
  const remove = useMutation({ mutationFn: disconnect, onSuccess: () => qc.invalidateQueries({ queryKey: CONNECTIONS }) });
  if (apps.isPending) return <p className="text-sm text-muted">Loading…</p>;
  if (apps.isError) return <p role="alert" className="text-sm text-warn">Couldn&apos;t load your connected apps. Reload the page to try again.</p>;
  return (
    <>
      <p className="text-sm"><span aria-hidden className={`mr-2 inline-block size-2 rounded-full ${apps.data.length ? 'bg-ink' : 'bg-muted'}`} />{status(apps.data)}</p>
      {apps.data.length > 0 && (
        <ul className="mt-3 divide-y divide-line border border-line">
          {apps.data.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <span>{a.app} <span className="text-muted">· connected {new Date(a.connectedAt).toLocaleDateString('en-GB')}</span></span>
              <Button disabled={remove.isPending} onClick={() => remove.mutate(a.id)} aria-label={`Disconnect ${a.app}`}>Disconnect</Button>
            </li>
          ))}
        </ul>
      )}
      {remove.isError && <p role="alert" className="mt-2 text-sm text-warn">Couldn&apos;t disconnect it. Try again.</p>}
    </>
  );
}

export function ClaudePage({ origin = typeof window === 'undefined' ? '' : window.location.origin }: { origin?: string }) {
  const [client, setClient] = useState<Client>('app');
  const url = connectorUrl(origin);
  return (
    <QuestRoom place="Signal outpost" title="Use with Claude" tag="Bring your Stepzero plan into a separate Claude conversation.">
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="q-board">
          <span className="q-kicker">Connector</span>
          <h2>Add Stepzero</h2>
          <p className="mt-2 text-sm text-muted">Ask Claude for your workout, tonight&apos;s recipe or your progress. It reads your plan and logs, and every change it proposes is checked by Stepzero before it is saved.</p>
          <div className="mt-4">
            <Tabs id="claude-client" label="Your Claude client" tabs={CLIENTS} value={client} onChange={setClient} />
            <TabPanel id="claude-client" value="app" active={client}>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
                <li>Copy the connector address.</li>
                <li>In Claude, open <b>Settings → Connectors</b> and choose <b>Add custom connector</b>. Paste the address and name it Stepzero.</li>
                <li>Click <b>Connect</b>, then sign in to Stepzero and allow access.</li>
              </ol>
              <CopyRow text={url} />
              {isLocal(url) && <p className="mt-3 border-l-[3px] border-warn pl-3 text-sm">The Claude app connects from the internet, so it can&apos;t reach Stepzero on this computer. Use Claude Code here, or put Stepzero at a public https address.</p>}
              <a className="mt-3 inline-block text-sm underline hover:text-ink" href="https://claude.ai/settings/connectors" target="_blank" rel="noopener noreferrer">Open Claude settings</a>
            </TabPanel>
            <TabPanel id="claude-client" value="code" active={client}>
              <p className="mt-4 text-sm text-muted">Run this in your terminal, then type <code>/mcp</code> in Claude Code and choose Stepzero to sign in.</p>
              <CopyRow text={claudeCodeCommand(url)} />
              {isLocal(url) && <p className="mt-3 text-sm text-muted">On this computer Stepzero uses a self-signed certificate. Trust it first: <code>docker compose cp nginx:/etc/nginx/certs/cert.pem stepzero.pem</code>, then start Claude Code with <code>NODE_EXTRA_CA_CERTS=stepzero.pem claude</code>.</p>}
            </TabPanel>
            <TabPanel id="claude-client" value="json" active={client}>
              <p className="mt-4 text-sm text-muted">Add this to your client&apos;s MCP configuration. It asks you to sign in to Stepzero the first time.</p>
              <CopyRow text={clientConfig(url)} block />
            </TabPanel>
          </div>
        </section>
        <section className="q-board">
          <span className="q-kicker">Try the flow</span>
          <h2>Ask about your plan</h2>
          <ul className="mt-3 space-y-2">
            {ASKS.map((a) => <li key={a} className="border border-[#a77558] bg-[#3d272c] px-3 py-2.5 text-sm font-semibold">{a}</li>)}
          </ul>
          <h3 className="mt-6 text-xs font-bold uppercase tracking-wide text-muted">Connected apps</h3>
          <div className="mt-2"><Connections /></div>
        </section>
      </div>
      <section className="q-board mt-5">
        <span className="q-kicker">Cost model</span>
        <h2>Who does what</h2>
        <p className="mt-2 text-sm text-muted">The maths runs in Stepzero for free. Anything that needs judgement runs in your Claude, on your subscription.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="border-b border-line text-xs uppercase tracking-wide text-muted"><th className="py-2 pr-3">What</th><th className="py-2 pr-3">Who</th><th className="py-2 pr-3">When</th><th className="py-2">Cost to Stepzero</th></tr></thead>
            <tbody>
              {WHO.map((w) => (
                <tr key={w.what} className="border-b border-line">
                  <td className="py-2 pr-3">{w.what}</td><td className="py-2 pr-3">{w.who}</td><td className="py-2 pr-3 text-muted">{w.when}</td><td className="py-2">{w.maths ? '€0 · maths' : '€0 · your Claude'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">Claude decides what to change. Stepzero checks every number before saving: never under your safe calorie minimum, never an exercise that loads an injured area.</p>
      </section>
    </QuestRoom>
  );
}
