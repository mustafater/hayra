<p align="center"><img src="app/icon.svg" width="78" alt="HAYRA"></p>

# HAYRA

**Bir niyet, bin iyilik.** · **One intention, a thousand acts of kindness.**

**[Canlı demo](https://hayra.onrender.com/tr) · [Live demo](https://hayra.onrender.com/en)** · Stellar Testnet

[İngilizce demoyu izle / Watch in English (2:13)](https://cdn.jsdelivr.net/gh/mustafater/hayra@main/docs/hayra-demo.mp4) · [İndir / Download MP4](https://raw.githubusercontent.com/mustafater/hayra/main/docs/hayra-demo.mp4)

HAYRA ile bir kampanya seçin, test XLM ile bağış yapın ve ödemeyi Stellar üzerinde doğrulayın. Emanet bağışında kurumun sunduğu belgeyi ve ödeme koşullarını inceleyip cüzdanınızla onay verebilirsiniz.

Choose a campaign, donate test XLM and verify the payment on Stellar. With escrow, you can review the charity’s evidence and payment terms before signing the release.

**Stellar Testnet** · Gerçek para kullanılmaz. Only test funds are used.

[🇹🇷 Türkçe](#tr) · [🇬🇧 English](#en) · [Español](https://hayra.onrender.com/es) · [العربية](https://hayra.onrender.com/ar)

[Şeffaflık haritası](https://hayra.onrender.com/tr/transparency) · [Transparency map](https://hayra.onrender.com/en/transparency) · [Testnet işlemleri / Transactions](#testnet) · [Teknik rehber / Developer guide](#technical) · [MIT](LICENSE)

![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-103e35)
![Soroban](https://img.shields.io/badge/Soroban-WASM-ab782d)
![Rust](https://img.shields.io/badge/Rust-2021-333333)
![Next.js](https://img.shields.io/badge/Next.js-16-111111)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ed)

![Vitest line coverage](docs/images/coverage.svg)
[![HAYRA CI](https://github.com/mustafater/hayra/actions/workflows/ci.yml/badge.svg)](https://github.com/mustafater/hayra/actions/workflows/ci.yml)

<img src="docs/images/mobile-tr.jpg" alt="Türkçe mobil ana sayfa" width="260"> <img src="docs/images/mobile-en.jpg" alt="English mobile home page" width="260">

<a id="tr"></a>

## Türkçe

HAYRA, bir bağışın kampanya seçiminden ödeme doğrulamasına ve dağıtım takibine kadar nasıl ilerlediğini Stellar Testnet üzerinde gösterir. Bağışçı test XLM’yi doğrudan kuruma gönderebilir veya belirli koşullarla bir Soroban sözleşmesinde tutabilir.

**Testnet ortamı.** Yalnızca test bakiyesi, örnek kimlikler ve temsili belgeler kullanın. Yerel geliştirme sunucusunu internete açmayın. Proje gerçek bağış veya vekâlet kabul etmez. Kurumsal, hukuki veya dinî uygunluk onayı yoktur.

[Özellikler](#tr-features) · [Helal Bağış](#tr-escrow) · [Kurulum](#tr-install) · [Mimari ve akışlar](#technical) · [Testler](#tests)

![Türkçe ana sayfada örnek kampanyalar ve bağış seçenekleri](docs/images/hayra-tr.jpg)

<a id="tr-features"></a>

### Bağışçının yolculuğu

1. **Kampanya seçin.** Ana sayfada Tümü, Yardım ve Kurban filtreleriyle seçenekleri inceleyin. Giriş yapmanız gerekiyorsa seçtiğiniz kampanya oturum açıldıktan sonra yeniden açılır.
2. **Üyeliğinizi doğrulayın.** E-posta ve parolayla kaydolun, gelen kodu girin. Parola sıfırlamak için de e-posta kodu kullanılır. Google ile giriş yapılandırılabilir. İlk cüzdan girişinde hesap bilgilerini tamamlamanız istenebilir.
3. **Cüzdan bağlayın.** Freighter’da Testnet’i seçin. Hesabım ekranında bağlı cüzdanları görebilir ve ödemelerde kullanılacak varsayılan adresi seçebilirsiniz. Oturum imzası ile ödeme imzası ayrı adımlardır.
4. **Ödemeyi inceleyin.** Alıcıyı, tutarı ve ağ ücretini kontrol edin. Vekâletli kampanyalarda adına işlem yapılacak kişiyi belirtin ve vekâlet metnini onaylayın. İmzalı doğrudan ödemeyi sunucu Horizon üzerinden doğrular.
5. **Sonucu izleyin.** Bağışlarım ekranında işlem bağlantısını ve durum geçmişini açın. Yanıt gecikirse tekrar ödeme yapmadan önce mevcut işlemi sorgulayın. Eski vekâlet kayıtlarına erişmek için yönetici incelemesi istenebilir.

| Başlangıç kampanyaları | Test tutarı | Bağışçının seçimi |
| --- | --- | --- |
| Genel bağış, gıda yardımı, sadaka | Serbest | XLM tutarı |
| Adak, akika, şükür kurbanı | Her biri 100 XLM | İsim ve vekâlet onayı |
| Bayram kurbanı | Hisse başına 75 XLM | 1–7 hisse, isim ve vekâlet onayı |

**[Şeffaflık haritası](https://hayra.onrender.com/tr/transparency)** üzerinden kampanya ve tarih seçerek ödenen, emanette tutulan ve iade edilen tutarları inceleyin. “Örnek rotayı göster” ile Türkiye–Somali rotasını deneyin. Doğrulanmış ödemelerin PDF sertifikasındaki QR kodu, işlem kaydını açar. Vekâlet kabulü, kesim planı, kesim ve dağıtım aşamalarını yönetici bildirir. Emanet hareketleri kendi ekranında takip edilir.

**Yönetim.** Yönetici `/tr/admin/login` adresinde yetkili cüzdanıyla imza verir. Bu ayrı oturum üyelik veya e-posta kodu gerektirmez. Panelde kampanya oluşturma, fiyat ve çeviri düzenleme, yayını açma veya kapatma, üye arama, hesap askıya alma, bağış takibi, erişim taleplerini inceleme ve posta ayarları bulunur. Proje durumu ekranında teknik kontrolleri ve güvenlik incelemesinin ilerlemesini izleyebilirsiniz.

**Diller ve görünüm.** `/tr`, `/en`, `/es` ve `/ar` desteklenir. Menüdeki dil değişimi sayfayı yenilemeden uygulanır ve tercih cihazda, oturum açıksa hesapta saklanır. Dil içeren bir bağlantıyı açmak kayıtlı tercihi değiştirmez. Eksik kampanya çevirilerinde Türkçe kullanılır. Arapça sağdan sola gösterilir. Mobil menü ve açık, koyu veya sistem teması seçilebilir. Kampanya servisine ulaşılamadığında da temayı değiştirebilirsiniz. Oturum yüklenemezse tarayıcı izin verdiği sürece tercih bu cihazda saklanır.

<a id="tr-escrow"></a>

### Helal Bağış ve aileye dağıtım

`/tr/halal` ekranında kampanyayı seçin. En fazla 12 aile bireyi için ad, yakınlık, Stellar adresi ve isteğe bağlı e-posta girin. Payları ve koşulları kontrol edip onaylayın. **Planı kaydetmek para taşımaz.** Sözleşme yapılandırıldığında önce planı, ardından emanete yatırma işlemini imzalarsınız. Alıcılar ve tutarlar yatırma sonrasında sabitlenir.

| Durum | Sonuç |
| --- | --- |
| İlk 30 gün | Yönetici tamamlanma belgesini sunar. Bağışçı belgeyi inceleyip imzalarsa kurum ödeme alır. |
| Sonraki 30 gün | İade otomatik değildir. Bağışçı emanette kalan bakiyeyi cüzdan imzasıyla geri alabilir. |
| İade süresi doldu | Çekilmeyen bakiye ayrı bir işlemle önceden onaylanan aile hediyesi olarak dağıtılabilir. |
| Vefat bildirimi | Yönetici belgeyle bildirim yapınca olağan ödeme akışı durur. Bağımsız doğrulayıcı güncel hak sahiplerini, belgeleri ve payları inceler. |
| Doğrulama ve itiraz | Doğrulayıcının imzasıyla 14 günlük itiraz süresi başlar. İtiraz dağıtımı dondurur. Bildirim reddedilirse yalnızca bağışçı iade alabilir. |

**Örnek paylaşım.** Yalnızca iki oğul ve bir kızın pay aldığı 1.000 test XLM için ağırlıklar 2, 2 ve 1 olur. Paylar sırasıyla 400, 400 ve 200 XLM’dir. Otomatik hesap en az bir oğul bulunan ve desteklenen eş, anne, baba ve çocuk ilişkileriyle sınırlı örnekleri kapsar. Sabit paylar önce ayrılır. Diğer aile yapıları, borç, vasiyet veya özel durumlarda uzman tarafından hazırlanan ağırlıklar incelemeye gönderilir. Hak sahipleri değişmişse dağıtımı onaylamayın. Sistem yatırılmış bir planı yeni mirasçılara otomatik uyarlamaz.

Bağımsız doğrulayıcı tanımlı cüzdanıyla üye girişi yaparak `/tr/halal` ekranında inceleme yapar. Yönetici `/tr/admin/halal` üzerinden belgeleri ve işlem geçmişini yönetir. Uygulama aile bilgilerini ve belgeleri şifreli saklar. Zincirdeki ödeme adresleri ve tutarlar herkese açıktır. Bildirimler plan geçmişine kaydedilir. E-posta gönderimi ve zamanlanmış dağıtımlar için [arka plan çalışanı](#worker) gerekir.

<a id="tr-install"></a>

### Cüzdansız deneme ve bildirimler

[Simülatörü aç](https://hayra.onrender.com/tr/simulator) · [Emanet ve ödeme rehberi](docs/demo.md)

![Örnek aileye 300 test XLM dağıtımını gösteren emanet simülatörü](docs/images/escrow-simulator-tr.png)

**Yeni aile bireyi ekle** düğmesine basın. Yeni satırda **Yakınlık seçiniz** alanındaki oku kullanarak aile bireyini seçin. Seçim yapana veya boş satırı kaldırana kadar paylar ve sonraki adım beklemede kalır.

Yerel uygulamada `/tr/simulator` sayfasını açın. Örnek aileyi ve tutarı değiştirip çift onaylı ödemeyi, iadeyi, süre sonunda dağıtımı veya vefat incelemesini adım adım izleyin. Örneğin 300 XLM için bir oğul ve bir kız seçtiğinizde örnek dağıtım 200 ve 100 XLM olur. Simülatör kayıt açmaz ve işlem imzalamaz. Süre dolunca ilgili işlem yapılabilir hale gelir. Uzman incelemesi gerektiren aileler için tahmin gösterilmez.

İade başlangıcına, dağıtım tarihine veya itiraz süresinin sonuna 7, 3 ve 1 gün kala hatırlatma oluşturulur. Üye menüsündeki zil, kayıtlı emanet durumuna göre onay bekleyen teklifleri ve süre hatırlatmalarını gösterir. Doğrulanmış doğrudan ödeme veya tamamlanmış emanet sonrasında Hesabım bölümünde puanınızı güncelleyebilirsiniz. Özel not şifrelenir ve yönetici tarafından okunabilir. Beş farklı üye puan verdiğinde yalnızca genel puan ortalaması ve değerlendirme sayısı yayımlanır. Şeffaflık ekranı her 30 saniyede bir yenilenir ve ödeme yapan üye sayısını cüzdan sayısından ayrı hesaplar.

### Yerel kurulum

Ubuntu’da Docker Engine ve Compose v2 veya WSL entegrasyonu etkin Docker Desktop kullanın. Git ve OpenSSL gerekir. İlk indirme birkaç GB olabilir.

```bash
git clone https://github.com/mustafater/hayra.git
cd hayra
bash baslat.sh
```

Betik ilk çalıştırmada yerel ayarları oluşturur, PostgreSQL’i başlatır, bağımlılıkları kurar, şemayı ve yedi örnek kampanyayı hazırlar, derler ve testleri çalıştırır. [Türkçe ana sayfayı açın](http://localhost:3000/tr). 3000 doluysa `.env` içinde `HAYRA_PORT=3100` belirleyin, betiği yeniden çalıştırın ve [3100 portunu kullanın](http://localhost:3100/tr).

Sonraki açılışlar için `docker compose up -d`, durum için `docker compose ps -a`, durdurmak için `docker compose down` kullanın. PostgreSQL verileri `hayra_data` biriminde kalır. Aşağıdaki [geliştirici rehberi](#technical) yapılandırmayı, testleri ve sorun gidermeyi iki dilde açıklar.

---

<a id="en"></a>

## English

HAYRA demonstrates a donation journey on Stellar Testnet, from choosing a campaign to verifying payment and tracking distribution. Donors can send test XLM directly to a charity or hold it in a Soroban smart contract until agreed conditions are met.

**Testnet environment.** Use test balances, fictional identities and sample documents. Keep your local development server private. HAYRA does not accept real donations or religious mandates. It carries no institutional, legal or religious endorsement.

[Features](#en-features) · [Halal donation](#en-escrow) · [Installation](#en-install) · [Architecture and flows](#technical) · [Tests](#tests)

![English homepage with sample donation campaigns](docs/images/hayra-en.jpg)

<a id="en-features"></a>

### The donor journey

1. **Choose a campaign.** Browse all campaigns or filter by aid or sacrifice. If you need to sign in, HAYRA reopens the selected campaign after login.
2. **Verify your account.** Register with an email and password, then enter the emailed code. Password resets also use email codes. Google sign-in is optional. First-time wallet users may need to complete registration.
3. **Connect a wallet.** Select Testnet in Freighter. In My account, review linked wallets and choose the default payment address. Signing in and authorizing a payment are separate steps.
4. **Review the payment.** Check the destination, amount and network fee. For a sacrifice campaign, name the person represented and accept the authorization. The server verifies the signed direct payment through Horizon.
5. **Track the result.** Open My donations for the transaction link and status history. If confirmation is delayed, check the existing transaction before paying again. Access to older authorization records may require an administrator’s review.

| Seed campaigns | Test amount | Donor input |
| --- | --- | --- |
| General donation, food aid, voluntary charity | Flexible | XLM amount |
| Votive, newborn and thanksgiving sacrifices | 100 XLM each | Name and authorization |
| Eid sacrifice | 75 XLM per share | 1–7 shares, name and authorization |

**[Transparency map](https://hayra.onrender.com/en/transparency)** lets you filter payments, escrow balances and refunds by campaign and date. Choose “Preview a route” to see the Türkiye–Somalia example. Scan the QR code on a verified payment’s PDF certificate to open its transaction record. The administrator reports acceptance of the mandate, scheduling, sacrifice and distribution. Escrow activity has its own history.

**Administration.** At `/en/admin/login`, the administrator signs with the authorized wallet. This independent session requires no member account or email code. Administrators can create campaigns, edit prices and translations, toggle visibility, search and suspend members, track donations, review access requests and configure email. Project status tracks technical checks and security review progress.

**Languages and display.** Routes support `/tr`, `/en`, `/es` and `/ar`. Switching languages updates the page without a reload and saves the choice on the device and in the signed-in account. Opening a localized link leaves the saved preference intact. Missing campaign translations fall back to Turkish. Arabic uses right-to-left layout. A mobile menu and light, dark and system themes are available. You can still switch themes if the campaign service is unavailable. If the session cannot load, your browser saves the choice on this device when storage is allowed.

<a id="en-escrow"></a>

### Halal donation and family distribution

At `/en/halal`, choose a campaign. Enter a name, relationship, Stellar address and optional email for up to 12 family members. Review the amounts and consent to the terms. **Saving a plan moves no funds.** Once the contract is configured, sign the plan and then the deposit. Recipients and amounts become fixed at deposit.

| Stage | Outcome |
| --- | --- |
| First 30 days | The administrator submits evidence of completion. The donor reviews and signs it to release the funds to the charity. |
| Following 30 days | Refunds require the donor’s wallet signature. No refund runs automatically. |
| Refund window closed | A separate transaction can distribute unclaimed funds as a previously authorized family gift. |
| Death reported | An administrator submits evidence and freezes the ordinary payment flow. An independent reviewer checks current beneficiaries, documents and shares. |
| Verification and objections | The reviewer’s signature opens a 14-day objection period. A dispute freezes distribution. If the report is rejected, only the donor can claim a refund. |

**Example allocation.** When the only beneficiaries are two sons and one daughter, weights of 2, 2 and 1 split 1,000 test XLM into 400, 400 and 200 XLM. Automatic calculation covers supported examples with at least one son and may include daughters, spouses and parents. Fixed shares are allocated first. Submit expert-prepared weights for review if there are other family arrangements, debts, wills or special circumstances. Withhold approval if beneficiaries have changed. Funded plans cannot automatically reassign shares to new heirs.

The independent reviewer signs in as a member with the configured wallet and uses `/en/halal`. Administrators manage documents and activity at `/en/admin/halal`. Family information and documents are encrypted in storage. Payment addresses and amounts are public on the ledger. Notices appear in the plan history. Email delivery and scheduled distributions require the [background worker](#worker).

<a id="en-install"></a>

### Wallet-free walkthrough and reminders

[Open the simulator](https://hayra.onrender.com/en/simulator) · [Screenshot](docs/images/escrow-simulator-tr.png) · [Walkthrough](docs/demo.md)

Select **Add family member**, then use the arrow in **Select relationship** to choose a relative. The simulator pauses the calculation and the next step until you choose a relationship or remove the empty row.

Open `/en/simulator` locally. Change the sample family and amount, then step through dual approval, a refund, distribution after expiry or a death review. A sample 300 XLM split between one son and one daughter gives 200 and 100 XLM. The simulator saves no plan and signs no transactions. Deadlines unlock actions. Cases requiring expert review have no estimated split.

Reminders cover the last 7, 3 and 1 days before the refund window opens, distribution becomes available or the appeal period ends. The member bell shows approval requests and deadline reminders based on stored escrow state. Members with a verified payment or completed escrow can edit their rating in My account. Administrators can read the encrypted private note. After five distinct members rate the product, the public report shows only the overall mean and count. It refreshes every 30 seconds and counts paying members separately from wallets.

### Local installation

Use Docker Engine with Compose v2 on Ubuntu, or Docker Desktop with WSL integration enabled. Install Git and OpenSSL. Initial downloads may take several GB.

```bash
git clone https://github.com/mustafater/hayra.git
cd hayra
bash baslat.sh
```

On the first run, the script creates local settings, starts PostgreSQL, installs dependencies, prepares the schema and seven sample campaigns, builds the app and runs tests. [Open the English homepage](http://localhost:3000/en). If port 3000 is occupied, set `HAYRA_PORT=3100` in `.env`, rerun the script and [open port 3100](http://localhost:3100/en).

Use `docker compose up -d` to restart, `docker compose ps -a` to check status and `docker compose down` to stop. PostgreSQL data persists in the `hayra_data` volume. The [developer guide](#technical) below covers configuration, testing and troubleshooting in both languages.

---

<a id="testnet"></a>

## Stellar Testnet işlemleri / Transactions

**TR** · Aşağıdaki iki örnek ayrı bir yerel veritabanıyla gerçekleştirildi. İlkinde bağışçı 1 test XLM gönderdi. İkincisinde sözleşmeye 1 test XLM yatırdı. Yönetici ödeme teklifini güncelledi ve bağışçı son teklifi imzaladı. Sözleşme kuruma bir kez ödeme yaptı. Testnet sıfırlandığında geçmiş kayıtlar erişilemez hâle gelebilir.

**EN** · These examples used a local database separate from the public demo. The donor sent 1 test XLM directly and deposited another 1 test XLM into escrow. The administrator revised the proposal. The donor signed the latest terms and the contract paid the charity once. Testnet resets may remove historical records.

[İşlem doğrulama rehberi / Verification guide](docs/full-orbit.md) · [Soroban contract](contracts/halal-donation/src/lib.rs) · [Contract tests](contracts/halal-donation/src/test.rs)

| Stellar Testnet · 30 December 2026 UTC | Explorer |
|---|---|
| Soroban escrow v2 | [`CBQXXF6LW4FPZ4TUSJDFOOLCMTVRCWAJVTJLRKUQMEO25VXAV52IJYZE`](https://stellar.expert/explorer/testnet/contract/CBQXXF6LW4FPZ4TUSJDFOOLCMTVRCWAJVTJLRKUQMEO25VXAV52IJYZE) |
| Deploy · 14:41:42 | [`c6ed3f0b78a5c9b3907547a21d2394c0e36e6fc0866a958eafb11feebbacae78`](https://stellar.expert/explorer/testnet/tx/c6ed3f0b78a5c9b3907547a21d2394c0e36e6fc0866a958eafb11feebbacae78) |
| General donation · 14:43:27 | [`e70a08aa3ffba60dceef20b678c1d2566d036c3064091ce6cf40cb52d3208455`](https://stellar.expert/explorer/testnet/tx/e70a08aa3ffba60dceef20b678c1d2566d036c3064091ce6cf40cb52d3208455) |
| Escrow plan · 15:56:52 | [`1605c9499000b550b8ed8ef3b3dfe93d9f230289add5d8f01a86b247e85549ec`](https://stellar.expert/explorer/testnet/tx/1605c9499000b550b8ed8ef3b3dfe93d9f230289add5d8f01a86b247e85549ec) |
| Escrow deposit · 15:56:57 | [`cc38c8f91aa9abdf8137205b0483f966404f66e7357460557ec432fedc71fd3b`](https://stellar.expert/explorer/testnet/tx/cc38c8f91aa9abdf8137205b0483f966404f66e7357460557ec432fedc71fd3b) |
| Admin approval · 17:03:37 | [`7f533a02537af50b95fac8faace286bbe1d9745f7129827f870b72827519d498`](https://stellar.expert/explorer/testnet/tx/7f533a02537af50b95fac8faace286bbe1d9745f7129827f870b72827519d498) |
| Donor approval and release · 17:07:07 | [`78fe7c560484f7b9ff0d85570eff3bb806b0e1a85865cca8bdeb6be33ff09d09`](https://stellar.expert/explorer/testnet/tx/78fe7c560484f7b9ff0d85570eff3bb806b0e1a85865cca8bdeb6be33ff09d09) |
| Testnet recipient | [`GCTKELG4K7GXUVQALRSR5N26B6QTALZNSCKJIEQV7EMBVZIWV4FPA6QU`](https://stellar.expert/explorer/testnet/account/GCTKELG4K7GXUVQALRSR5N26B6QTALZNSCKJIEQV7EMBVZIWV4FPA6QU) |

### Doğrudan ödeme testi / Direct payment test

**31 December 2026 · 11:20:27 UTC · Stellar Testnet · Ledger 6538473**

[1 XLM · Stellar Explorer ↗](https://stellar.expert/explorer/testnet/tx/4be74ab151c803e801afe303aeee3ee0e12774e9a31cc797907efcfb7081ffd6)

**TR** — Playwright, iki geçici Testnet hesabıyla genel bağış akışını çalıştırdı. Horizon işlem başarısını, tutarı ve alıcıyı doğruladı. HAYRA aynı işlem kimliğini üyenin bağış geçmişinde gösterdi. Bu deneme yukarıdaki emanet ödemesinden ayrıdır.

**EN** — Playwright exercised the general donation flow with two temporary Testnet accounts. Horizon confirmed a successful payment with the expected amount and recipient. HAYRA recorded the same transaction hash in the member’s history. This run is separate from the escrow release above.

**Read-only verification / Salt okunur doğrulama** · Node.js 22

```sh
npm ci
node scripts/verify-orbit.mjs
```

<a id="technical"></a>

## Geliştirici rehberi / Developer guide

[Kullanım / User guide](docs/guide.md) · [Örnek akış / Walkthrough](docs/demo.md) · [Mimari / Architecture](docs/architecture.md) · [Güvenlik / Security](docs/security.md) · [Render + Neon](docs/render.md) · [CI/CD](.github/workflows/ci.yml)

**TR** · [Olay indeksleyici](services/indexer.ts) doğrulanan sözleşme olaylarını kaldığı yerden okur. [Metrik](docs/images/metrics.png) ve [izleme](docs/images/monitoring.png) görselleri izole test verileri içerir. Yönetici, [geri bildirim formundan](scripts/onboarding.gs) gelen yanıtları özel bir Excel dosyasıyla işleyebilir.

**EN** · The [event indexer](services/indexer.ts) resumes from its saved cursor. [Metrics](docs/images/metrics.png) and [monitoring](docs/images/monitoring.png) screenshots use isolated test data, including intentional access denials and simulated contract outcomes. Administrators can import responses from the [feedback form](scripts/onboarding.gs) using a private workbook.

[Akışlar / Flows](#flows) · [Ayarlar / Settings](#settings) · [Soroban](#worker) · [API](#api) · [Testler / Tests](#tests) · [Sorun giderme / Troubleshooting](#help)

<a id="flows"></a>

### Sistem mimarisi / Architecture

```mermaid
flowchart LR
  UI["Next.js · React"] --> API["Route handlers"]
  UI <--> W["Freighter / WalletConnect"]
  API --> S["Servisler / Services"]
  S --> DB["Prisma · PostgreSQL"]
  S --> H["Horizon · Testnet"]
  S --> R["Stellar RPC"]
  R --> C["Soroban · Rust"]
  C --> X["XLM Stellar Asset Contract"]
  Job["Zamanlayıcı / Worker"] --> API
  S --> Mail["Gmail API / SMTP / Local mail"]
```

#### Doğrudan bağış / Direct donation

```mermaid
sequenceDiagram
  actor D as Bağışçı / Donor
  participant A as HAYRA
  participant W as Cüzdan / Wallet
  participant H as Horizon
  D->>A: Kampanya ve tutar / Campaign and amount
  A->>H: Hesapları kontrol et / Check accounts
  A-->>D: Alıcı, tutar, ücret / Recipient, amount, fee
  D->>W: İmzala / Sign
  W-->>A: İmzalı işlem / Signed XDR
  A->>H: Gönder ve doğrula / Submit and verify
  alt Onaylandı / Confirmed
    A-->>D: İşlem bağlantısı / Transaction link
  else Belirsiz / Unknown
    D->>A: Aynı işlemi sorgula / Check the same hash
  end
```

#### Emanet ve iade / Escrow and refund

```mermaid
flowchart TD
  A["Planı kaydet / Save plan"] --> B["Planı imzala / Sign plan"]
  B --> C["Emanete yatır / Deposit"]
  C --> D{"İlk 30 gün / First 30 days"}
  D -->|Belge ve onay / Proof and approval| E["Kuruma ödeme / Charity payment"]
  D -->|Süre doldu / Deadline| F{"30 günlük iade / 30-day refund window"}
  F -->|İmzalı talep / Signed claim| G["İade / Refund"]
  F -->|Süre doldu / Deadline| H["Aile hediyesi / Family gift"]
  C -.-> I["Vefat incelemesi / Death review"]
```

#### Vefat incelemesi / Death review

```mermaid
flowchart TD
  A["Yönetici bildirimi / Admin report"] --> B["Ödemeleri durdur / Freeze payments"]
  B --> C["Bağımsız inceleme / Independent review"]
  C -->|Onay / Approval| D["14 gün / 14 days"]
  C -->|İtiraz / Dispute| E["Askıda / Frozen"]
  D -->|İtiraz / Dispute| E
  D -->|İtiraz yok / No objection| F["Onaylı payları dağıt / Pay approved shares"]
  E -->|Bildirim reddedildi / Report rejected| G["Bağışçı iadeyi imzalar / Donor signs refund"]
```

<a id="settings"></a>

### Yapılandırma / Configuration

[.env.example](.env.example) · [Compose](compose.yaml) · [Başlatma betiği / Startup script](baslat.sh)

**TR** — Değerleri yerel `.env` dosyasında tutun. Değişikliklerden sonra `bash baslat.sh` çalıştırın. VS Code üzerinden geliştirme için ilk kurulumdan sonra proje kökünde aşağıdaki komutları kullanın. Terminalin bildirdiği portu açın.

**EN** — Keep values in your local `.env`. Rerun `bash baslat.sh` after changes. For development in VS Code, run the following from the project root after initial setup. Use the port shown in the terminal.

```bash
docker compose up -d postgres
npm run dev
```

| Değişken / Variable | Türkçe | English |
| --- | --- | --- |
| `HAYRA_PORT`, `APP_ORIGIN` | Docker portu ve uygulama adresi. Varsayılan port 3000. | Docker port and application origin. Default port 3000. |
| `POSTGRES_PASSWORD`, `DATABASE_URL` | Yerel Prisma bağlantısı aynı parolayla `127.0.0.1:55432` kullanır. | Host Prisma connects to `127.0.0.1:55432` with the same password. |
| `ADMIN_WALLET` | Tek yöneticinin açık adresi. Boşsa yönetim kapalıdır. | Sole administrator’s public address. Leave empty to disable admin access. |
| `STELLAR_RECIPIENT` | Yönetici adresinden farklı, etkin kurum hesabı. Doğrudan ödeme için gereklidir. | Funded charity account distinct from the admin. Required for direct payments. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | İsteğe bağlı Reown kimliği. Varsayılan cüzdan Freighter. | Optional Reown project ID. Freighter is available by default. |
| `GOOGLE_CLIENT_ID` | İsteğe bağlı Google girişi. | Optional Google sign-in. |
| `LOCAL_MAIL` | Yerel modda SMTP yoksa kodlar `.local-mail/` dizinine yazılır. | Local mode writes codes to `.local-mail/` when SMTP is absent. |
| `SMTP_URL`, `MAIL_FROM` | Panelde kayıtlı ayar yoksa kullanılan SMTP ve gönderen. | SMTP and sender fallback when no saved panel settings exist. |
| `MAIL_KEY` | Betiğin oluşturduğu şifreleme anahtarı. Veritabanı yedeğinden ayrı koruyun. | Script-generated encryption key. Back it up separately from the database. |
| `HAYRA_ESCROW_ID` | Eski emanet sözleşmesi. | Legacy contract for existing records. |
| `HAYRA_ESCROW_V2_ID` | Çift onaylı yeni sözleşme. | New two-approval contract. |
| `NEXT_PUBLIC_FEEDBACK_FORM` | Google Form yanıt adresi. | Google Form respondent URL at build time. |
| `HAYRA_REVIEWER` | Bağımsız doğrulayıcının açık adresi. | Independent reviewer’s public address. |
| `HAYRA_CRON_TOKEN` | Zamanlayıcı için en az 32 karakterlik rastgele değer. | Random worker credential of at least 32 characters. |
| `HAYRA_RELAYER_SECRET` | Yalnızca ağ ücreti ödeyen ayrı Testnet hesabının gizli anahtarı. | Secret key of a separate Testnet fee-paying account. |

**TR** — Freighter’da standart tek imzalı bir G hesabı seçin ve [Friendbot](https://friendbot.stellar.org/) ile test bakiyesi edinin. Mobil cüzdan Stellar Testnet ve işlem imzasını desteklemeli. Yönetim → E-posta ekranında Gmail adresi ve 16 karakterlik uygulama şifresiyle 465 veya 587 portunu doğrulayın. Başarılı doğrulama sonrası kaydedilen ayarlar önceliklidir. `MAIL_KEY` kaybolursa kayıtlı posta şifresi, aile verileri ve belgeler açılamaz.

**EN** — Select a standard single-signature G account in Freighter and obtain test funds through [Friendbot](https://friendbot.stellar.org/). A mobile wallet must support Stellar Testnet and transaction signing. In Admin → Email, verify port 465 or 587 with a Gmail address and a 16-character app password. Successfully saved settings take priority. Losing `MAIL_KEY` prevents recovery of stored SMTP credentials, family data and documents.

<a id="worker"></a>

### Soroban ve Rust / Soroban and Rust

**TR** — Rust, `wasm32v1-none` hedefi ve Stellar CLI gerekir. Aşağıdaki komutlar yerel test ve derleme içindir. Testnet’e yayımlamak için [kurucu adresleri ve dağıtım komutunu](contracts/halal-donation/README.md) inceleyin. Kurum, yönetici ve doğrulayıcı için farklı hesaplar kullanın.

**EN** — Install Rust, the `wasm32v1-none` target and Stellar CLI. The commands below test and compile locally. For Testnet deployment, supply distinct admin, charity and reviewer accounts in the [constructor and deployment example](contracts/halal-donation/README.md). Set `HAYRA_ESCROW_V2_ID` to the resulting contract ID. Keep the old ID for existing records.

```bash
rustup target add wasm32v1-none
cargo test --locked --manifest-path contracts/halal-donation/Cargo.toml
cargo build --locked --manifest-path contracts/halal-donation/Cargo.toml --release --target wasm32v1-none
```

| [Rust](contracts/halal-donation/src/lib.rs) | Türkçe | English |
| --- | --- | --- |
| `settings`, `get_status` | Rol adreslerini ve kayıt durumunu oku. | Read role addresses and record state. |
| `create_donation`, `update_beneficiaries` | Plan oluştur veya yatırma öncesinde payları güncelle. | Create a plan or amend shares before funding. |
| `deposit` | XLM’yi kilitle ve süreleri başlat. | Hold XLM and start the deadlines. |
| `evidence`, `confirm_completion` | Kurumun kanıtını kaydet ve bağışçı onayıyla öde. | Record proof and pay upon donor approval. |
| `refund` | Uygun bakiyeyi bağışçıya iade et. | Return eligible funds to the donor. |
| `report_death`, `verify_death` | Vefat incelemesini ve ardından itiraz süresini başlat. | Open a death review and then the objection period. |
| `dispute`, `reject_report` | Dağıtımı durdur veya reddedilen bildirimde iadeyi aç. | Freeze distribution or enable a refund after rejection. |
| `distribute` | Süre ve durum uygunsa onaylı adreslere ödeme yap. | Pay the approved addresses when state and deadlines allow. |

**TR** — Yapılandırma sonrası proje kökünde ayrı bir terminalde `npm run escrow:worker` çalıştırın. Çalışan varsayılan olarak 3100 portuna bağlandığından `HAYRA_PORT` değerini web servisiyle eşleştirin. Dakikada bir durumları ve posta kuyruğunu kontrol eder. 7, 3 ve 1 gün kala hatırlatmalar oluşturabilir. Süre dolması tek başına ödeme göndermez. Çalışan veya yetkili panel işlemi sözleşmeyi çağırır.

**EN** — After configuration, run `npm run escrow:worker` in a separate terminal at the project root. Match `HAYRA_PORT` to the web service because the worker defaults to 3100. It polls status and the mail queue every minute and can schedule reminders 7, 3 and 1 day before deadlines. A deadline alone does not submit a payment. The worker or an authorized panel action invokes the contract.

<a id="api"></a>

### Kaynak kodu ve API / Source and API

[Next.js](app/) · [Arayüz / UI](components/) · [Servisler / Services](services/) · [Ortak kod / Libraries](lib/) · [Prisma](prisma/schema.prisma) · [Diller / Locales](locales/) · [Testler / Tests](tests/)

| HTTP | Yol / Path | İşlev / Purpose |
| --- | --- | --- |
| GET | `/api/campaigns` | Kampanyalar ve genel toplamlar / Campaigns and public totals |
| POST | `/api/auth/register`, `/api/auth/verify`, `/api/auth/login` | Kayıt ve giriş / Registration and login |
| POST | `/api/wallet/challenge`, `/api/wallet/login` | İmzalı üye girişi / Signed member login |
| POST | `/api/donations/prepare`, `/api/donations/submit`, `/api/donations/check` | Ödemeyi hazırla, gönder, sorgula / Prepare, submit and check payment |
| GET | `/api/donations/mine` | Üyenin geçmişi / Member history |
| POST | `/api/admin/auth/challenge`, `/api/admin/auth/login` | Ayrı yönetici oturumu / Independent admin session |
| GET | `/api/admin/overview`, `/api/admin/members`, `/api/admin/donations` | Yönetici verileri / Admin data |
| POST | `/api/escrow` | Plan, belge ve imzalı işlemler / Plans, documents and signed calls |
| POST | `/api/escrow/tick` | Bearer anahtarlı zamanlayıcı / Bearer-authenticated worker |

[İstek eşlemeleri / Request mappings](lib/endpoints.ts) · [Emanet işlemleri / Escrow operations](services/escrow.ts)

<a id="tests"></a>

### Yerel önizleme / Local preview

**TR** — Mevcut yerel veritabanını yedekledikten sonra aşağıdaki eklemeli SQL dosyasını uygulayın. Yeni test veritabanında `npm run db` yeterlidir. Yerel posta için `APP_ORIGIN=http://localhost:3000`, `PORT=3000`, `LOCAL_MAIL=1`, boş `SMTP_URL` ve `HAYRA_PREVIEW_ONLY=1` kullanın. Ayrı test veritabanında gerçek gönderici ve zincir anahtarları kullanmayın. Zilden e-posta önizlemesini açabilirsiniz. Bu modda yetkili `POST /api/escrow/tick` çağrısı yalnızca `.local-mail/escrow/` dizinine HTML ve metin örneklerini yazar.

**EN** — Back up an existing local database before applying this additive patch. Fresh QA databases only need `npm run db`. Use an isolated database without sender credentials or chain keys. Set the localhost values above to preview email from the bell. In preview-only mode the authenticated escrow tick writes local HTML and plain text files without sending messages or submitting transactions.

```bash
npx prisma db execute --schema prisma/schema.prisma --file prisma/experience.sql
npx prisma generate
```

### Testler / Tests

<!-- ci-results:start -->
| Test grubu / Suite | Önceki / Previous | Son doğrulama / Latest verified |
|---|---:|---:|
| Vitest · API, services, PostgreSQL | 58 | 101 |
| Playwright · local | 47 | 48 |
| Rust · Soroban | 14 | 14 |
| **CI toplamı / CI subtotal** | **119** | **163** |
| Playwright · Stellar Testnet (ayrı / separate) | 1 | 1 |
| **Toplam / Total** | **120** | **164** |

| V8 · CI | Kapsam / Coverage |
|---|---:|
| Satırlar / Lines | **97.38%** (1,302 / 1,337) |
| Fonksiyonlar / Functions | 96.12% |
| Karar dalları / Branches | 92.22% |
<!-- ci-results:end -->

**TR** — [GitHub Actions](https://github.com/mustafater/hayra/actions/workflows/ci.yml) aile bireyi seçimini dört dilde ve kampanya servisi çalışmadığında tema değişimini test eder. Toplama ayrıca daha önce doğrulanmış [1 XLM Testnet transferi](#testnet) dahildir. CI bu transferi atlar.

**EN** — [GitHub Actions](https://github.com/mustafater/hayra/actions/workflows/ci.yml) tests family selection in four languages and theme switching during a campaign service outage. The combined total includes a previously verified [1 XLM Testnet transfer](#testnet). CI skips that transfer.

[Vitest yapılandırması / Vitest configuration](vitest.config.mts) · En düşük satır kapsamı / Minimum line coverage **90%**. Vitest 3 ve 5 farklı satır kümelerini ölçer. Compare results using the same Vitest version.

#### Güvenlik taramaları / Security scans

| Yerel tarama / Local scan | Bulgular / Findings |
|---|---|
| npm audit | 18 · 0 critical, 0 high, 4 moderate, 14 low |
| npm audit --omit=dev | 18 · 0 critical, 0 high, 4 moderate, 14 low |
| cargo audit | 1 · RUSTSEC-2026-0387 |
| Gitleaks · Git history and project files | 0 |

**TR** — Bağımlılık bulguları açık. İlk iki satır birbiriyle örtüşür. Kalan bulgular ve inceleme adımları [güvenlik belgesinde](docs/security.md) yer alır. Sonuçlar bir güvenlik onayı anlamına gelmez.

**EN** — Dependency findings remain open. The two npm rows overlap. See [dependency notes and review scope](docs/security.md). These figures are a scan snapshot and do not certify the application as secure.

#### Çalıştırma / Running tests

**TR** — Yalıtılmış test ortamında `npm run coverage` komutu `lib`, `services` ve `app/api` için V8 kapsamını ölçer. Ana dalda web ve Soroban testleri geçtiğinde tablo ve rozet otomatik güncellenir. Arayüz ve Rust testleri kapsam oranına dahil değildir. CI raporunda `coverage/index.html` ve `lines.svg` bulunur. Ayrı [güvenlik iş akışı](.github/workflows/security.yml) npm, Cargo ve Git geçmişini tarar.

**EN** — Run `npm run coverage` with the isolated test environment from [CI](.github/workflows/ci.yml). The badge captures measured line coverage of lib, services and API routes, excluding browser and Rust tests. The tables and badge update automatically after both web and Soroban checks pass on `main`. The separate security workflow checks both lockfiles and scans Git history for secrets.

**TR** — İlk kurulumun ardından proje kökünde çalıştırın. `test-local.sh` geçici veritabanı ve yerel posta ile Vitest ve Playwright çalıştırır. Çıkışta kendi veritabanını kaldırır. Gerçek Testnet transfer testi varsayılan olarak atlanır.

**EN** — Run from the project root after setup. `test-local.sh` runs Vitest and Playwright using local mail and a temporary database, then drops that database on exit. The live Testnet transfer test is skipped by default.

```bash
docker compose exec -T web npm run check
bash test-local.sh
```

<details>
<summary>İsteğe bağlı ağ testi / Optional live network test</summary>

**TR** — Aşağıdaki komut etkin Genel bağış kampanyasına 1 test XLM gönderir ve şeffaflık toplamını değiştirir. Testnet sıfırlanabilir. İlk kurulumda `LIVE_TESTNET=1` seçilirse boş kurum adresi için betik yeni bir test hesabı oluşturup Friendbot ile fonlamayı deneyebilir. Üretilen hesabın özel anahtarı saklanmaz.

**EN** — The command below sends 1 test XLM to the active general donation campaign and changes the transparency total. Testnet can reset. Running initial setup with `LIVE_TESTNET=1` and an empty recipient may generate a new test account and attempt Friendbot funding. The generated private key is discarded.

```bash
docker compose exec -e LIVE_TESTNET=1 web npm run e2e
```

</details>

<a id="help"></a>

### Sorun giderme / Troubleshooting

| Belirti / Symptom | Türkçe | English |
| --- | --- | --- |
| `GET /api/campaigns 503` | `docker compose ps -a` ile PostgreSQL’i kontrol edin. Durmuşsa `docker compose up -d postgres` çalıştırın. | Check PostgreSQL with `docker compose ps -a`. If stopped, run `docker compose up -d postgres`. |
| `DATABASE_URL` | Proje kökündeki `.env` dosyasında bağlantı adresini kontrol edip geliştirme sunucusunu yeniden başlatın. | Check the connection URL in the root `.env` and restart the dev server. |
| Gmail API | [Render üzerinde Gmail bağlantısı](docs/render.md#gmail-api) | [Connect Gmail on Render](docs/render.md#gmail-api) |
| SMTP | Gmail uygulama şifresini, gönderen adresini ve portu doğrulayın. | Verify the Gmail app password, sender and port. |
| Soroban | Sözleşme adresini ve üç rolün kurucu adresleriyle eşleştiğini kontrol edin. | Check the deployed contract ID and all three roles against the constructor. |
| Geciken ödeme / Delayed payment | Bağışlarım veya Helal Bağış ekranından işlemi sorgulayın. | Check the existing transaction under My donations or Halal donation. |

[↑ Türkçe](#tr) · [↑ English](#en)

## Şeffaflık ve QR sertifikaları / Transparency and QR certificates

**TR** · `/tr/transparency` her 30 saniyede uygulamadaki son kayıtları okur. UTC tarih filtresi bağışın oluşturulduğu veya emanete yatırıldığı dönemi seçer. Her bağış tek bir güncel durumla sayılır. Yönetici kampanya ekranında isteğe bağlı hedef ülkeyi belirler. Geçmiş kayıtlara geriye dönük ülke atanmaz. Harita kampanyanın hedefini gösterir. Teslimatı kanıtlamaz.

Bağışlarım veya Helal Bağış ekranında doğrulanmış ödeme için PDF indirilebilir. QR kod, ödeme işleminin Testnet kaydını kontrol eder. Belge resmî makbuz değildir. Yerel bir adres içeren QR kod yalnızca o adrese erişebilen cihazda çalışır.

**EN** · `/en/transparency` refreshes application records every 30 seconds. UTC filters select the funding period. Totals count a contribution once under its current outcome. Admins can set a target country when editing a campaign. Each new record snapshots the target. Older records retain an unknown destination. Map data describes campaign intent. It cannot verify delivery.

The donor can download a PDF from account history or a completed escrow. The QR opens a public Testnet payment check using the transaction hash. This document is for demonstration only. A local QR requires access to the configured local origin. Testnet resets or Horizon outages can make verification unavailable.

| Endpoint | Access |
| --- | --- |
| `GET /api/transparency?period=day&from=2026-01-01&to=2026-12-31&campaign=genel` | Public aggregates. Optional day, week or month grouping and inclusive UTC date filters |
| `GET /api/certificates/{paymentHash}?lang=en` | Public payment verification |
| `GET /api/certificates/{paymentHash}/pdf?lang=en` | Authenticated donor |

For existing databases, back up first and apply the additive country columns before starting the updated application. Mevcut veritabanında önce yedek alın, ardından yeni sürümü başlatmadan önce ülke sütunlarını ekleyin.

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/transparency.sql
npx prisma db execute --schema prisma/schema.prisma --file prisma/routes.sql
npx prisma generate
```

Map geometry uses [World Atlas](https://github.com/topojson/world-atlas) based on Natural Earth. Small territories omitted at this scale remain accessible in the country list. PDF text uses DejaVu Sans.

**TR** · Yönetici kampanyada çıkış ve hedef ülkelerini isteğe bağlı seçebilir. Her yeni kayıt o anki seçimi saklar. İki farklı ülke seçildiğinde harita aralarında bir rota çizer. Bağışçının konumu alınmaz. Koyu yeşil daha yüksek toplamı, kısa süreli halka aynı filtrede kayıt sayısının arttığını gösterir. Türkiye–Somali örneği toplamlara katılmaz. Haritayı 8 kata kadar büyütebilir, sürükleyebilir ve hareketi durdurabilirsiniz.

**EN** · Each new donation snapshots the campaign’s optional dispatch country and destination. Distinct endpoints produce a route without tracking donor location. Darker green indicates a larger total. A temporary ring marks a count increase under unchanged filters. The Türkiye–Somalia preview is excluded from totals. Zoom up to 8×, drag to pan or pause motion.

[Approximate country centres](lib/centers.json) are adapted from [world-countries](https://github.com/mledoze/countries) by Mohammed Le Doze and contributors under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived database retains this licence and maps ISO codes to longitude and latitude. Flags use [country-flag-icons](https://github.com/catamphetamine/country-flag-icons) (MIT).
