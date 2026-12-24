import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import vector from '../../packages/spare-keys/test/vector.json';
import { PlateStill } from '../bench/PlateStill';
import { DemoNotice, Workbench } from '../bench/Workbench';
import { useBench } from '../bench/useBench';
import { useKeygenTimes } from '../bench/useKeygenTimes';
import { REPO_URL, short, txUrl } from '../config';
import { ago, useLive, type Live } from '../live';
import { useScene } from '../scene/useScene';
import { STATIONS } from '../schemes';

export function Home() {
  const live = useLive();
  return (
    <main>
      <Hero live={live} />
      <LatestPlate live={live} />
      <DemoBench />
      <WorkshopLog live={live} />
      <Facts />
    </main>
  );
}
type Feed = Live | null | 'down';
const sealsOf = (live: Feed) => (live && live !== 'down' ? live.latest : []);

function Hero({ live }: { live: Feed }) {
  const { canvas, status } = useScene(async (el, fail) => {
    const { hangKeyring, VAULT } = await import('../scene/keys');
    return hangKeyring(el, VAULT, fail);
  });
  return (
    <header className="hero">
      {status !== 'live' && <img className="keyring" src="/stills/keyring.webp" width={1400} height={1400} alt="" fetchPriority="high" />}
      <canvas ref={canvas} className={status === 'live' ? 'live' : ''} role="img" aria-label="Three steel keys on a brass ring: a lattice, a tree and a chain." />
      <h1><span>A spare key</span> <span>for Q-Day.</span></h1>
      <div className="pitch">
        <p>
          Make your post-quantum spare keys today. <i>ML-DSA-44</i> + <i>Falcon-512</i> + <i>SLH-DSA-128s</i>, derived from a single
          wallet signature, sealed in one <i>32-byte</i> Merkle root. A working demo, not the official registry.
        </p>
        <Link className="button" to="/make">Make my spare key</Link>
        <Telemetry live={live} />
        <p className="address">$SPARE address <code>Coming</code></p>
      </div>
    </header>
  );
}

/** One moving line of real values: seals read from chain, and key generation timed in this browser. */
function Telemetry({ live }: { live: Feed }) {
  const times = useKeygenTimes(), count = live && live !== 'down' ? live.count : null;
  const items = [
    ...sealsOf(live).slice(0, 3).map((s) => `${short(s.wallet, 3, 3)} sealed ${short(s.root)} ${ago(s.time)}`),
    ...(count === null ? [] : [`${(count * 3).toLocaleString('en')} spare keys sealed`]),
    ...STATIONS.map(({ id, label }) => (times ? `${label} made in ${times[id].toFixed(times[id] < 10 ? 1 : 0)} ms` : `${label} timing this browser`)),
    ...(times ? ['average of 3 runs in this browser'] : []),
  ];
  const line = <span>{items.map((x) => <span key={x}>{x}</span>)}</span>;
  return <div className="telemetry"><div>{line}<span aria-hidden="true">{line}</span></div></div>;
}

function LatestPlate({ live }: { live: Feed }) {
  const newest = sealsOf(live)[0], root = newest?.root ?? vector.root;
  const { canvas, api, status } = useScene(async (el, fail) => (await import('../scene/plate')).openPlate(el, root, fail), { near: true });
  const shown = useRef(root);
  const [cut, setCut] = useState(64);
  // A new root is cut one character at a time, on the metal or on the still image.
  useEffect(() => {
    if (shown.current === root) { api.current?.show(root); return; }
    shown.current = root;
    if (api.current) { api.current.cut(root); return; }
    let n = 0; setCut(0);
    const t = setInterval(() => { setCut(++n); if (n === 64) clearInterval(t); }, 60);
    return () => { clearInterval(t); setCut(64); };
  }, [root, status, api]);
  return (
    <figure className="latest">
      <div>
        {status !== 'live' && <PlateStill root={root} cut={cut} />}
        <canvas ref={canvas} className={status === 'live' ? 'live' : ''} role="img" aria-label={`A steel plate engraved with the root ${root}`} />
      </div>
      <figcaption>{newest ? <>The latest root, sealed by <code>{short(newest.wallet, 3, 3)}</code></> : <>The test root from <Link to="/spec">the spec</Link>. The first real seal takes its place.</>}</figcaption>
    </figure>
  );
}

function DemoBench() {
  const bench = useBench();
  const { phase, proofs } = bench;
  const [error, setError] = useState(''), [proving, setProving] = useState(false);
  const attempt = (work: Promise<unknown>) => { setError(''); return work.catch((e: Error) => setError(e.message)); };
  const forge = () => void attempt(bench.run(bench.demo));
  return (
    <section id="demo" aria-label="Demo key">
      <Workbench bench={bench}>
        <h2>{{ idle: 'Try it without a wallet.', forging: 'Forging.', pressing: 'Into the press.', ready: 'Three keys, one root.' }[phase]}</h2>
        <div>
          {phase === 'idle' && <>
            <p>The real cryptography, on random keys. It runs in this browser and nothing leaves it.</p>
            <button onClick={forge}>Forge a demo key</button>
          </>}
          {phase !== 'idle' && <DemoNotice />}
          {(phase === 'forging' || phase === 'pressing') && <button className="plain" onClick={bench.skip}>Skip the show</button>}
          {phase === 'ready' && <>
            <div className="actions">
            <button disabled={proving} onClick={() => { setProving(true); void attempt(bench.prove()).then(() => setProving(false)); }}>{proving ? 'Signing' : proofs.length ? 'Prove it again' : 'Prove it'}</button>
            <Link className="button second" to="/make">Now make the real one with your wallet</Link>
            </div>
            <button className="plain" onClick={forge}>Forge another</button>
          </>}
          {error && <p role="alert">{error}</p>}
        </div>
      </Workbench>
    </section>
  );
}

