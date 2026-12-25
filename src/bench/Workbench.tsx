import type { ReactNode } from 'react';
import { short } from '../config';
import { STATIONS } from '../schemes';
import { PlateStill } from './PlateStill';
import type { Bench } from './useBench';

const ms = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString('en')} ms`;
const bytes = (n: number) => `${n.toLocaleString('en')} B`;
const ED25519 = { label: 'Ed25519', key: 32, signature: 64 };

/** The bench. `children` is what stands in front of it: title, words and buttons. */
export function Workbench({ bench, children }: { bench: Bench; children: ReactNode }) {
  const { scene, phase, at, rows, cut, keyring, timings, measures, proofs, stations, sound, toggleSound } = bench;
  const plate = phase === 'pressing' || phase === 'ready', measured = STATIONS.map(({ id }) => measures[id]);
  const sizes = [ED25519, ...STATIONS.flatMap(({ id, label }, i) => {
    const m = measures[id]; return m && keyring && i < at ? [{ label, key: keyring.publicKeys[id].length / 2, signature: m.signatureBytes }] : [];
  })];
  const longest = 7856;
  return (
    <div className={`workbench ${phase}`}>
      <div className="orders">{children}</div>
      <div className="show">
      <div className="floor">
        <canvas ref={scene.canvas} className={scene.status === 'live' ? 'live' : ''} role="img" aria-label="Three iron moulds on a workbench: a lattice, a tree and a chain." />
        {scene.status !== 'live' && <div className="stills" aria-hidden="true">
          {plate && keyring ? <PlateStill root={keyring.root} cut={rows < 3 ? 0 : cut} /> : STATIONS.map(({ id }, i) => (
            <div key={id} className="third" style={{ '--i': i } as React.CSSProperties}>
              <img src="/stills/bench-empty.webp" alt="" />
              {i <= at && <img src="/stills/bench-keys.webp" alt="" className={i < at ? 'cast' : 'casting'} />}
            </div>
          ))}
        </div>}
        <button className="sound" aria-pressed={sound} onClick={toggleSound}>{sound ? 'Sound on' : 'Sound off'}</button>
      </div>

      <ol className="stations">{STATIONS.map(({ id, label, line }, i) => {
        const m = measured[i], proof = proofs.find((p) => p.id === id), good = proof?.valid && proof.tamperedRejected;
        return (
          <li key={id} ref={(el) => { stations.current[i] = el; }} className={i === at ? 'now' : i < at ? 'done' : ''}>
            <h3>{label}</h3>
            {at < 0 && <p>{line}</p>}
            <code className="tape" aria-hidden="true" hidden={i > at} />
            {i < at && keyring && <dl>
              <div><dt>Public key</dt><dd>{bytes(keyring.publicKeys[id].length / 2)}</dd></div>
              <div><dt>Signature</dt><dd>{m ? bytes(m.signatureBytes) : 'signing'}</dd></div>
              <div><dt>Made in</dt><dd>{timings[id] !== undefined && ms(timings[id])}</dd></div>
              <div><dt>Signs in</dt><dd>{m ? ms(m.signMs) : 'signing'}</dd></div>
            </dl>}
            {proof && <p className={good ? 'valid' : 'failed'}>{good ? `✓ Valid, checked in ${ms(proof.verifyMs)}` : 'Failed'}</p>}
          </li>
        );
      })}</ol>
      {proofs.length === 3 && proofs.every((p) => p.tamperedRejected) &&
        <p className="challenge">All three signed the random challenge <code>{short(proofs[0].challenge)}</code>. With one bit of it changed, all three signatures are rejected.</p>}

      {at > 0 && <div className="report">
        <figure className="sizes">
          <figcaption>Bytes, drawn to scale. Ed25519 is what Solana wallets sign with today.</figcaption>
          <ul>{sizes.map(({ label, key, signature }) => (
            <li key={label}><b>{label}</b>
              <span><i className="key" style={{ width: `${(key / longest) * 100}%` }} />key {bytes(key)}</span>
              <span><i style={{ width: `${(signature / longest) * 100}%` }} />signature {bytes(signature)}</span>
            </li>
          ))}</ul>
        </figure>
        {keyring && rows > 0 && <figure className="tree">
          <figcaption>Three key hashes and one empty leaf, joined two by two with SHA-256, down to one root.</figcaption>
          <div className="row four">{keyring.tree.leaves.map((h, i) => <p key={h}><span>{STATIONS[i]?.label ?? 'Empty'}</span><code title={h}>{short(h)}</code></p>)}</div>
          {rows > 1 && <><Wires from={[1, 3, 5, 7]} to={[2, 2, 6, 6]} /><div className="row two">{keyring.tree.nodes.map((h) => <p key={h}><code title={h}>{short(h, 8, 8)}</code></p>)}</div></>}
          {rows > 2 && <><Wires from={[2, 6]} to={[4, 4]} /><p className="top-root"><code>{keyring.root}</code></p></>}
        </figure>}
      </div>}
      </div>
    </div>
  );
}

const Wires = ({ from, to }: { from: number[]; to: number[] }) => (
  <svg className="wires" viewBox="0 0 8 1" preserveAspectRatio="none" aria-hidden="true">
    {from.map((x, i) => <path key={x} d={`M${x} 0V.5H${to[i]}V1`} />)}
  </svg>
);

export function DemoNotice() {
  return <p className="notice">Demo key. Random, not linked to any wallet, not written on chain.</p>;
}
