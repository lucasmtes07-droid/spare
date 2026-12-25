import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { DERIVATION_MESSAGE, memoPayload } from 'spare-keys';
import { DemoNotice, Workbench } from '../bench/Workbench';
import { useBench } from '../bench/useBench';
import { NETWORK, NETWORK_NAME, save, shareUrl, short, txUrl } from '../config';
import { buildExport } from '../core/export';
import { announce } from '../live';
import { useTitle } from '../shell/Shell';
import { WalletBar } from '../wallet/WalletBar';
import { sealRoot } from '../wallet/chain';
import { messageOf } from '../wallet/errors';
import { signTwice } from '../wallet/signature';

/** Around both tools: which one, which network, which wallet. */
export function AppFrame() {
  const { publicKey, connecting, wallet, disconnect } = useWallet(), address = publicKey?.toBase58();
  return (
    <main className="app">
      <div className="appbar">
        <nav aria-label="App"><NavLink to="/app" end>Seal</NavLink><NavLink to="/app/verify">Verify</NavLink></nav>
        <p className={address ? 'state on' : 'state'} data-testid="connection">
          {address ? <>{wallet?.adapter.name} connected <code title={address}>{short(address)}</code></> : connecting ? 'Connecting' : 'No wallet connected'}
        </p>
        <p className="net">Solana {NETWORK_NAME}</p>
        {address && <button className="plain" onClick={() => void disconnect()}>Disconnect</button>}
      </div>
      <Outlet />
    </main>
  );
}

function Step({ n, now, title, summary, children }: { n: number; now: number; title: string; summary?: ReactNode; children?: ReactNode }) {
  const state = n < now ? 'done' : n === now ? 'now' : 'later';
  return (
    <li className={state} aria-current={state === 'now' ? 'step' : undefined}>
      <span className="mark" aria-hidden="true">{n}</span>
      <div><h2>{title}</h2>{state === 'done' && summary && <p>{summary}</p>}{state === 'now' && children}</div>
    </li>
  );
}

