<p align="center">
  <img src="brand/logo.png" alt="Karaca Connect Unofficial" width="175">
</p>
<h1 align="center">Karaca Connect Unofficial</h1>
<p align="center"><strong>Çayınız, kahveniz ve sıcak suyunuz. Tek kartta.</strong></p>
<p align="center">Karaca Connect cihazlarını Home Assistant üzerinden kontrol edin.<br>Hazır, kompakt ve temanızla uyumlu bir arayüz; ek kart veya YAML kurulumu gerekmez.</p>
<p align="center">
  <a href="https://github.com/Azadglr/karaca-connect-unofficial/releases/latest"><img alt="Güncel sürüm" src="https://img.shields.io/github/v/release/Azadglr/karaca-connect-unofficial?label=s%C3%BCr%C3%BCm&color=438E78&style=flat-square"></a>
  <img alt="Home Assistant 2025.3+" src="https://img.shields.io/badge/Home%20Assistant-2025.3%2B-41BDF5?style=flat-square">
  <img alt="HACS 2.0+" src="https://img.shields.io/badge/HACS-2.0%2B-41BDF5?style=flat-square">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-68758C?style=flat-square"></a>
</p>
<p align="center">
  <img src="docs/images/karaca-card-live.jpg" alt="Gerçek Home Assistant Karaca Çaycı kartı; çay, su, filtre kahve ve mama suyu kontrolleri" width="540">
</p>
<p align="center"><sub>Gerçek Home Assistant ekranından alınan kart görüntüsü.</sub></p>
<p align="center">
  <a href="#kurulum">Kurulum</a> ·
  <a href="#dashboard">Dashboard</a> ·
  <a href="https://github.com/Azadglr/karaca-connect-unofficial/releases/latest">Son sürüm</a> ·
  <a href="CHANGELOG.md">Sürüm geçmişi</a> ·
  <a href="docs/README.en.md">English</a>
</p>

> [!NOTE]
> Bağımsız, açık kaynaklı bir topluluk projesidir; Karaca ile bağlantılı değildir ve Karaca tarafından desteklenmez. Cihaz kontrolü için Karaca Connect bulut bağlantısı gerekir.

## Özellikler

| Mod | Gerçek cihaz durumları |
| --- | --- |
| Çay demleme | Demleniyor, Taze Çay, Beklemiş Çay |
| Su kaynatma | Su Kaynatılıyor, Su Kaynadı |
| Filtre kahve | Kahve hazırlanıyor |
| Mama suyu | Mama suyu |

- **Hazır dashboard kartı:** dört mod, gerçek durum rozeti, temaya uyumlu renkler ve dokunma geri bildirimi.
- **Cihaz keşfi:** tek cihaz otomatik seçilir; birden fazla cihaz varsa görsel seçim ekranı açılır.
- **Cihaz ayarları:** Türkçe durum sensörü, bildirimler, ses ve hatırlatıcı ayarları.
- **Güvenilir durum:** cihazdan doğrulanmayan komut başarı olarak gösterilmez. Bağlantı sorunu açıkça belirtilir.

**Test edilen cihaz:** Karaca Çaysever Robotea Pro Connect 4in1 (`robotea4in1`). Diğer modellerin uyumluluğu doğrulanmamıştır.

## Kurulum

[![HACS deposunu aç](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Azadglr&repository=karaca-connect-unofficial&category=integration)

1. HACS'te **Özel depolar** bölümüne bu GitHub adresini **Integration** türüyle ekleyin.
2. **Karaca Connect Unofficial** entegrasyonunu yükleyin ve Home Assistant'ı yeniden başlatın.
3. **Ayarlar → Cihazlar ve Hizmetler → Entegrasyon ekle** yolunu izleyip Karaca Connect hesabınızla oturum açın.
4. Birden fazla fiziksel cihaz bulunursa eklemek istediğinizi seçin. Her cihaz ayrı bir entegrasyon girişidir.

<details>
<summary>Manuel kurulum ve gereksinimler</summary>

[custom_components/karaca_connect](custom_components/karaca_connect) klasörünü `/config/custom_components/` içine kopyalayın. Home Assistant'ı yeniden başlatın ve entegrasyonu ekleyin. Asgari sürümler: Home Assistant **2025.3.0**, HACS **2.0.0**.

</details>

## Dashboard

<p align="center">
  <img src="docs/images/karaca-dashboard-live.jpg" alt="Karaca Çaycı kartı diğer Home Assistant medya kartlarıyla birlikte canlı dashboard üzerinde" width="420">
</p>
<p align="center"><sub>Canlı dashboard örneği. Kart, diğer Home Assistant kartlarıyla aynı düzen içinde çalışır.</sub></p>

**Yeni kartı eklemek için:**

1. Dashboard'u düzenleyin ve **Kart ekle → Karta göre** seçeneğini açın.
2. Topluluk/özel kartlar bölümünde **Karaca Çaycı** kartını seçin veya arayın.
3. Tek cihaz otomatik seçilir; birden fazla cihaz varsa görsel listeden birini seçip kaydedin. Destekleyen Home Assistant sürümlerinde kart **Varlığa göre** de önerilebilir.

Kart entegrasyonla birlikte gelir; ek `button-card` veya manuel YAML gerekmez. Mevcut dashboard'lara kendiliğinden eklenmez. Karaca varlıklarını yeniden adlandırmak, seçili cihaz bağlantısını bozmaz.

## Güncel sürüm · 1.0.7

- Sections (Bölümler) düzeninde kart yüksekliği artık içeriğine göre hesaplanır. Gereksiz alt boşluk giderilir; standart kart aralığı korunur.
- Mevcut minimalist tasarım, ikonlar, renkler, dört mod ve güvenli açma/kapatma davranışı değişmez.
- Güncel gerçek cihaz ekran görüntüleri ve daha sade kurulum rehberi eklendi.

**Güncelleme:** HACS → Karaca Connect Unofficial → Güncelle → Home Assistant'ı yeniden başlat → tarayıcıyı yenile. Daha önce kart yüksekliği elle sabitlendiyse kartın düzen ayarındaki yüksekliği otomatik olarak ayarlayın. Kartı silip yeniden eklemek gerekmez.

[Son sürümü görüntüle](https://github.com/Azadglr/karaca-connect-unofficial/releases/latest) · [Tüm sürüm notları](CHANGELOG.md)

<details>
<summary>Eski YAML kartı ve uyumluluk</summary>

Eski manuel dashboard kullananlar için [animasyonlu YAML örneği](docs/dashboard-animated.yaml) korunmuştur. Eski kartı kullanmaya devam ediyorsanız `button-card` bağımlılığını kaldırmayın. Örnekteki varlık kimliklerini kendi kurulumunuzla eşleştirin.

</details>

## Destek ve lisans

[Hata ve öneriler](https://github.com/Azadglr/karaca-connect-unofficial/issues) · [GitHub Sponsors](https://github.com/sponsors/Azadglr) · [ByNoGame](https://donate.bynogame.com/azadglr)

Hata kaydı paylaşırken parola, erişim anahtarı ve cihaz kimliklerini çıkarın. Proje [MIT Lisansı](LICENSE) altında sunulur.
