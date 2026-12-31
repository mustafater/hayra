# HAYRA • Render + Neon

[Render Blueprint](https://render.com/deploy?repo=https://github.com/mustafater/hayra) · [Neon Console](https://console.neon.tech/) · [GitHub Actions](https://github.com/mustafater/hayra/actions/workflows/ci.yml)

## Türkçe

1. Neon'da ücretsiz, boş bir demo projesi oluşturun. Connect bölümündeki doğrudan PostgreSQL adresini TLS seçenekleriyle birlikte alın. Yerel veritabanını taşımayın.
2. Render üzerinde GitHub deposuna erişim verip Blueprint'i açın. Planın Free olduğunu doğrulayın. DATABASE_URL alanına özel Neon bağlantısını, ADMIN_WALLET alanına yalnızca yöneticinin açık Stellar adresini yazın. Bu değerleri GitHub'a veya ekran görüntüsüne eklemeyin.
3. Mevcut şemada eksikse yalnızca `prisma/experience.sql` ile değerlendirme tablosu ve bildirimlerin okunma zamanı eklenir. İlk kurulumda boş şema oluşturulur ve yedi örnek kampanya eklenir. HAYRA_DEMO_KEY otomatik üretilir. Şifrelenmiş kayıtları okuyabilmek için aynı anahtarı güvenli saklayın. Site kendi Render adresini kullanır. Özel alan adı için APP_ORIGIN değerini tam HTTPS adresiyle ayarlayın.
4. Servisin gerçek adresinde /api/health, /api/campaigns, /tr ve /en sayfalarını kontrol edin. Testnet bağışı için ayrı bir STELLAR_RECIPIENT kurum cüzdanı gereklidir.
5. Render Settings → Deploy Hook adresini GitHub'daki demo ortamına DEMO_DEPLOY_HOOK sırrı olarak kaydedin. GitHub Actions → HAYRA → Run workflow ile main dalından yayın isteyin. Testlerin ardından Render'ın yayın sonucunu kontrol edin.

Ücretsiz sürümde yerel e-posta kapalıdır. Üyelik kodları için Gmail API bağlantısı kurun. Sürekli çalışan emanet görevlerini ayrıca yapılandırın. Kullanıcı verisi, gerçek para veya gerçek aile bilgileriyle deneme yapmayın.

## English

Use a fresh, dedicated Neon database with TLS and a free Render web service. Import the Blueprint and supply the direct DATABASE_URL and the public ADMIN_WALLET. Keep the generated HAYRA_DEMO_KEY stable and private. The service derives its origin from RENDER_EXTERNAL_URL unless APP_ORIGIN is set. Only empty databases are initialized. For existing databases, startup applies only the additive `prisma/experience.sql` patch if needed. Apply other migrations separately.

Check /api/health and the localized pages. Configure a distinct Testnet recipient before payments. Store the private Render deploy hook in the GitHub demo environment as DEMO_DEPLOY_HOOK. Manually dispatch the main workflow to deploy the tested revision. Confirm the deployment and health in Render. Free instances can sleep and block SMTP. Connect Gmail API for verification codes and configure continuous background processing separately.

## Gmail API

**TR**

1. Google Cloud projesinde [Gmail API’yi etkinleştirin](https://console.cloud.google.com/apis/library/gmail.googleapis.com). Google Auth Platform’da uygulama adını ve destek e-postasını girin. [Audience](https://console.cloud.google.com/auth/audience) bölümünde External ve Testing seçin. Gönderici Gmail hesabını test kullanıcısı olarak ekleyin. Data Access bölümünde `openid`, `email` ve `https://www.googleapis.com/auth/gmail.send` izinlerini seçin.
2. [Clients](https://console.cloud.google.com/auth/clients) bölümünde Web application oluşturun. Authorized redirect URIs alanına paneldeki tam adresi girin. HAYRA için `https://hayra.onrender.com/api/admin/mail/google/callback` kullanılır.
3. Yönetici cüzdanıyla giriş yapın. [Gönderici ayarlarına](https://hayra.onrender.com/tr/admin/mail) Client ID ve Client Secret girin. Gmail hesabını bağlayıp gönderme iznini verin. Panelde kendi adresinize bir test iletisi gönderip üyeliği deneyin. Sırları sohbete veya Git’e koymayın.
4. [Google’ın Testing modunda](https://developers.google.com/identity/protocols/oauth2#expiration) Gmail gönderme izniyle alınan yenileme belirteci 7 gün sonra sona erer. Yeniden bağlanın veya sürekli kullanım için Google’ın yayın ve doğrulama şartlarını tamamlayın.

**EN**

Enable Gmail API and configure Google Auth Platform with an external testing audience. Add the sender Gmail account as a test user. Select the scopes above. Create a Web application client and register the exact redirect URI shown in the admin panel. Sign in with the admin wallet, enter the client ID and secret in the mail panel only, select the sender and grant send permission. Send yourself a test message and check registration. External testing grants with Gmail send access expire after seven days. Reconnect or complete Google's production requirements. Keep the encryption key stable across deployments.
