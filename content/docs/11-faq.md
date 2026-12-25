---
title: FAQ
slug: faq
summary: Short answers.
---
## Can this touch my funds?

No. You sign a text message, then a transaction that holds one memo. SPARE never asks for a seed phrase or a private key.

## Where are my private keys?

In your browser's memory, until you close the page. They are never stored or sent. Sign the same message again to rebuild them.

## Why sign the message twice?

Your keys come from your signature. The second one checks that your wallet always gives the same signature, so that you can rebuild them later.

## Can another site steal my spare keys?

Yes, if you sign the same message there. Only sign it on this site.

## Will Solana use these keys?

No. The official registry derives its keys and its root in another way. SPARE shows the idea with real cryptography.

## What about the official registry?

When it opens, register through your own wallet. We will link to the official path here.

## Is it audited?

No. Unaudited code. Use at your own risk.

## Can I seal again?

Yes. The same wallet gives the same root, so a second seal usually changes only the date. The latest seal counts.

## Why three schemes?

Two rest on lattices and one on hashes, so one discovery is less likely to break all three. [This article](/research/why-three-signature-schemes) explains the choice.
