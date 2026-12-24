import { useEffect, useState, type FormEvent } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { NETWORK, txUrl } from '../config';
import { WalletBar } from '../wallet/WalletBar';
import { findSeals, type Seal } from '../wallet/chain';
import { signDerivationMessage } from '../wallet/signature';
import { useKeyring } from '../wallet/useKeyring';
import { announce } from '../live';
import { messageOf } from '../wallet/errors';

export function Verify() {
  const { connection } = useConnection();
  const { publicKey, signMessage } = useWallet();
  const { keyring, forge, forget } = useKeyring();
  const [input, setInput] = useState('');
  const [result, setResult] = useState<{ address: string; seals: Seal[]; complete: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const connected = publicKey?.toBase58();
  useEffect(() => forget(), [connected, forget]);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  const lookup = (e: FormEvent) => {
    e.preventDefault();
    void act(async () => {
      setResult(null); forget();
      let wallet: PublicKey;
      try { wallet = new PublicKey(input.trim()); } catch { throw new Error('This is not a Solana address.'); }
      const found = await findSeals(connection, wallet);
      setResult({ address: wallet.toBase58(), ...found });
      if (found.seals[0]) void announce(found.seals[0].signature); // Repairs the feed if it missed this seal.
    });
  };
  const rebuild = () => act(async () => {
    if (!publicKey || !signMessage) throw new Error('This wallet cannot sign messages.');
    await forge(await signDerivationMessage(signMessage, publicKey));
  });

  const latest = result?.seals[0];
  const owner = !!result && connected === result.address;
  return (
    <main className="page">
      <h1>Verify a seal.</h1>
      <form onSubmit={lookup}>
        <label>Wallet address ({NETWORK})<input value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} autoComplete="off" /></label>
        <button disabled={busy || !input.trim()}>Read the chain</button>
      </form>
      {result && !latest && <p>No SPARE seal found{result.complete ? '.' : ' in the latest 5,000 transactions. Older ones were not checked.'}</p>}
      {latest && (
        <section>
          <p>Latest root<br /><code data-testid="chain-root">{latest.root}</code></p>
          <p>
            {latest.blockTime ? `Sealed on ${new Date(latest.blockTime * 1000).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}. ` : ''}
            <a href={txUrl(latest.signature)}>See the transaction</a>
            {result!.seals.length > 1 && `. This wallet has sealed ${result!.seals.length} times. The latest counts.`}
          </p>
          <h2>Is this your wallet?</h2>
          {connected && !owner && <p>The connected wallet is not the one above.</p>}
          {owner && <button disabled={busy} onClick={rebuild}>Sign again and compare</button>}
          {keyring && owner && <>
            <p className="verdict" data-testid="match">{keyring.root === latest.root ? 'Match ✓' : 'No match'}</p>
            <p>Your keys give <code>{keyring.root}</code></p>
          </>}
          <WalletBar />
        </section>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
