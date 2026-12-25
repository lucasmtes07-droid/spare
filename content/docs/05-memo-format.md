---
title: Memo format
slug: memo-format
summary: The 73 bytes that a seal writes to Solana.
---
## The text

```text
SPARE:v1:<root, 64 lowercase hex characters>
```

It is 73 bytes long. With the root of the [test vector](/docs/key-derivation#test-vector):

```text
SPARE:v1:{{VECTOR_ROOT}}
```

## The transaction

One instruction to the [Memo Program](https://github.com/solana-program/memo):

| Field | Value |
|---|---|
| Program | `{{MEMO_PROGRAM}}` |
| Accounts | The sealing wallet, as a signer. No other. |
| Data | The memo, in UTF-8 |

The Memo Program checks that the account signed. The transaction moves no funds. It has one signature, so its base fee is 5,000 lamports, or 0.000005 SOL. Your wallet may add a priority fee.

## Rules for readers

A seal counts when all of these are true:

- The transaction succeeded.
- The instruction is at the top level, not made by another program.
- The memo matches the format exactly. Uppercase, a space or a line break makes it invalid.
- The instruction has one account, and that account signed.

Ignore every other instruction, because wallets may add their own. If a wallet has several seals, the latest one counts.
