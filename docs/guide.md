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

## Proje durumu / Project status

**TR** · Yönetici oturumuyla **Yönetim → Proje durumu** ekranını açın. İncelediğiniz kontrolün altına HTTPS bağlantısını ekleyip kaydedin. Kaydı kaldırmak için alanı boş kaydedin. Güvenlik ilerlemesi ayrı Güvenlik ekranındaki kontrollerden hesaplanır. Bağlantı sayısı bağımsız denetim sonucu sayılmaz.

**EN** · Sign in as an administrator and open **Admin → Project status**. Expand a reviewed item and save its HTTPS link. Save an empty field to remove the link. Security progress comes from the separate Security checklist. The progress indicator tracks documented checks and does not certify an independent audit.

## Geri bildirim / Feedback collection

TR · [Apps Script şablonunu](../scripts/onboarding.gs) özel bir projeye kopyalayın. Google hesabınızda createHayraForm işlevini bir kez çalıştırın. Formu önizleyin, yanıt tablosunu özel tutun. Yanıt bağlantısını NEXT_PUBLIC_FEEDBACK_FORM olarak ayarlayıp tekrar derleyin. Yanıt sayfasını Excel olarak indirip yönetim panelinde Geri bildirimler bölümüne aktarın.

EN · Run createHayraForm once in your own private Google Apps Script project. Check the form's audience, respondent access and privacy notice. Keep its response spreadsheet restricted. Set NEXT_PUBLIC_FEEDBACK_FORM to the respondent URL and rebuild. Download the response sheet as XLSX. Import it through Admin → Feedback. Restrict access to the original export.

| Field | Rules |
|---|---|
| Name, Email | Private, required |
| Wallet | Public G address for the participant's linked Testnet wallet |
| Rating, Ease | Integers 1–5 |
| Issues, Suggestions | Optional text |
| Publish wallet | Yes or No |

Import the first sheet with exact column headings, up to 500 responses per batch, 2 MB XLSX and 1 MB JSON. Identical answers collapse in the admin view. The original Google export retains every row and timestamp. Keep downloads outside the repository. The admin export contains private contact data.

**TR** · Doğrulama öncesinde üyenin bağlı cüzdanını ve başarılı Testnet ödemesini kontrol edin. Proje durumu, izin veren doğrulanmış üyelerin toplamını ve son 30 UTC gününde aktif olanları gösterir. Bir üye bir kez sayılır. Çelişkili izinlerde ilgili adres listeye alınmaz. Kişisel bilgileri ve çalışma dosyasını gizli tutun.

**EN** · Verify the linked wallet and successful Testnet payment before marking a participant as verified. Project status shows consenting verified members and those active in the last 30 UTC days. Each member counts once. Conflicting consent excludes the address. Keep the workbook private and remove personal details from issue summaries.

## Kısa kullanıcı denemesi / Short usability session

**TR** — [Simülatörü açın](https://hayra.onrender.com/tr/simulator). Ödeme tamamlanmazsa iadeyi hangi gün isteyebileceğinizi ve aileye dağıtım için ne gerektiğini bulun. Gerçek aile bilgisi girmeyin. Doğrulanmış bir test ödemesi yaptıysanız Hesabım bölümünde deneyimi ve kullanım kolaylığını ayrı ayrı puanlayın. Özel nota en çok zorlandığınız adımı yazabilirsiniz. Şifre, cüzdan anahtarı veya kişisel veri eklemeyin.

**EN** — [Try the simulator](https://hayra.onrender.com/en/simulator). Find the first refund day and explain what must happen before a family distribution. Use sample data only. After a verified test payment, rate the experience and ease of use in My account. You can describe one confusing step in the private note. Leave out credentials, wallet keys and personal details.

**Review process** — For each voluntary session, record the date, language, task completion and anonymized friction point privately. Keep simulator-only sessions separate from verified payments. Group repeated issues, link the improvement commit and repeat the same task with consent. Public ratings show the overall mean and count only after five distinct members rate the product. No participant results are implied by the automated tests.
