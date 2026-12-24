# Çizgi Roman Çevirici

Marvel ve DC çizgi romanlarına odaklanan, özel terimleri yönetebilen, panelleri ve konuşma balonlarını okuma sırasına göre numaralandıran ve balon içlerini otomatik olarak Türkçe metinle doldurabilen **Electron + React + TypeScript** masaüstü uygulaması.

## Özellikler (İlk Prototip)
- **Çoklu Format Desteği:** PNG, JPG, WEBP görsel klasörleri, `.cbz`, `.cbr` çizgi roman arşivleri ve `.pdf` dosyaları.
- **Panel & Balon Okuma + Numaralandırma:** Gemini Vision ile okuma sırasına göre panel ve balon tespiti (`7.9.1` veya `S07-P09-B01` formatı) ve balon türü etiketleme (`Konuşma`, `Düşünce`, `Anlatıcı`, `Bağırma`, `Fısıltı`, `SFX`).
- **Marvel & DC Özel Terimler Penceresi (Glossary):** Ayrı Electron penceresinde açılabilen canlı senkronize sözlük. Tanımlı olmayan özel terimler çevrilmeden *Onay Bekleyen* listesine düşer; belirlenen *"Böyle Çevir"* veya *"Çevirme"* kuralları tüm çevirilerde uygulanır.
- **Otomatik Balon Temizleme & Doldurma (Auto-Typesetting):** Balon iç rengini örnekleyerek temizleme, Türkçe karakter destekli çizgi roman fontlarıyla otomatik satır kırma/sığdırma ve tuval üzerinde sürükle-bırak/boyutlandırma düzenlemeleri.
- **Dışa Aktarım:** PNG/JPG klasörü, `.cbz` arşivi, `.pdf` belgesi ve numaralı `.txt` çeviri senaryosu.

## Kurulum ve Çalıştırma

```bash
npm install
npm start
```

Geliştirme modu:
```bash
npm run dev
```

Windows `.exe` paketi oluşturma:
```bash
npm run dist
```
