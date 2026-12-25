---
title: Key derivation
slug: key-derivation
summary: From one wallet signature to three key pairs.
---
All strings are UTF-8 with no terminator. `||` is concatenation. Everything on this page is frozen for version 1: a change to any value would change every root.

{{diagram:derivation}}

## 1. The message

The wallet signs these exact bytes with Ed25519:

```text
{{MESSAGE}}
```

The dash is U+2014. The signature is 64 bytes. Treat it as a secret.

## 2. The seeds

```text
master = HKDF-Extract(salt = "SPARE-v1", ikm = signature)
seed_i = HKDF-Expand(master, info = scheme_id, L = seed size)
```

HKDF is [RFC 5869](https://www.rfc-editor.org/rfc/rfc5869) with SHA-256. The scheme identifier separates the three seeds, so that no key says anything about another.

## 3. The key pairs

The seed is the only input to the deterministic key generation of each scheme.

| Leaf | scheme_id | Seed | Public key | Standard |
|---|---|---:|---:|---|
| 0 | `ml-dsa-44` | 32 B | 1,312 B | [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) |
| 1 | `falcon-512` | 48 B | 897 B | [Falcon, round 3](https://falcon-sign.info/) |
| 2 | `slh-dsa-sha2-128s` | 48 B | 32 B | [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) |

For SLH-DSA, the seed is `SK.seed || SK.prf || PK.seed`. Falcon is the round 3 version. It is not FN-DSA, whose standard, FIPS 206, is not final.

Our tests compare key generation with vectors published by NIST for ML-DSA and SLH-DSA, and with those of the Falcon submission.

## Why the wallet signs twice

The keys can be rebuilt only if the wallet gives the same signature each time. Ed25519 as written in [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032) does. Some shared-key and embedded wallets add randomness. Their signatures are valid, but they change.

So before a first seal, the app asks for the signature twice and compares the two. If they differ, it stops, and nothing is sealed.

## Test vector

The wallet seed is `01` repeated 32 times. Never use it for anything else. The key hashes are plain SHA-256 of each public key.

```json
{{VECTOR_JSON}}
```
