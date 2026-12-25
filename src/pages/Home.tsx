import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import derive from '../../content/snippets/derive.ts?code';
import prove from '../../content/snippets/prove.ts?code';
import seal from '../../content/snippets/seal.ts?code';
import vector from '../../packages/spare-keys/test/vector.json';
import { PlateStill } from '../bench/PlateStill';
import { DemoNotice, Workbench } from '../bench/Workbench';
import { useBench } from '../bench/useBench';
import { useKeygenTimes } from '../bench/useKeygenTimes';
import { REPO_URL, short, txUrl } from '../config';
import { ago, useLive, type Live } from '../live';
import { useScene } from '../scene/useScene';
import { STATIONS } from '../schemes';
import { useTitle } from '../shell/Shell';

export function Home() {
  useTitle('');
  const live = useLive();
  return (
    <main>
      <Hero live={live} />
      <DemoBench />
      <HowItWorks />
      <LatestPlate live={live} />
      <WorkshopLog live={live} />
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
        <Link className="button" to="/app">Make my spare key</Link>
        <Telemetry live={live} />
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
      <figcaption>{newest ? <>The latest root, sealed by <code>{short(newest.wallet, 3, 3)}</code></> : <>The test root from <Link to="/docs/key-derivation#test-vector">the docs</Link>. The first real seal takes its place.</>}</figcaption>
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
            <Link className="button second" to="/app">Now make the real one with your wallet</Link>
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
        {count === null && live !== null && <p>Seals still work, and <Link to="/app/verify">Verify</Link> reads them from chain.</p>}
        {count !== null && seals.length === 0 && <p>No seals yet. <Link to="/app">Make the first one</Link>.</p>}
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

const STEPS: [string, string, string, string, string][] = [
  ['Derive', 'One signature, three key pairs. Each scheme gets its own seed, and the private keys never leave the browser.', derive, '/docs/key-derivation', 'Key derivation'],
  ['Seal', 'Three public keys become 32 bytes. Your wallet writes them to Solana in one memo that moves no funds.', seal, '/docs/memo-format', 'Memo format'],
  ['Prove', 'Sign the same message again and the same keys come back. Each one signs a challenge that anyone can check.', prove, '/docs/verify', 'Verify a seal'],
];

function HowItWorks() {
  return (
    <section className="how" aria-label="How it works">
      {STEPS.map(([title, text, code, to, link]) => (
        <div key={title}>
          <div><h2>{title}</h2><p>{text}</p><p><Link to={to}>{link}</Link></p></div>
          <div dangerouslySetInnerHTML={{ __html: code }} />
        </div>
      ))}
      <p className="built">Built on <a href="https://github.com/paulmillr/noble-post-quantum">@noble/post-quantum</a> · <a href="https://github.com/solana-program/memo">Solana Memo Program</a> · <Link to="/docs/merkle-commitment">SHA-256 Merkle tree</Link> · {REPO_URL ? <a href={REPO_URL}>open source</a> : <Link to="/docs/sdk#source">MIT-licensed package</Link>}</p>
    </section>
  );
}
