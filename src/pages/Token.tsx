import { TOKEN_ADDRESS } from '../config';
import { useTitle } from '../shell/Shell';

export function Token() {
  useTitle('Token');
  return (
    <main className="page">
      <h1>$SPARE</h1>
      <p className="lead">Memecoin for fun. No financial advice.</p>
      <div className="prose">
        <h2>Address</h2>
        {TOKEN_ADDRESS
          ? <div className="code wrap"><button type="button" data-copy>Copy</button><pre>{TOKEN_ADDRESS}</pre></div>
          : <p>Coming. There is no $SPARE token yet. Until an address is published on this page, any token with that name is not ours.</p>}
        <h2>What it does</h2>
        <p>Hold enough $SPARE and seal a root with the same wallet, and that wallet is Armed. Armed wallets share part of the creator fees, paid in SOL, by average balance.</p>
        <p>Those fees can be zero. The amount to hold is not set yet, and Armed is not open.</p>
        <h2>What it does not do</h2>
        <p>You do not need it to use the app, the package or the documentation. It gives no ownership, no vote and no claim on anything. It does not protect your wallet. Its price can go to zero.</p>
      </div>
    </main>
  );
}
