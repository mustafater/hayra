# HAYRA • Render + Neon

[Render Blueprint](https://render.com/deploy?repo=https://github.com/mustafater/hayra) · [Neon Console](https://console.neon.tech/) · [GitHub Actions](https://github.com/mustafater/hayra/actions/workflows/ci.yml)

## Türkçe

1. Neon'da ücretsiz, boş bir demo projesi oluşturun. Connect bölümündeki doğrudan PostgreSQL adresini TLS seçenekleriyle birlikte alın. Yerel veritabanını taşımayın.
2. Render üzerinde GitHub deposuna erişim verip Blueprint'i açın. Planın Free olduğunu doğrulayın. DATABASE_URL alanına özel Neon bağlantısını, ADMIN_WALLET alanına yalnızca yöneticinin açık Stellar adresini yazın. Bu değerleri GitHub'a veya ekran görüntüsüne eklemeyin.
3. İlk kurulumda boş şema oluşturulur ve yedi örnek kampanya eklenir. HAYRA_DEMO_KEY otomatik üretilir. Şifrelenmiş kayıtları okuyabilmek için aynı anahtarı güvenli saklayın. Site kendi Render adresini kullanır. Özel alan adı için APP_ORIGIN değerini tam HTTPS adresiyle ayarlayın.
4. Servisin gerçek adresinde /api/health, /api/campaigns, /tr ve /en sayfalarını kontrol edin. Testnet bağışı için ayrı bir STELLAR_RECIPIENT kurum cüzdanı gereklidir.
5. Render Settings → Deploy Hook adresini GitHub'daki demo ortamına DEMO_DEPLOY_HOOK sırrı olarak kaydedin. GitHub Actions → HAYRA → Run workflow ile main dalından yayın isteyin. Testlerin ardından Render'ın yayın sonucunu kontrol edin.

Ücretsiz sürümde yerel e-posta kapalıdır. SMTP, e-posta koduyla üyelik ve sürekli çalışan emanet görevleri ayrıca yapılandırılmalıdır. Kullanıcı verisi, gerçek para veya gerçek aile bilgileriyle deneme yapmayın.

## English

Use a fresh, dedicated Neon database with TLS and a free Render web service. Import the Blueprint and supply the direct DATABASE_URL and the public ADMIN_WALLET. Keep the generated HAYRA_DEMO_KEY stable and private. The service derives its origin from RENDER_EXTERNAL_URL unless APP_ORIGIN is set. Only empty databases are initialized. Apply later migrations separately.

Check /api/health and the localized pages. Configure a distinct Testnet recipient before payments. Store the private Render deploy hook in the GitHub demo environment as DEMO_DEPLOY_HOOK. Manually dispatch the main workflow to deploy the tested revision. Confirm the deployment and health in Render. Free instances can sleep and block SMTP. Email verification and continuous background processing need separate services.
