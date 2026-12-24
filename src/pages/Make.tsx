import { useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { DERIVATION_MESSAGE, SCHEME_IDS, SCHEMES, formatMemo } from '../core/protocol';
import { buildExport } from '../core/export';
import { NETWORK, txUrl } from '../config';
import { WalletBar } from '../wallet/WalletBar';
import { useKeyring } from '../wallet/useKeyring';
import { signTwice } from '../wallet/signature';
import { sealRoot } from '../wallet/chain';
import { messageOf } from '../wallet/errors';

export function Make() {
  const { connection } = useConnection();
  const { publicKey, signMessage, signTransaction } = useWallet();
  const { keyring, timings, proofs, forge, prove, forget } = useKeyring();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [sealed, setSealed] = useState('');
  const address = publicKey?.toBase58();

  // A different wallet means different keys: never leave the old ones on screen.
  useEffect(() => { forget(); setSent(''); setSealed(''); setError(''); setStatus(''); }, [address, forget]);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); setStatus(''); }
  };

  const make = () => act(async () => {
    if (!publicKey || !signMessage) throw new Error('This wallet cannot sign messages.');
    setSent(''); setSealed('');
    setStatus('Signature 1 of 2. Approve the message in your wallet.');
    const signature = await signTwice(signMessage, publicKey, () => setStatus('Signature 2 of 2. Same message, to check your keys can be rebuilt.'));
    setStatus('Forging three keys in this browser.');
    await forge(signature);
  });

  const seal = () => act(async () => {
    if (!publicKey || !signTransaction || !keyring) throw new Error('This wallet cannot sign transactions.');
    setStatus('Approve the memo in your wallet.');
    setSealed(await sealRoot(connection, publicKey, keyring.root, signTransaction, (s) => { setSent(s); setStatus('Sent. Waiting for confirmation.'); }));
  });

  const download = () => {
    if (!keyring || !address) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(buildExport(address, keyring, NETWORK, sealed || null), null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `spare-${address.slice(0, 6)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main>
      <h1>A spare key for Q-Day.</h1>
      <p>SPARE never asks for a seed phrase or a private key. Anyone who does is robbing you.</p>
      <section>
        <h2>1. Wallet</h2>
        <WalletBar />
      </section>
      <section>
        <h2>2. Make the keys</h2>
        <p>You sign this message. It is not a transaction and gives no access to your funds.</p>
        <pre>{DERIVATION_MESSAGE}</pre>
        <p>Your wallet asks twice, to check that it gives the same signature each time.</p>
        <button disabled={!publicKey || busy} onClick={make}>Make my spare key</button>
        {keyring && <button disabled={busy} onClick={forget}>Forget keys</button>}
        {Object.keys(timings).length > 0 && (
          <table><tbody>
            {SCHEME_IDS.map((id) => (
              <tr key={id}><th>{SCHEMES[id].label}</th><td>{timings[id] === undefined ? 'forging' : `${timings[id].toFixed(0)} ms`}</td>
                <td>{keyring ? `${keyring.publicKeys[id].slice(0, 32)}… (${SCHEMES[id].publicKeyBytes} bytes)` : ''}</td></tr>
            ))}
          </tbody></table>
        )}
        {keyring && <p>Merkle root<br /><code data-testid="root">{keyring.root}</code></p>}
      </section>
      <section>
        <h2>3. Prove it</h2>
        <button disabled={!keyring || busy} onClick={() => act(prove)}>Prove it</button>
        {proofs.length > 0 && (
          <>
            <p>Random challenge: <code>{proofs[0].challenge}</code></p>
            <table>
              <thead><tr><th>Scheme</th><th>Sign</th><th>Verify</th><th>Signature</th><th>Valid</th><th>Altered challenge</th></tr></thead>
              <tbody>{proofs.map((p) => (
                <tr key={p.id}><td>{SCHEMES[p.id].label}</td><td>{p.signMs.toFixed(1)} ms</td><td>{p.verifyMs.toFixed(1)} ms</td>
                  <td>{p.signatureBytes} bytes</td><td>{p.valid ? 'yes' : 'NO'}</td><td>{p.tamperedRejected ? 'rejected' : 'ACCEPTED'}</td></tr>
              ))}</tbody>
            </table>
          </>
        )}
      </section>
      <section>
        <h2>4. Seal the root</h2>
        <p><strong>This transaction only writes a memo. It cannot move your funds. Fee: ~0.000005 SOL.</strong></p>
        <p>Your wallet may add a small priority fee. Network: {NETWORK}.</p>
        {keyring && <pre>{formatMemo(keyring.root)}</pre>}
        <button disabled={!keyring || busy || !!sealed} onClick={seal}>Seal on Solana</button>
        <button disabled={!keyring || busy} onClick={download}>Download public JSON</button>
        {sent && <p>{sealed ? 'Sealed ✓' : 'Sent'}: <a href={txUrl(sent)}><code>{sent}</code></a></p>}
      </section>
      <p role="status">{status}</p>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
