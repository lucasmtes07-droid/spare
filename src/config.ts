import { clusterApiUrl } from '@solana/web3.js';

export const NETWORK: 'devnet' | 'mainnet-beta' =
  import.meta.env.VITE_SOLANA_NETWORK === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
export const RPC_URL: string = import.meta.env.VITE_RPC_URL || clusterApiUrl(NETWORK);
export const REPO_URL: string = import.meta.env.VITE_REPO_URL || '';
export const txUrl = (signature: string) =>
  `https://solscan.io/tx/${signature}${NETWORK === 'devnet' ? '?cluster=devnet' : ''}`;
