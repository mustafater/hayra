# HAYRA • Demo Day

## 1 · Why HAYRA? / Neden HAYRA?

A donor wants to see where a contribution goes and what happens if delivery cannot be confirmed. HAYRA offers a direct payment and a conditional escrow on Stellar Testnet.

Bir bağışçı hem ödemenin nereye gittiğini hem de teslimat doğrulanamazsa ne olacağını bilmek ister.

## 2 · The donor / Bağışçı

![Mobile demo](images/mobile-en.jpg)

Open a campaign, switch language, review the payment and show My donations. Explain the Testnet label and use a dedicated demonstration wallet.

## 3 · Two approvals / İki onay

```mermaid
sequenceDiagram
  participant D as Donor
  participant S as Soroban
  participant A as Admin
  participant X as XLM SAC
  D->>S: Deposit
  A->>S: Authorize evidence and terms
  D->>S: Confirm identical terms before deadline
  S->>X: Pay configured charity
```

Demonstrate the negative Rust test for changed amounts. Explain that a pending plan can follow refund or beneficiary rules. Do not show private family records.

## 4 · Operations / İşletim

![Local metrics](images/metrics.png)

Show the UTC cohort rules and explain the difference between an indexed event and a verified user. The preview uses disposable fixtures. Replace it with reviewed live evidence before submission.

## 5 · Validation / Doğrulama

Report the number of real participants only after verification. Show the top feedback theme, one shipped improvement, its commit and the follow-up result. The first milestones are 5 participants and 30 active users. The next cycle targets 200 additional participants.

## 6 · Invitation / Davet

Invite testers to try a Testnet campaign and rate the flow. Share the approved live demo and form only after publication.

## Video çekim akışı / Recording script

| Time | Screen | Narration |
|---|---|---|
| 0–20 s | Mobile landing | Introduce the delivery problem and Testnet scope. |
| 20–50 s | Guide, wallet, campaign | Explain signing and direct donations. Mask wallet metadata. |
| 50–90 s | Escrow | Show fictional allocations, two distinct approvals and a rejected mismatch. |
| 90–115 s | Activity | Open a confirmed transaction in Explorer when available. |
| 115–145 s | Admin | Show the event index, monitoring and anonymized usage figures. |
| 145–165 s | Feedback | Show a real improvement and invite testers. |

## X paylaşım taslağı / Unpublished community draft

> Building HAYRA on Stellar Testnet. Donors can explore multilingual campaigns, track XLM payments and review delivery evidence before approving an escrow release. We’re looking for testers to help improve the experience. #Stellar #Soroban

Add the approved demo URL before publishing. Record the public post URL after publication.
