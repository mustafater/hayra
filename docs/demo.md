# HAYRA • Örnek bağış / Donation walkthrough

## 1 · Why HAYRA? / Neden HAYRA?

A donor wants to see where a contribution goes and what happens if delivery cannot be confirmed. HAYRA offers a direct payment and a conditional escrow on Stellar Testnet.

Bir bağışçı hem ödemenin nereye gittiğini hem de teslimat doğrulanamazsa ne olacağını bilmek ister.

## 2 · The donor / Bağışçı

![Mobile demo](images/mobile-en.jpg)

[Kampanyaları açın](https://hayra.onrender.com/tr#bagis). Testnet cüzdanınızı bağlayın ve imza öncesinde tutarı ve alıcıyı doğrulayın. Bağışlarım bölümünden işlem geçmişine ulaşabilirsiniz.

[Browse campaigns](https://hayra.onrender.com/en#bagis). Connect a dedicated Testnet wallet and verify the amount and recipient before signing. Find your payment history in My donations.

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

Yönetici ve bağışçı aynı emanet kimliğini, alıcıyı, tutarı, belge özetini ve son tarihi onaylar. Teklif değişirse güncel koşulları inceleyin. Ödeme gerçekleşmezse [iade ve aileye dağıtım kurallarını](../README.md#tr-escrow) kontrol edin.

Both approvals must match the escrow ID, recipient, amount, evidence digest and deadline. Review the latest terms if the proposal changes. Check the [refund and beneficiary rules](../README.md#en-escrow) if payment does not complete.

## 4 · Ödeme takibi / Payment tracking

Bağışlarım ekranında doğrulanmış ödemenin PDF sertifikasını indirin. QR koduyla işlemi kontrol edin. [Harita](https://hayra.onrender.com/tr/transparency) kampanya rotasını gösterir. Fiziksel teslimat ayrıca doğrulanmalıdır.

Download a verified payment’s PDF certificate in My donations and scan its QR code. The [map](https://hayra.onrender.com/en/transparency) shows campaign routes. Physical delivery requires separate confirmation.

[Video (EN)](https://cdn.jsdelivr.net/gh/mustafater/hayra@main/docs/hayra-demo.mp4) · [Stellar Testnet](full-orbit.md) · [Kullanıcı rehberi / User guide](guide.md)