function WorkshopLog({ live }: { live: Feed }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  const known = useRef<Set<string> | null>(null), seals = sealsOf(live), count = live && live !== 'down' ? live.count : null;
  // Seals already there when the page opened do not fall. Only new ones do.
  if (live && live !== 'down' && !known.current) known.current = new Set(seals.map((s) => s.signature));
  return (
    <section className="log" aria-label="Live seals">
      {count === null
        ? <h2 className="offline">{live === null ? 'Reading the log.' : live === 'down' ? 'The log did not answer. Trying again.' : 'The counter is not connected yet.'}</h2>
        : <h2><b>{count.toLocaleString('en')}</b> {count === 1 ? 'wallet has' : 'wallets have'} a spare key</h2>}
      <div className="terminal">
        <h3>Workshop log</h3>
        {count === null && live !== null && <p>Seals still work, and <Link to="/verify">Verify</Link> reads them from chain.</p>}
        {count !== null && seals.length === 0 && <p>No seals yet. <Link to="/make">Make the first one</Link>.</p>}
        <ol>{seals.map((s) => (
          <li key={s.signature} className={known.current?.has(s.signature) ? '' : 'fresh'}><a href={txUrl(s.signature)}>
            <span className="tag" aria-hidden="true" /><span><b>{short(s.wallet, 3, 3)}</b> sealed a spare key, root <b>{short(s.root)}</b></span><time dateTime={new Date(s.time * 1000).toISOString()}>{ago(s.time)}</time>
          </a></li>
        ))}</ol>
        <p className="cursor" aria-hidden="true" />
      </div>
    </section>
  );
}

const ANZA = 'https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era';
const SOLANA = 'https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus';
const TRITON = 'https://blog.triton.one/post-quantum-solana-at-triton-december-2026-update/';
const SIMD = 'https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0742-increase-txv1-size-limit.md';
const REGISTRY = 'https://github.com/solana-program/pq-key-registry';

const FAQ: [string, React.ReactNode][] = [
  ['Can this touch my funds?', 'No. You sign a text message, then a transaction that holds one memo. SPARE never asks for a seed phrase or a private key.'],
  ['Where are my private keys?', 'In your browser’s memory, until you close the page. They are never stored or sent. Sign the same message again to rebuild them.'],
  ['Why sign the message twice?', 'Your keys come from your signature. The second one checks that your wallet always gives the same signature, so that you can rebuild them later.'],
  ['Can another site steal my spare keys?', 'Yes, if you sign the same message there. Only sign it on this site.'],
  ['Will Solana use these keys?', 'No. The official registry derives its keys and its root in another way. SPARE shows the idea with real cryptography.'],
  ['What about the official registry?', 'When it opens, register through your own wallet. We will link to the official path here.'],
  ['Is it audited?', REPO_URL ? 'No. Unaudited code. Open source. Use at your own risk.' : 'No. Unaudited code. Use at your own risk.'],
];

const TIMELINE: [string, string, React.ReactNode, [string, string][]][] = [
  ['2026-12-03', '3 December 2026', 'Anza describes a registry that ties a wallet to post-quantum backup keys.', [['Anza', ANZA]]],
  ['2027-01', 'January 2027', 'Target for 8 KB transactions, with room for larger signatures. The proposal is still a draft.', [['Triton', TRITON], ['SIMD-0742', SIMD]]],
  ['2027-02', 'February 2027', <>Target for post-quantum signatures on mainnet, <i>ML-DSA-44</i> first.</>, [['Solana', SOLANA]]],
  ['2027-03-31', '31 March 2027', 'Anza’s deadline for “securing assets”, its first phase. The registry code is public, marked as a demo, with no confirmed mainnet date.', [['Anza', ANZA], ['Registry code', REGISTRY]]],
];

const Rivets = () => <><i className="rivet" /><i className="rivet" /><i className="rivet" /><i className="rivet" /></>;

function Facts() {
  return (
    <>
      <section className="pair">
        <div className="slab"><Rivets />
          <h2>What it is</h2>
          <p>Three real post-quantum key pairs, made in your browser.</p>
          <p>One root, written to Solana in a memo.</p>
          <p>Keys you can rebuild with the same wallet.</p>
        </div>
        <div className="slab dark"><Rivets />
          <h2>What it isn’t</h2>
          <p>Not the official PQ Key Registry.</p>
          <p>Not a shield. Your funds are no safer today.</p>
          <p>Not an emergency. No quantum computer can break Solana today.</p>
        </div>
      </section>
      <section className="why">
        <h2>Why now</h2>
        <ol>{TIMELINE.map(([iso, date, text, links]) => (
          <li key={iso}><h3><time dateTime={iso}>{date}</time></h3><p>{text}</p><p>{links.map(([n, u]) => <a key={n} href={u}>{n}</a>)}</p></li>
        ))}</ol>
      </section>
      <section className="coin">
        <div className="slab brass"><Rivets />
          <h2>$SPARE</h2>
          <p>$SPARE is a memecoin about spare keys. Hold enough of it and seal a key with the same wallet, and that wallet is Armed. Armed wallets share part of the creator fees in SOL, by average balance, and those fees can be zero.</p>
        </div>
        <p className="quiet">Armed opens when the token address is published on this page.</p>
      </section>
      <section className="faq">
        <h2>Questions</h2>
        <div>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>
    </>
  );
}
