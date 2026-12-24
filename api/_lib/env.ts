import { clusterApiUrl } from '@solana/web3.js';

export const NETWORK = process.env.VITE_SOLANA_NETWORK === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';

/** Server-side only: this URL holds the Helius key. */
export function rpcUrl(): string {
  if (process.env.SOLANA_RPC_URL) return process.env.SOLANA_RPC_URL;
  const key = process.env.HELIUS_API_KEY;
  if (key) return `https://${NETWORK === 'devnet' ? 'devnet' : 'mainnet'}.helius-rpc.com/?api-key=${key}`;
  return clusterApiUrl(NETWORK);
}
