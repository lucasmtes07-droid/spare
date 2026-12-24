export const NETWORK: 'devnet' | 'mainnet-beta' =
  import.meta.env.VITE_SOLANA_NETWORK === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
export const REPO_URL: string = import.meta.env.VITE_REPO_URL || '';
export const txUrl = (signature: string) =>
  `https://solscan.io/tx/${signature}${NETWORK === 'devnet' ? '?cluster=devnet' : ''}`;
export const short = (s: string, head = 4, tail = 4) => `${s.slice(0, head)}…${s.slice(-tail)}`;
export const shareText = (root: string) => `My wallet has a spare key.\nRoot: ${short(root)}`;
export const shareUrl = (root: string) =>
  `https://x.com/intent/post?text=${encodeURIComponent(shareText(root))}&url=${encodeURIComponent(location.origin)}`;

export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
