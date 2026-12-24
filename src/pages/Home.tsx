import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { REPO_URL, short, txUrl } from '../config';
import { ago, useLive } from '../live';
import vector from '../../test/vector.json';

export function Home() {
  return (
    <main>
      <Hero />
      <LiveBoard />
      <Facts />
    </main>
  );
}

function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop: (() => void) | undefined, gone = false;
    import('../scene/keys').then(({ hangKeyring, VAULT }) => {
      if (!gone && canvas.current) stop = hangKeyring(canvas.current, VAULT, (w) => (w < 760 ? { x: 0.6, y: 0.27, scale: 0.6 } : { x: 0.485, y: 0.235, scale: 1.04 }));
    }).catch(() => {}); // No WebGL: the page reads fine without the keys.
    return () => { gone = true; stop?.(); };
  }, []);
  return (
    <header className="hero">
      <canvas ref={canvas} role="img" aria-label="Three steel keys on a brass ring: a lattice, a tree and a chain." />
      <h1><span>A spare key</span> <span>for Q-Day.</span></h1>
      <div className="pitch">
        <p>
          Make your post-quantum spare keys today. <i>ML-DSA-44</i> + <i>Falcon-512</i> + <i>SLH-DSA-128s</i>, derived from a single
          wallet signature, sealed in one <i>32-byte</i> Merkle root. A working demo, not the official registry.
        </p>
        <Link className="button" to="/make">Make my spare key</Link>
        <p className="address">$SPARE address <code>Coming</code></p>
      </div>
    </header>
  );
}

function LiveBoard() {
  const live = useLive();
  const canvas = useRef<HTMLCanvasElement>(null);
  const plate = useRef<{ engrave: (root: string) => void; dispose: () => void } | null>(null);
  const newest = live && live !== 'down' ? live.latest[0] : undefined;
  const root = newest?.root ?? vector.root;
  const wanted = useRef(root); wanted.current = root;
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  useEffect(() => {
    let gone = false;
    import('../scene/keys').then(async ({ showPlate, VAULT }) => {
      if (gone || !canvas.current) return;
      const p = await showPlate(canvas.current, VAULT, wanted.current, [-0.34, -0.1]);
      if (gone) p.dispose(); else { plate.current = p; p.engrave(wanted.current); }
    }).catch(() => {});
    return () => { gone = true; plate.current?.dispose(); plate.current = null; };
  }, []);
  useEffect(() => { plate.current?.engrave(root); }, [root]);

  return (
    <section className="board" aria-label="Live seals">
      <figure>
        <canvas ref={canvas} role="img" aria-label={`A steel plate engraved with the root ${root}`} />
        <figcaption>{newest ? <>The latest root, sealed by {short(newest.wallet, 3, 3)}</> : <>The test root from <Link to="/spec">the spec</Link>. The first real seal takes its place.</>}</figcaption>
      </figure>
      <div className="tally">
        <h2><b>{live && live !== 'down' ? live.count.toLocaleString('en') : '–'}</b> {live && live !== 'down' && live.count === 1 ? 'wallet has' : 'wallets have'} a spare key</h2>
        <div>
          {live === 'down' && <p>The live feed is unavailable. Seals still work, and <Link to="/verify">Verify</Link> reads them from chain.</p>}
          {live && live !== 'down' && live.latest.length === 0 && <p>No seals yet. <Link to="/make">Make the first one</Link>.</p>}
          {live && live !== 'down' && (
            <ol>{live.latest.slice(0, 6).map((s) => (
              <li key={s.signature}><a href={txUrl(s.signature)}>
                <code>{short(s.wallet, 3, 3)}</code> sealed <code>{short(s.root)}</code><time dateTime={new Date(s.time * 1000).toISOString()}>{ago(s.time)}</time>
              </a></li>
            ))}</ol>
          )}
        </div>
      </div>
    </section>
  );
}

const ANZA = 'https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era';
const SOLANA = 'https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus';
const REGISTRY = 'https://github.com/solana-program/pq-key-registry';

const FAQ: [string, React.ReactNode][] = [
  ['Can this touch my funds?', 'No. You sign a text message, then a transaction that holds one memo. SPARE never asks for a seed phrase or a private key.'],
  ['Where are my private keys?', 'In your browser’s memory, until you close the page. They are never stored or sent. Sign the same message again to rebuild them.'],
  ['Why sign the message twice?', 'Your keys come from your signature. The second one checks that your wallet always gives the same signature, so that you can rebuild them later.'],
  ['Can another site steal my spare keys?', 'Yes, if you sign the same message there. Only sign it on this site.'],
  ['Will Solana use these keys?', 'No. The official registry derives its keys and its root in another way. SPARE shows the idea with real cryptography.'],
  ['What about the official registry?', 'When it opens, register through your own wallet. We will link to the official path here.'],
  ['Is it audited?', REPO_URL ? 'No. Unaudited code. Open source. Use at your own risk.' : 'No. Unaudited code, and the source is not public yet. Use at your own risk.'],
];

function Facts() {
  return (
    <>
      <section className="split">
        <div>
          <h2>What it is</h2>
          <p>Three real post-quantum key pairs, made in your browser.</p>
          <p>One root, written to Solana in a memo.</p>
          <p>Keys you can rebuild with the same wallet.</p>
        </div>
        <div>
          <h2>What it isn’t</h2>
          <p>Not the official PQ Key Registry.</p>
          <p>Not a shield. Your funds are no safer today.</p>
          <p>Not an emergency. No quantum computer can break Solana today.</p>
        </div>
      </section>
      <section className="split">
        <div>
          <h2>Why now</h2>
          <dl>
            <dt>3 December 2026</dt>
            <dd>Anza describes a registry that ties a wallet to post-quantum backup keys. <a href={ANZA}>Anza</a></dd>
            <dt>February 2027</dt>
            <dd>Solana’s target for post-quantum signatures on mainnet, with ML-DSA-44 first. <a href={SOLANA}>Solana</a></dd>
            <dt>Not live yet</dt>
            <dd>The official registry. Its code is public and marked as a demo. <a href={REGISTRY}>GitHub</a></dd>
          </dl>
        </div>
        <div>
          <h2>$SPARE</h2>
          <p>$SPARE is a memecoin about spare keys.</p>
          <p>Hold enough of it and seal a key with the same wallet, and that wallet is Armed.</p>
          <p>Armed wallets share part of the $SPARE creator fees, in SOL, by average balance. Fees can be zero.</p>
          <p>Armed opens when the token address is published on this page.</p>
        </div>
      </section>
      <section className="faq">
        <h2>Questions</h2>
        <div>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>
    </>
  );
}
