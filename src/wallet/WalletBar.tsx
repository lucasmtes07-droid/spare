import { useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletReadyState, type WalletName } from '@solana/wallet-adapter-base';
import { messageOf } from './errors';

const LINKS = [['Phantom', 'https://phantom.com'], ['Solflare', 'https://solflare.com'], ['Backpack', 'https://backpack.app']];

export function WalletBar() {
  const { wallets, wallet, select, connect, connected, connecting, disconnect, publicKey } = useWallet();
  const [error, setError] = useState('');
  const ready = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable);

  // Selecting a wallet makes the provider connect it (autoConnect), once its own listeners are in place.
  // Re-selecting the current one does nothing, so connect it directly.
  const choose = (name: WalletName) => {
    setError('');
    if (wallet?.adapter.name === name) connect().catch((e) => setError(messageOf(e)));
    else select(name);
  };

  if (connected && publicKey) {
    return (
      <div className="wallet">
        <p>Connected: <code>{publicKey.toBase58()}</code></p>
        <button className="plain" onClick={() => void disconnect()}>Disconnect</button>
      </div>
    );
  }
  return (
    <div className="wallet">
      {ready.map(({ adapter }) => (
        <button key={adapter.name} disabled={connecting} onClick={() => choose(adapter.name)}>
          Connect {adapter.name}
        </button>
      ))}
      {ready.length === 0 && <p>No Solana wallet found. Install {LINKS.map(([n, u], i) => <span key={n}>{i > 0 && ', '}<a href={u}>{n}</a></span>)}.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