export function SealApp() {
  useTitle('Seal a spare key');
  const { connection } = useConnection();
  const { publicKey, signMessage, signTransaction, wallets } = useWallet();
  const noWallet = !wallets.some((w) => w.readyState === 'Installed' || w.readyState === 'Loadable');
  const bench = useBench();
  const { keyring, proofs, forge, prove, phase, scene, reset } = bench;
  const [demo, setDemo] = useState(false);
  const [sealed, setSealed] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  /** Changes with the wallet, so that work started for one wallet never shows up for another. */
  const session = useRef(0);
  const address = publicKey?.toBase58();

  const restart = useCallback(() => {
    session.current++; reset();
    setDemo(false); setSealed(false); setSent(''); setError(''); setStatus(''); setBusy(false);
  }, [reset]);
  useEffect(() => { restart(); }, [address, restart]);

  const act = async (fn: (current: () => boolean) => Promise<void>) => {
    const mine = session.current, current = () => mine === session.current;
    setBusy(true); setError('');
    try { await fn(current); } catch (e) { if (current()) setError(messageOf(e)); }
    finally { if (current()) { setBusy(false); setStatus(''); } }
  };

  const make = () => act(async (current) => {
    if (!publicKey || !signMessage) throw new Error('This wallet cannot sign messages.');
    setStatus('Signature 1 of 2. Approve the message in your wallet.');
    const signature = await signTwice(signMessage, publicKey, () => { if (current()) setStatus('Signature 2 of 2. The same message, to check that your keys can be rebuilt.'); });
    if (!current()) { signature.fill(0); return; }
    setStatus('');
    await bench.run(() => forge(signature));
  });
  const tryDemo = () => act(async () => { setDemo(true); await bench.run(bench.demo); });

  const seal = () => act(async (current) => {
    if (!publicKey || !signTransaction || !keyring) throw new Error('This wallet cannot sign transactions.');
    setStatus('Approve the memo in your wallet.');
    const signature = await sealRoot(connection, publicKey, keyring.root, signTransaction, (s) => { if (current()) { setSent(s); setStatus('Sent. Waiting for Solana to confirm.'); } });
    void announce(signature);
    if (!current()) return;
    setSealed(true); setStatus('');
    await scene.api.current?.seal();
  });

  const download = () => {
    if (!keyring || !address) return;
    save(new Blob([JSON.stringify(buildExport(address, keyring, NETWORK, sealed ? sent : null), null, 2)], { type: 'application/json' }), `spare-${address.slice(0, 6)}.json`);
  };
  const image = () => act(async () => { if (keyring) save(await (await import('../share')).shareCard(keyring.root), `spare-${keyring.root.slice(0, 8)}.png`); });

  const working = phase === 'forging' || phase === 'pressing', ready = phase === 'ready' && keyring;
  const now = sealed ? 4 : ready ? 3 : address || demo ? 2 : 1;
  const Messages = () => <>
    <p role="status">{status}</p>
    {error && <p role="alert">{error}</p>}
    {error && sent && !sealed && <p><a href={txUrl(sent)}>See the transaction</a></p>}
  </>;
  return (
    <Workbench bench={bench}>
      <h1>Seal a spare key</h1>
      <ol className="steps">
        <Step n={1} now={now} title="Connect" summary={demo ? 'Skipped for the demo.' : address && <code>{short(address, 6, 6)}</code>}>
          <p>SPARE never asks for a seed phrase or a private key. If a site does, leave.</p>
          <WalletBar />
          <button className={noWallet ? undefined : 'plain'} disabled={busy} onClick={tryDemo}>Forge a demo key without a wallet</button>
          <Messages />
        </Step>

        <Step n={2} now={now} title="Derive" summary="Three key pairs, in this browser.">
          {working ? <>
            {demo ? <DemoNotice /> : <p>The times shown are real. The sparks take longer.</p>}
            <button className="plain" onClick={bench.skip}>Skip the show</button>
          </> : <>
            <p>Sign one message. It is not a transaction and gives no access to your funds. Your three keys come from its signature.</p>
            <blockquote>{DERIVATION_MESSAGE}</blockquote>
            <button disabled={busy} onClick={make}>Derive my keys</button>
            <p className="quiet">Your wallet asks twice, to check that you can rebuild your keys later.</p>
          </>}
          <Messages />
        </Step>

        <Step n={3} now={now} title="Seal" summary="Confirmed by Solana.">
          {demo ? <>
            <DemoNotice />
            <button onClick={restart}>Now make the real one with your wallet</button>
          </> : keyring && <>
            <p><strong>This transaction only writes a memo. It cannot move your funds. Fee: ~0.000005 SOL.</strong> Your wallet may add a small priority fee.</p>
            <blockquote data-testid="memo">{memoPayload(keyring.root)}</blockquote>
            <button disabled={busy} onClick={seal}>Seal on Solana</button>
          </>}
          <Messages />
        </Step>
      </ol>

      {sealed && keyring && <section className="result" aria-labelledby="sealed">
        <h2 id="sealed">Sealed</h2>
        <dl>
          <div><dt>Root</dt><dd><code data-testid="root">{keyring.root}</code></dd></div>
          <div><dt>Transaction</dt><dd><a href={txUrl(sent)}>{short(sent, 8, 8)} on Solscan</a></dd></div>
          <div><dt>Network</dt><dd>Solana {NETWORK_NAME}</dd></div>
        </dl>
        <button onClick={download}>Export public keys</button>
        <div className="tools">
          <a className="link" href={shareUrl(keyring.root)} target="_blank" rel="noreferrer">Post on X</a>
          <button className="plain" disabled={busy} onClick={image}>Save the image</button>
          <Link className="link" to="/app/verify">Verify it</Link>
        </div>
        <Messages />
      </section>}

      {ready && <div className="tools">
        <button className="plain" disabled={busy} onClick={() => act(prove)}>{proofs.length ? 'Prove it again' : 'Prove it'}</button>
        {!demo && !sealed && <button className="plain" disabled={busy} onClick={download}>Export public keys</button>}
        {!demo && <button className="plain" disabled={busy} onClick={restart}>Forget keys</button>}
      </div>}
    </Workbench>
  );
}
