# Sürüm geçmişi / Changelog

## 1.0.8 — 1 Ocak 2027

- Home Assistant Marketplace tanıtımı, güncel kart görselleri ve kurulum açıklamalarıyla yenilendi. Mevcut cihaz kontrolü değişmedi.
- Marketplace listing refreshed with current previews and installation instructions; device control behavior unchanged.

## 1.0.7 — 24 Aralık 2026

- Sections düzeninde kartın sabit üç satır yerine içeriğine uygun yükseklik alması sağlandı; standart kart aralığı korunur.
- Kartın görsel ölçüleri ve 1.0.6 komut davranışı değişmedi.
- GitHub tanıtımı, gerçek kart ve dashboard ekran görüntüleri, Türkçe/İngilizce kurulum rehberi güncellendi. Eski YAML örneği ayrı dosyada korunur.
- Content-sized Sections height, unchanged control behavior, refreshed documentation and real dashboard screenshots.


## 1.0.6 — 24 Aralık 2026

- Orijinal button-card tasarımına göre ölçülen ikon merkezi, tema yazı renkleri, durum rozeti yüksekliği ve yerleşik HA hover/dokunma ripple etkisi düzeltildi.
- Durum sorguları arka planda; mod düğmeleri sırf sunucu yanıtı bekleniyor diye topluca devre dışı kalmaz.
- Aynı moda ikinci basış, daha önce başlatma isteği henüz doğrulanmamış olsa bile güvenli kapatma isteği olarak işlenir.
- Cihaz başına yazma kilidi: başlatma koruması 5 saniye olarak korunur, kapatma sessizce reddedilmez ve farklı aktif program yanlışlıkla kapatılmaz. Başlatma komutları gecikmeli olarak kuyruğa alınmaz.
- Gerçek cihaz durumu onaylanmadan aktif/kapalı gösterilmez; hata ve bağlantı kaybı açıkça görünür.

## 1.0.5 — 24 Aralık 2026

- Entegrasyona gömülü, bağımsız Karaca Çaycı dashboard kartı: HACS güncellemesinden sonra YAML veya ek kart bağımlılığı olmadan kart seçiciye gelir.
- Gönderilen kompakt 2×2 tasarım, gerçek durum rozeti ve cihazın mod renkleri korunur. Tek cihaz otomatik; çoklu cihazda görsel seçim.
- Cihaz başına benzersiz varlık kimlikleri ve geriye dönük registry migration; eski entity_id, cihaz bağlantısı ve otomasyonlar korunur.
- Beş saniyelik mod komut koruması cihaz başına ayrılır. Çevrimdışı/eksik/belirsiz cihazlara karttan komut gönderilmez.
- Yeni kart mevcut dashboard'lara otomatik eklenmez; eski YAML örneği korunur.

## 1.0.4 — 14 Kasım 2026

**Türkçe**
- Daha sade, renklerle durum gösteren Karaca Çaycı dashboard örneği.
- Kaynatma sırasında animasyon, su kaynadığında sabit durum göstergesi.
- Gereksiz kart alt yazıları kaldırıldı.
- Daha anlaşılır kurulum yönergeleri ve ana sayfadan kopyalanabilen örnek kod.

**English**
- Cleaner dashboard example with distinct active-mode colors.
- Gentle boiling animation and steady boiled-water indicator.
- Removed redundant mode-card subtitles.
- Simpler setup instructions and example code embedded on the project page.

> Yeni panel isteğe bağlıdır; mevcut Home Assistant dashboard'unuzu otomatik değiştirmez.
> The new dashboard is optional and does not automatically replace an existing Home Assistant dashboard.

---

## 1.0.3

- Küçük veri güncellemesi. / Minor data update.

## 1.0.2

- Entegrasyon kurulumunu etkileyen eksik ayarlar düzeltildi.
- Bildirim ayarlarının okunamadığı durumlar için daha güvenli yükleme eklendi.

- Fixed missing settings constants that could prevent integration setup.
- Improved safe loading when notification settings cannot be retrieved.

## 1.0.1

- Veri yenileme aralığı 10 saniyeye ayarlandı.
- Su hazır durumu `Su Kaynadı` olarak çevrildi.
- Yapılandırma akışı sorunlarına yol açan seçenek akışı kaldırıldı.

- Set the polling interval to 10 seconds.
- Translated the water-ready state to `Su Kaynadı`.
- Removed the options flow to avoid configuration errors.

## 1.0.0

- İlk sürüm: cihaz keşfi, dört çalışma modu, Türkçe durum sensörü, bildirim ve ses ayarları.
- Initial release: device discovery, four operation modes, Turkish status sensor, notification and voice settings.
