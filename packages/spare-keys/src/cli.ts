#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { bytesToHex } from '@noble/hashes/utils.js';
import { SCHEME_IDS, deriveKeys, memoPayload, merkleRoot, verifySeal, type Network } from './index.js';

const HELP = `Usage
  spare-keys verify <address> [--network devnet|mainnet-beta] [--rpc <url>] [--json]
      Reads the SPARE memos of a wallet from chain and prints its root.
      Exit code: 0 if sealed, 1 if no seal was found, 2 on error.

  spare-keys derive --signature <hex> [--json]
      Rebuilds the three public keys and their root from a 64-byte wallet signature. Works offline.
      The signature is a secret. Use "--signature -" to read it from standard input,
      so that it does not stay in your shell history. Secret keys are never printed.

  spare-keys --help | --version

Unaudited code. Not the official PQ Key Registry.`;

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      network: { type: 'string', default: 'devnet' }, rpc: { type: 'string' }, signature: { type: 'string' },
      json: { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    },
  });
  if (values.version) { console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version); return 0; }
  const [command, address, ...rest] = positionals;
  if (values.help || !command) { console.log(HELP); return values.help ? 0 : 2; }

  if (command === 'verify') {
    if (!address || rest.length) throw new Error('Give one wallet address: spare-keys verify <address>');
    if (values.network !== 'devnet' && values.network !== 'mainnet-beta') throw new Error('The network is devnet or mainnet-beta.');
    const network: Network = values.network;
    const report = await verifySeal(address, { network, rpcUrl: values.rpc });
    if (values.json) { console.log(JSON.stringify({ network, ...report }, null, 2)); return report.sealed ? 0 : 1; }
    if (!report.sealed) {
      console.log(`No SPARE seal found for ${address} on ${network}${report.complete ? '.' : ' in its latest 5,000 transactions. Older ones were not checked.'}`);
      return 1;
    }
    const [latest] = report.seals;
    console.log(`Wallet   ${address}\nNetwork  ${network}\nRoot     ${latest.root}`);
    if (latest.blockTime) console.log(`Sealed   ${new Date(latest.blockTime * 1000).toISOString()}`);
    console.log(`Tx       ${latest.signature}`);
    if (report.seals.length > 1) console.log(`Seals    ${report.seals.length}. The latest counts.`);
    return 0;
  }

  if (command === 'derive') {
    if (address) throw new Error('Pass the signature with --signature <hex>, or --signature - to read it from standard input.');
    if (!values.signature) throw new Error('Missing --signature <hex>.');
    const { publicKeys, secretKeys } = deriveKeys(values.signature === '-' ? readFileSync(0, 'utf8').trim() : values.signature);
    for (const id of SCHEME_IDS) secretKeys[id].fill(0);
    const root = merkleRoot(publicKeys);
    const hex = Object.fromEntries(SCHEME_IDS.map((id) => [id, bytesToHex(publicKeys[id])]));
    if (values.json) console.log(JSON.stringify({ publicKeys: hex, root, memo: memoPayload(root) }, null, 2));
    else {
      for (const id of SCHEME_IDS) console.log(`${id}, ${publicKeys[id].length} bytes\n${hex[id]}\n`);
      console.log(`Root  ${root}\nMemo  ${memoPayload(root)}`);
    }
    return 0;
  }
  throw new Error(`Unknown command: ${command}. Run spare-keys --help.`);
}

main().then((code) => { process.exitCode = code; }, (e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 2;
});
