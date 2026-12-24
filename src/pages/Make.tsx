import { useCallback, useEffect, useRef, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { Link } from 'react-router-dom';
import { DERIVATION_MESSAGE, SCHEME_IDS, SCHEMES, formatMemo } from '../core/protocol';
import { buildExport } from '../core/export';
import { NETWORK, save, short, shareUrl, txUrl } from '../config';
import { WalletBar } from '../wallet/WalletBar';
import { useKeyring } from '../wallet/useKeyring';
import { signTwice } from '../wallet/signature';
import { sealRoot } from '../wallet/chain';
import { messageOf } from '../wallet/errors';
import { announce } from '../live';
import type { Forge } from '../scene/forge';

type Phase = 'start' | 'forging' | 'ready' | 'sealed';

export function Make() {
  const { connection } = useConnection();
  const { publicKey, signMessage, signTransaction } = useWallet();
  const { keyring, timings, proofs, forge, prove, forget } = useKeyring();
  const [phase, setPhase] = useState<Phase>('start');
  const [poured, setPoured] = useState(0);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Forge | null>(null);
  /** Changes with the wallet, so that work started for one wallet never shows up for another. */
  const session = useRef(0);
  const address = publicKey?.toBase58();

  useEffect(() => {
    let gone = false;
    import('../scene/forge').then(async ({ openForge }) => {
      if (gone || !canvas.current) return;
      const f = await openForge(canvas.current);
      if (gone) f.dispose(); else scene.current = f;
    }).catch(() => {}); // No WebGL: every step still works, without the show.
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, []);

  const restart = useCallback(() => {
    session.current++; forget(); scene.current?.reset();
    setPhase('start'); setPoured(0); setSent(''); setError(''); setStatus(''); setBusy(false);
  }, [forget]);
  useEffect(() => { restart(); }, [address, restart]);

  const act = async (fn: (current: () => boolean) => Promise<void>) => {
    const mine = session.current, current = () => mine === session.current;
    setBusy(true); setError('');
    try { await fn(current); } catch (e) { if (current()) { setError(messageOf(e)); setPhase((p) => (p === 'forging' ? 'start' : p)); } }
    finally { if (current()) { setBusy(false); setStatus(''); } }
  };

  const make = () => act(async (current) => {
    if (!publicKey || !signMessage) throw new Error('This wallet cannot sign messages.');
    setStatus('Signature 1 of 2. Approve the message in your wallet.');
    const signature = await signTwice(signMessage, publicKey, () => { if (current()) setStatus('Signature 2 of 2. The same message, to check that your keys can be rebuilt.'); });
    if (!current()) { signature.fill(0); return; }
    setStatus(''); setPhase('forging');
    const { root } = await forge(signature);
    const s = scene.current;
    s?.reset();
    for (let i = 0; i < 3; i++) { await s?.pour(i); if (!current()) return; setPoured(i + 1); }
    await s?.merge(root, () => {});
    if (current()) setPhase('ready');
  });

  const seal = () => act(async (current) => {
    if (!publicKey || !signTransaction || !keyring) throw new Error('This wallet cannot sign transactions.');
    setStatus('Approve the memo in your wallet.');
    const signature = await sealRoot(connection, publicKey, keyring.root, signTransaction, (s) => { if (current()) { setSent(s); setStatus('Sent. Waiting for Solana to confirm.'); } });
    void announce(signature);
    if (!current()) return;
    setPhase('sealed'); setStatus('');
    await scene.current?.seal();
  });

  const download = () => {
    if (!keyring || !address) return;
    save(new Blob([JSON.stringify(buildExport(address, keyring, NETWORK, phase === 'sealed' ? sent : null), null, 2)], { type: 'application/json' }), `spare-${address.slice(0, 6)}.json`);
  };
  const image = () => act(async () => { if (keyring) save(await (await import('../share')).shareCard(keyring.root), `spare-${keyring.root.slice(0, 8)}.png`); });

  const title = { start: address ? 'Sign one message.' : 'Connect your wallet.', forging: 'Forging.', ready: 'This is your root.', sealed: 'Sealed.' }[phase];
  return (
    <main className="workshop">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="bench">
        <h1>{title}</h1>

        {phase === 'start' && !address && <>
          <p>SPARE never asks for a seed phrase or a private key. If a site does, leave.</p>
          <WalletBar />
        </>}

        {phase === 'start' && address && <>
          <p>It is a message, not a transaction. It gives no access to your funds. Your three keys come from its signature.</p>
          <blockquote>{DERIVATION_MESSAGE}</blockquote>
          <button disabled={busy} onClick={make}>Make my spare key</button>
          <p className="quiet">Your wallet asks twice, to check that you can rebuild your keys later.</p>
          <WalletBar />
        </>}

        {phase === 'forging' && <>
          <ol className="pours">{SCHEME_IDS.map((id, i) => (
            <li key={id} className={i < poured ? 'done' : i === poured ? 'now' : ''}>{SCHEMES[id].label}<code>{timings[id] === undefined ? '' : `${timings[id].toFixed(0)} ms`}</code></li>
          ))}</ol>
          <p className="quiet">The times are real. The sparks take longer.</p>
          <button className="plain" onClick={() => scene.current?.skip()}>Skip the show</button>
        </>}

        {(phase === 'ready' || phase === 'sealed') && keyring && <>
          {phase === 'ready' && <>
            <p><strong>This transaction only writes a memo. It cannot move your funds. Fee: ~0.000005 SOL.</strong> Your wallet may add a small priority fee.</p>
            <blockquote data-testid="memo">{formatMemo(keyring.root)}</blockquote>
            <button disabled={busy} onClick={seal}>Seal on Solana</button>
          </>}
          {phase === 'sealed' && <>
            <code className="root" data-testid="root">{keyring.root}</code>
            <p>Your root is on Solana{NETWORK === 'devnet' && ' devnet'}. <a href={txUrl(sent)}>See the transaction</a>, or <Link to="/verify">verify it</Link>.</p>
            <a className="button" href={shareUrl(keyring.root)} target="_blank" rel="noreferrer">Post on X</a>
            <button className="plain" disabled={busy} onClick={image}>Save the image</button>
            <p className="quiet">X cannot attach the image for you. Save it, then add it to your post.</p>
          </>}
          <div className="tools">
            <button className="plain" disabled={busy} onClick={() => act(prove)}>Prove it</button>
            <button className="plain" disabled={busy} onClick={download}>Download public keys</button>
            <button className="plain" disabled={busy} onClick={restart}>Forget keys</button>
          </div>
          {proofs.length > 0 && <div className="proof">
            <p>Each key signs the random challenge <code>{short(proofs[0].challenge)}</code>, then the signature is checked.</p>
            <table>
              <thead><tr><th>Key</th><th>Sign</th><th>Verify</th><th>Size</th><th>Result</th></tr></thead>
              <tbody>{proofs.map((p) => (
                <tr key={p.id}><td>{SCHEMES[p.id].label.replace('-SHA2', '')}</td><td>{p.signMs.toFixed(0)} ms</td><td>{p.verifyMs.toFixed(1)} ms</td><td>{p.signatureBytes.toLocaleString('en')} B</td>
                  <td>{p.valid && p.tamperedRejected ? 'Valid' : 'Failed'}</td></tr>
              ))}</tbody>
            </table>
            {proofs.length === 3 && proofs.every((p) => p.tamperedRejected) && <p className="quiet">With one bit of the challenge changed, all three signatures are rejected.</p>}
          </div>}
        </>}

        <p role="status">{status}</p>
        {error && <p role="alert">{error}</p>}
        {error && sent && phase !== 'sealed' && <p><a href={txUrl(sent)}>See the transaction</a></p>}
      </div>
    </main>
  );
}
