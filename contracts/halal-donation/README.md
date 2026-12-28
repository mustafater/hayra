# HAYRA Testnet emaneti

Yerel test ve derleme için bu dizinde aşağıdaki komutları kullanın.

```sh
cargo test --locked
cargo build --locked --release --target wasm32v1-none
stellar contract info interface --wasm target/wasm32v1-none/release/halal_donation.wasm
```

## Testnet kurulumu

Sözleşme kurulumu bir ağ işlemidir. Testnet için ayrı bir kurulum hesabı kullanın. Kurucunun `c` girdisinde şu dört adres gereklidir.

| Alan | Değer |
|---|---|
| asset | Testnet XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |
| admin | ADMIN_WALLET |
| charity | STELLAR_RECIPIENT |
| reviewer | HAYRA_REVIEWER |

Üç rol için ayrı, etkin Testnet hesapları seçin. Aşağıdaki örnek komut, açık adresler kabuk ortamına tanımlandıktan ve Stellar CLI'da hayra-deploy isimli bir test hesabı hazırlandıktan sonra sözleşmeyi yayımlar.

```sh
config=$(node -e 'const {ADMIN_WALLET:admin,STELLAR_RECIPIENT:charity,HAYRA_REVIEWER:reviewer}=process.env; console.log(JSON.stringify({admin,charity,reviewer,asset:"CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC"}))')
stellar contract deploy --network testnet --source hayra-deploy --wasm target/wasm32v1-none/release/halal_donation.wasm -- --c "$config"
```

Çıktıdaki sözleşme adresini projenin yerel .env dosyasında HAYRA_ESCROW_V2_ID olarak ayarlayın. HAYRA_CRON_TOKEN için en az 32 karakterlik rastgele bir değer kullanın. HAYRA_RELAYER_SECRET yalnızca ağ ücretlerini ödeyen ayrı, fonlanmış bir Testnet hesabına ait olmalıdır. MAIL_KEY hem posta hem de ayrı bir türetilmiş anahtarla aile kayıtlarının açılması için gereklidir. Bu anahtarı veritabanı yedeğinden ayrı koruyun.

Web servisini güncel ortam ayarlarıyla başlattıktan sonra proje kökünde `npm run escrow:worker` bir dakika arayla yerel HAYRA_PORT üzerinde durum kontrolü, e-posta kuyruğu ve süresi dolan ödemeleri çalıştırır. Çalışanı etkinleştirmek e-posta ve Testnet işlemlerini başlatabilir. Çalışan kapalıyken sözleşme kendiliğinden işlem göndermez. Yönetici uygun kayıtları panelden dağıtabilir.

## İşleyiş

Üye /tr/halal sayfasında örnek verilerle plan kaydeder. Uzman ağırlıklarını bağımsız doğrulayıcı, kendi cüzdanıyla üye girişi yaptıktan sonra aynı sayfada inceler. Bağışçı planı ve yatırma işlemini ayrı ayrı imzalar. Onaylanan paylar ve alıcı adresleri yatırma işleminden sonra sabittir. En fazla 12 alıcı desteklenir. Otomatik hesap en az bir oğul bulunan basit aileleri kapsar. Diğer durumlarda bağımsız hesaplanmış pozitif tamsayı ağırlıkları girin. Payların toplamı emanetin tamamıdır. Borçlar ve diğer yükümlülükler ayrıca değerlendirilmelidir.

Yönetici /tr/admin/halal ekranından örnek PDF ile tamamlanma kanıtı veya vefat bildirimi imzalar. İlk 30 günde bağışçı tamamlanmayı onaylayabilir. Sonraki 30 günde yalnızca bağışçı iade alabilir. Bu süre sonunda önceden onaylanan aile hediyesi dağıtılabilir.

Vefat bildirimi bu akışı durdurur. Doğrulayıcı güncel hak sahiplerini ve belgeyi kontrol eder. Uyuşmazlık varsa itiraz ile işlem dondurulur. Reddedilen vefat raporundan sonra yalnızca bağışçı iade alabilir. Değişen mirasçı veya paylar için otomatik yeniden tahsis yoktur. Onaylanan vefatta 14 günlük itiraz süresinden sonra aileye ödeme yapılabilir. Bu Testnet örneği resmî mirasçılık tespiti, hukuki uygunluk veya dinî onay sağlamaz. Testnet sıfırlanabilir. Yalnızca yapay veriler ve test bakiyeleri kullanın.
