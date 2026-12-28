# HAYRA Testnet • Kullanıcı rehberi / User guide

## Türkçe

1. Dilinizi seçin. Üye olun ve hesabınızı doğrulayın. Yerel posta açıkken kodu yalnızca kendi geliştirme ortamınızda görüntüleyin.
2. Freighter'da Stellar Testnet seçin. Cüzdanınızı bağlayın ve giriş imzasının doğru siteye ait olduğunu kontrol edin. Gizli anahtarınızı paylaşmayın.
3. Bağışlar sayfasında başlangıç rehberini açın. Kampanyayı, miktarı, alıcıyı ve ağ ücretini inceleyin. Doğrudan bağış hemen alıcıya gider.
4. Emanet seçerseniz aile planını, dağıtım önizlemesini ve süreleri okuyun. Plan oluşturma ve fonlama ayrı onaylardır. Gerçek kişisel bilgilerle deneme yapmayın.
5. Bağışlarım üzerinden işlem durumunu izleyin. Sonuç belirsizse tekrar ödeme yapmadan kayıtlı işlem özetini sorgulayın.
6. V2 emanetinde yönetici belgeyi ve ödeme şartlarını imzalar. Belgeyi inceleyip alıcı, tutar, kanıt ve süre uyuşuyorsa kendi cüzdanınızla onaylayın. Kanıt değişirse tekrar inceleyin.
7. Ödeme sonrasında geri bildirim bağlantısı görünüyorsa formu doldurun. Açık adresinizin yayınlanması isteğe bağlıdır.

## English

1. Choose a language, register and verify your account. Keep local development codes private.
2. Select Stellar Testnet in Freighter, link your wallet and check the sign-in domain. Never share a secret key.
3. Open the guide on Donations. Check the campaign, amount, destination and fee. A direct payment goes straight to its recipient.
4. For escrow, review the family plan, allocations and deadlines. Creation and funding are separate approvals. Use fictional personal details for testing.
5. Check My donations. Reconcile an uncertain transaction by its hash before retrying.
6. On v2 the admin signs the evidence and payment terms. Inspect the document, recipient, amount, proof and expiry before signing as donor. Review again after any change.
7. Use the feedback invitation after payment when configured. Public wallet listing is optional.

## Geri bildirim / Feedback collection

TR · [Apps Script şablonunu](../scripts/onboarding.gs) özel bir projeye kopyalayın. Google hesabınızda createHayraForm işlevini bir kez çalıştırın. Formu önizleyin, yanıt tablosunu özel tutun. Yanıt bağlantısını NEXT_PUBLIC_FEEDBACK_FORM olarak ayarlayıp tekrar derleyin. Yanıt sayfasını Excel olarak indirip yönetim panelinde Geri bildirimler bölümüne aktarın.

EN · Run createHayraForm once in your own private Google Apps Script project. Check the form's audience, respondent access and privacy notice. Keep its response spreadsheet restricted. Set NEXT_PUBLIC_FEEDBACK_FORM to the respondent URL and rebuild. Download the response sheet as XLSX. Import it through Admin → Feedback. Preserve the original export for reviewers.

| Field | Rules |
|---|---|
| Name, Email | Private, required |
| Wallet | Public G address for the participant's linked Testnet wallet |
| Rating, Ease | Integers 1–5 |
| Issues, Suggestions | Optional text |
| Publish wallet | Yes or No |

Import the first sheet with exact column headings, up to 500 responses per batch, 2 MB XLSX and 1 MB JSON. Identical answers collapse in the admin view. The original Google export retains every row and timestamp. Keep downloads outside the repository. The admin export contains private contact data.

Verify a participant manually against their linked wallet and successful Testnet payment before marking them verified. The challenge view counts one address per distinct member with matching activity and permission. Any conflicting refusal excludes that address. Green and Blue evidence is reviewed manually except the participant count. Black Belt uses a rolling 30-day UTC window. Never count synthetic wallets or staff test fixtures.

For each iteration record the anonymized issue, affected users, proposed improvement, acceptance test and before/after result. Mark it improved only after linking the real HAYRA commit. Add a sanitized summary to the README. Keep the full workbook restricted to authorized reviewers and publish only consenting public addresses.
