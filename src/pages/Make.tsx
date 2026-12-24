import { useCallback, useEffect, useRef, useState } from 'react';
import { DemoNotice, Workbench } from '../bench/Workbench';
import { useBench } from '../bench/useBench';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { Link } from 'react-router-dom';
import { DERIVATION_MESSAGE, formatMemo } from '../core/protocol';
import { buildExport } from '../core/export';
import { NETWORK, save, shareUrl, txUrl } from '../config';
import { WalletBar } from '../wallet/WalletBar';
import { signTwice } from '../wallet/signature';
import { sealRoot } from '../wallet/chain';
import { messageOf } from '../wallet/errors';
import { announce } from '../live';

export function Make() {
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

  const working = phase === 'forging' || phase === 'pressing';
  const title = working ? (phase === 'forging' ? 'Forging.' : 'Into the press.') : phase === 'ready' ? (sealed ? 'Sealed.' : demo ? 'Three keys, one root.' : 'This is your root.') : address ? 'Sign one message.' : 'Connect your wallet.';
  return (
    <main className="make">
      <Workbench bench={bench}>
        <h1>{title}</h1>
        <div>
          {phase === 'idle' && !address && <>
            <p>SPARE never asks for a seed phrase or a private key. If a site does, leave.</p>
            <WalletBar />
            <button className={noWallet ? undefined : 'plain'} disabled={busy} onClick={tryDemo}>Forge a demo key without a wallet</button>
          </>}

          {phase === 'idle' && address && <>
            <p>It is a message, not a transaction. It gives no access to your funds. Your three keys come from its signature.</p>
            <blockquote>{DERIVATION_MESSAGE}</blockquote>
            <button disabled={busy} onClick={make}>Make my spare key</button>
            <p className="quiet">Your wallet asks twice, to check that you can rebuild your keys later.</p>
            <WalletBar />
          </>}

          {demo && phase !== 'idle' && <DemoNotice />}
          {working && <>
            {!demo && <p>The times below are real. The sparks take longer.</p>}
            <button className="plain" onClick={bench.skip}>Skip the show</button>
          </>}

          {phase === 'ready' && keyring && <>
            {demo && <button onClick={restart}>Now make the real one with your wallet</button>}
            {!demo && !sealed && <>
              <p><strong>This transaction only writes a memo. It cannot move your funds. Fee: ~0.000005 SOL.</strong> Your wallet may add a small priority fee.</p>
              <blockquote data-testid="memo">{formatMemo(keyring.root)}</blockquote>
              <button disabled={busy} onClick={seal}>Seal on Solana</button>
            </>}
            {sealed && <>
              <code className="root" data-testid="root">{keyring.root}</code>
              <p>Your root is on Solana{NETWORK === 'devnet' && ' devnet'}. <a href={txUrl(sent)}>See the transaction</a>, or <Link to="/verify">verify it</Link>.</p>
              <a className="button" href={shareUrl(keyring.root)} target="_blank" rel="noreferrer">Post on X</a>
              <button className="plain" disabled={busy} onClick={image}>Save the image</button>
              <p className="quiet">X cannot attach the image for you. Save it, then add it to your post.</p>
            </>}
            <div className="tools">
              <button className="plain" disabled={busy} onClick={() => act(prove)}>{proofs.length ? 'Prove it again' : 'Prove it'}</button>
              {!demo && <button className="plain" disabled={busy} onClick={download}>Download public keys</button>}
              {!demo && <button className="plain" disabled={busy} onClick={restart}>Forget keys</button>}
            </div>
          </>}

          <p role="status">{status}</p>
          {error && <p role="alert">{error}</p>}
          {error && sent && !sealed && <p><a href={txUrl(sent)}>See the transaction</a></p>}
        </div>
      </Workbench>
    </main>
  );
}
