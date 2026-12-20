# HAYRA
Bir niyet, bin iyilik.

Yalnızca yerel Stellar Testnet denemesidir. Gerçek para, gerçek kimlik bilgileri veya gerçek vekâlet kullanmayın. Kurum, marka ve dinî uygunluk onayı yoktur. Sunucuyu internete açmayın.

## Başlatma
Ubuntu'da Docker Engine ve Compose v2 veya WSL entegrasyonu açık Docker Desktop gerekir. `bash baslat.sh` bağımlılıkları yükler, PostgreSQL şemasını kurar, örnek kampanyaları ekler, testleri çalıştırır ve sunucuyu açar. İlk kurulumda indirmeler birkaç GB olabilir. Varsayılan adres http://localhost:3000. Port doluysa .env içinde HAYRA_PORT=3100 kullanın ve http://localhost:3100 adresini açın. Sonraki açılışlarda `docker compose up -d`, durdurmak için `docker compose down` kullanılır. Veriler hayra_data biriminde kalır.

## Yapılandırma
.env dosyasını yerel tutun. Değişikliklerden sonra `bash baslat.sh` çalıştırın.

VS Code terminalinden geliştirme için `docker compose up -d postgres` ardından `npm run dev` çalıştırın. PostgreSQL yerel olarak 127.0.0.1:55432 adresinden erişilebilir. .env içindeki DATABASE_URL, mevcut POSTGRES_PASSWORD değerini kullanmalıdır. Yerel geliştirmede Next.js farklı bir port seçerse yönetici ve üye istekleri seçilen portu kullanır.

- ADMIN_WALLET tek yöneticinin G ile başlayan açık Stellar adresidir. Boşsa yönetim kapalıdır. Yönetici, /tr/admin/login adresinden kendi Stellar cüzdanıyla imza vererek ayrı bir yönetici oturumu açar. Yönetici panelindeki E-posta sekmesinden Gmail uygulama şifresi doğrulanıp kaydedilebilir. Normal üyelik ve bağışlar için üye oturumu gerekir.
- STELLAR_RECIPIENT farklı bir Testnet kurum adresidir. Boşsa ödeme hazırlama kapalıdır. LIVE_TESTNET=1 ile başlatma betiği yeni hesap üretip Friendbot üzerinden fonlama deneyebilir ve özel anahtarı atar. Bakiyeye sonradan erişilemez. Friendbot erişilemiyorsa kurulumdan sonra tekrar deneyin.
- NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID isteğe bağlı Reown proje kimliğidir. Tanımlanmadan yalnızca Freighter etkindir. Mobil imza için cüzdanın Stellar Testnet ve işlem imzasını desteklemesi gerekir.
- Freighter'da Testnet seçin, test hesabını Friendbot ile fonlayın. İlk imza oturum açar. İkinci imza XLM transferidir. Sayfa yenilendiğinde gerekirse Cüzdan menüsünden tekrar bağlanın. Yalnızca standart tek imzalı G hesapları desteklenir.
- Ödeme sorgusu başarısızsa Bağışlarım üzerinden tekrar sorgulayın. Kesim ve dağıtım durumları yönetici beyanıdır. Ağ yalnızca ödemeyi doğrular.

## Diller ve yerel posta
/tr, /en, /es ve /ar adresleri desteklenir. Menüden seçilen dil cihazda ve giriş yapılmışsa hesapta saklanır. Dil içeren bağlantılar kayıtlı tercihi değiştirmez. Arayüz sözlükleri locales dizinindedir. Yönetimde her kampanyanın Türkçe içeriği zorunludur. Eksik çeviri alanlarında Türkçe gösterilir.

Yerel posta modunda doğrulama kodları .local-mail dizinine yazılır. Kayıtlı SMTP ayarı varsa gönderimde o kullanılır. MAIL_KEY değerini veritabanıyla birlikte güvenli biçimde yedekleyin. Bu anahtar değişirse kayıtlı SMTP parolası çözülemez.

## Kontrol
Derlemeden sonra `bash test-local.sh` geçici bir veritabanında Vitest ve Playwright çalıştırır. Testler yerel posta kullanır ve gerçek transfer kapalıdır. Betik çıkışta kendi oluşturduğu veritabanını kaldırır.

`docker compose exec web npm test` iş kurallarını, `docker compose exec web npm run e2e` görünüm ve yetkilendirmeyi sınar. `docker compose exec -e LIVE_TESTNET=1 web npm run e2e` ayrıca geçici bir Testnet hesabından 1 test XLM gönderir, geçmiş ve tekrar sorgusunu denetler. Genel bağış kampanyası açık olmalıdır. Bu kayıt şeffaflık toplamına dahil edilir. Testnet sıfırlanırsa eski ağ kayıtları kaybolabilir.
