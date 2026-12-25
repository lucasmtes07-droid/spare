import site from 'virtual:site';

export const NETWORK: 'devnet' | 'mainnet-beta' =
  import.meta.env.VITE_SOLANA_NETWORK === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
export const NETWORK_NAME = NETWORK === 'devnet' ? 'devnet' : 'mainnet';
export const SITE = site;
export const VERSION = `v${site.siteVersion.split('.')[0]}`;
export const REPO_URL = site.repo;
export const NPM_URL = site.onNpm ? 'https://www.npmjs.com/package/spare-keys' : '';
/** Until the repository is public, "Source" explains where the package source is. */
export const SOURCE_URL = REPO_URL || '/docs/sdk#source';
/** The $SPARE address. Empty until launch. */
export const TOKEN_ADDRESS: string = import.meta.env.VITE_TOKEN_ADDRESS || '';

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
