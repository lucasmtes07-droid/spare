---
title: Merkle commitment
slug: merkle-commitment
summary: From three public keys to one 32-byte root.
---
The three public keys take 2,241 bytes. The chain gets 32: the root of a tree with four leaves.

{{diagram:merkle}}

## The hashes

```text
leaf_i = SHA-256("SPARE-leaf-v1" || scheme_id || public_key)
leaf_3 = SHA-256("SPARE-empty-v1")
node   = SHA-256("SPARE-node-v1" || left || right)
root   = node(node(leaf_0, leaf_1), node(leaf_2, leaf_3))
```

Leaves and nodes use different tags, so nobody can present a node as a leaf. The scheme identifier is part of the leaf, so a key cannot move to another scheme.

## The empty leaf

Three keys do not fill a tree of four. The last leaf is a constant, reserved for a later version:

```text
{{VECTOR_LEAF_3}}
```

## In code

```ts
{{snippet:seal.ts}}
```

`merkleTree(publicKeys)` returns the leaves and the nodes too.

## What the root hides

Nobody can read the public keys from the root. To show that one key belongs to it, the owner gives that public key, the hash beside its leaf and the hash of the other pair.

## What the root does not hold

It does not include the wallet address. The memo gives the link between the two. This means that anyone can copy a root into a memo of their own, and the copy proves nothing about them. The official registry puts the wallet address [inside its root](https://github.com/solana-program/pq-key-registry/blob/main/docs/PROTOCOL.md) to prevent that.
