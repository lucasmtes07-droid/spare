import { DERIVATION_MESSAGE, EMPTY_LEAF_TAG, HKDF_SALT, LEAF_TAG, MEMO_PREFIX, NODE_TAG, PUBLIC_KEY_BYTES, SCHEME_IDS, SEED_BYTES } from 'spare-keys';
import { MEMO_PROGRAM_ID } from '../core/seal';
import { REPO_URL } from '../config';
import vector from '../../packages/spare-keys/test/vector.json';

export function Spec() {
  return (
    <main className="page">
      <h1>The spec, version 1.</h1>
      <p>All strings are UTF-8 without a terminator. <code>||</code> is concatenation. Hashes are SHA-256.</p>
      <h2>1. Message</h2>
      <pre>{DERIVATION_MESSAGE}</pre>
      <p>The wallet signs these exact bytes with Ed25519. The dash is U+2014. The signature is 64 bytes. Treat it as a secret: whoever has it can rebuild the spare keys.</p>
      <h2>2. Seeds</h2>
      <pre>{`master = HKDF-Extract(salt = "${HKDF_SALT}", ikm = signature)\nseed_i = HKDF-Expand(master, info = scheme_id, L = seed size)`}</pre>
      <h2>3. Keys and leaves</h2>
      <table>
        <thead><tr><th>Leaf</th><th>scheme_id</th><th>Seed</th><th>Public key</th><th>Standard</th></tr></thead>
        <tbody>
          {SCHEME_IDS.map((id, i) => (
            <tr key={id}><td>{i}</td><td>{id}</td><td>{SEED_BYTES[id]} bytes</td><td>{PUBLIC_KEY_BYTES[id]} bytes</td>
              <td>{['FIPS 204', 'Falcon round 3 (not FN-DSA, which is not final)', 'FIPS 205'][i]}</td></tr>
          ))}
          <tr><td>3</td><td>empty</td><td></td><td></td><td>Reserved</td></tr>
        </tbody>
      </table>
      <p>The seed is the only input to each scheme's deterministic key generation. For SLH-DSA it is SK.seed || SK.prf || PK.seed.</p>
      <h2>4. Merkle root</h2>
      <pre>{`leaf_i = SHA-256("${LEAF_TAG}" || scheme_id || public_key)\nleaf_3 = SHA-256("${EMPTY_LEAF_TAG}")\n       = ${vector.leaves[3]}\nnode   = SHA-256("${NODE_TAG}" || left || right)\nroot   = node(node(leaf_0, leaf_1), node(leaf_2, leaf_3))`}</pre>
      <h2>5. Memo</h2>
      <pre>{`${MEMO_PREFIX}<root, 64 lowercase hex characters>`}</pre>
      <p>One instruction to <code>{MEMO_PROGRAM_ID.toBase58()}</code>. Its only account is the wallet, as a signer. The latest successful memo wins. Readers ignore instructions a wallet adds, such as a priority fee.</p>
      <h2>6. What a seal shows</h2>
      <p>It shows that this wallet published this root at this time. It does not prove that the wallet holds the keys: the owner shows that by signing again on /verify.</p>
      <p>SPARE roots are not compatible with the official PQ Key Registry, which derives keys and roots differently. When the registry opens, use your wallet's official path.</p>
      <h2>7. Test vector</h2>
      <p>Never use this wallet seed for anything else.</p>
      <pre>{JSON.stringify(vector, null, 2)}</pre>
      <h2>Source</h2>
      <p>{REPO_URL ? <a href={REPO_URL}>{REPO_URL}</a> : 'The public repository link will appear here.'}</p>
    </main>
  );
}
