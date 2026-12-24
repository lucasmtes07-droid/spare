import type { SchemeId } from './core/protocol';

/** What the page says about each scheme. Kept apart from the cryptography, which only the Worker needs. */
export const STATIONS: { id: SchemeId; label: string; line: string }[] = [
  { id: 'ml-dsa-44', label: 'ML-DSA-44', line: 'Hides the key in a lattice.' },
  { id: 'falcon-512', label: 'Falcon-512', line: 'Also a lattice. Signs with a tree.' },
  { id: 'slh-dsa-sha2-128s', label: 'SLH-DSA-128s', line: 'Nothing but hashes, in long chains.' },
];
