import { Buffer } from 'buffer';
// @solana/web3.js v1 expects a global Buffer in the browser.
globalThis.Buffer ??= Buffer as never;
