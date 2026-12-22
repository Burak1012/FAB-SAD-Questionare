# The Fellowship Quiz — ilk çalışan sürüm

Bu proje 10–15 kişilik bir arkadaş grubu için gerçek zamanlı LOTR kişilik quiz'idir.

## Gereksinimler
- Node.js 18 veya üzeri
- İnternet bağlantısı (QR kütüphanesi ve Google Fonts CDN için)

## Bilgisayarında çalıştırma
```bash
npm install
npm start
```
Ardından `http://localhost:3000` adresini aç.

**Not:** Telefonda `localhost` çalışmaz. Telefonların aynı Wi-Fi üzerinden bilgisayarına erişmesi için bilgisayarının yerel IP adresini kullan (ör. `http://192.168.1.25:3000`) ve güvenlik duvarında 3000 portuna izin ver. Gerçek etkinlik için uygulamayı HTTPS destekleyen bir Node hosting servisine dağıtmak daha kolaydır.

## İnternete yayınlama (ör. Render)
1. Bu klasörü bir GitHub deposuna yükle.
2. Render'da **New → Web Service** seçip depoyu bağla.
3. Runtime: Node; Build command: `npm install`; Start command: `npm start`.
4. Yayınlanan HTTPS adresini sunucu bilgisayarında aç. Katılımcılar QR kodu tarayabilir veya adresi açıp PIN girebilir.

## Oyun
- Sunucu: **Oyunu yönet** → PIN ve QR kodu oluştur.
- Katılımcılar: **Oyuna katıl** → PIN ve isim.
- Sunucu **Oyunu başlat** ile ilk soruyu açar.
- Her soru 25 saniyedir. Süre dolunca cevaplar kapanır; sunucu isterse cevapları yeniden açabilir veya sonraki soruya geçebilir.
- 15. sorudan sonra sonuçlar hesaplanır. Sunucu tek tek açıklamayı ilerletir ve ardından toplu tabloyu gösterir. Tek oyunculu testte karakter açıklaması 8 saniye ekranda kalır ve tek kişilik toplu sonuç tablosu otomatik açılır; istersen bu sırada “Toplu tabloya geç” düğmesini de kullanabilirsin.

## Önemli prototip notları
- Oda ve cevap verileri sunucu belleğinde tutulur. Node sunucusu yeniden başlatılırsa devam eden oyun kaybolur. Bu, tek gecelik etkinlik için basit MVP yaklaşımıdır.
- Oyuncu/host oturumları tarayıcı `localStorage` içinde saklanır. Aynı tarayıcıdan sayfa yenilenince yeniden bağlanma desteklenir.
- İlk sürümde oda PIN'i altı hanelidir ve aynı anda 20 oyuncuya izin verir.
- Bu sürüm özel bir arkadaş etkinliği prototipidir; halka açık, yüksek güvenlikli bir hizmet olarak tasarlanmamıştır.
- Karakter eşleştirmesi eğlence amaçlıdır; psikometrik veya bilimsel kişilik testi değildir.

## Bir sonraki geliştirme adımları
- Sunucu için soru başına süreyi 15/20/25/30/45 saniye seçebilme.
- QR kod ve PIN'i tam ekran sunucu bekleme ekranına alma.
- Karakter görselleri ve sonuç geçiş animasyonları.
- Oyun bitince CSV sonuç dışa aktarma.
- Sunucu bağlantısı kesilince oda durumunu kalıcı veritabanından geri yükleme.
