import { useEffect, useState } from 'react';
import { NETWORK_NAME, REPO_URL, SITE, short, txUrl } from '../config';
import { ago, useLive } from '../live';
import { useTitle } from '../shell/Shell';

type Probe = { ok: true; ms: number; height: number } | { ok: false } | null;

/** Asks the chain for its height through the same relay as the app, and times the answer. */
function useRpc(): Probe {
  const [probe, setProbe] = useState<Probe>(null);
  useEffect(() => {
    let alive = true, timer = 0;
    const check = async () => {
      if (!document.hidden) {
        const start = performance.now();
        const next: Probe = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"getBlockHeight"}', signal: AbortSignal.timeout(10_000) })
          .then(async (r) => { const { result } = await r.json(); return typeof result === 'number' ? { ok: true as const, ms: performance.now() - start, height: result } : { ok: false as const }; })
          .catch(() => ({ ok: false as const }));
        if (alive) setProbe(next);
      }
      if (alive) timer = window.setTimeout(check, 15_000);
    };
    void check();
    return () => { alive = false; clearTimeout(timer); };
  }, []);
  return probe;
}

export function Status() {
  useTitle('Status');
  const rpc = useRpc(), live = useLive();
  const feed = live && live !== 'down' ? live : null, counted = feed?.count ?? null, last = feed?.latest[0];
  const missing = live === null ? 'Checking' : live === 'down' ? 'The feed did not answer' : 'Not available: no database is connected to this deployment';
  return (
    <main className="page status">
      <h1>Status</h1>
      <p className="lead">Measured from your browser, now.</p>
      <dl>
        <div><dt>Network</dt><dd>Solana {NETWORK_NAME}</dd></div>
        <div><dt>RPC</dt><dd role="status" data-testid="rpc">{rpc === null ? 'Checking' : rpc.ok ? <><b className="up">Answering</b> in {Math.round(rpc.ms)} ms, at block {rpc.height.toLocaleString('en')}</> : <b className="down">Not answering</b>}</dd></div>
        <div><dt>Last seal</dt><dd>{counted === null ? missing : last ? <><a href={txUrl(last.signature)}>{ago(last.time)}</a>, by <code>{short(last.wallet)}</code></> : 'None yet'}</dd></div>
        <div><dt>Wallets with a seal</dt><dd>{counted === null ? missing : counted.toLocaleString('en')}</dd></div>
        <div><dt>Site version</dt><dd>{SITE.siteVersion}{SITE.commit && <>, commit {REPO_URL ? <a href={`${REPO_URL}/commit/${SITE.commit}`}><code>{SITE.commit}</code></a> : <code>{SITE.commit}</code>}</>}</dd></div>
        <div><dt>Built</dt><dd><time dateTime={SITE.built}>{new Date(SITE.built).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' })} UTC</time></dd></div>
        <div><dt>Package</dt><dd>spare-keys {SITE.packageVersion}</dd></div>
      </dl>
      <p className="quiet">The RPC check repeats every 15 seconds while this page is open. We keep no history of it.</p>
    </main>
  );
}
