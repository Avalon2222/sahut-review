# Sahut · Asisten AI balas ulasan Maps

> **Setiap ulasan dibalas. Setiap keluhan dihitung.**

Sahut membaca ulasan Maps yang masuk, menulis balasan dengan suara pemilik, dan menahan ulasan berisiko sampai pemilik setuju. Setiap Senin pagi, ringkasan keluhan pelanggan dikirim ke WhatsApp pemilik, lengkap dengan 3 hal yang harus dibereskan minggu itu.

**Demo:** https://sahut.adfastones.com

Restorannya, **Bakmi Lontar** (dua cabang di Yogyakarta: Kaliurang dan Prawirotaman), adalah restoran fiktif. Ulasan, nama pengulas, dan nomor teleponnya juga fiktif. Tampilan "Maps" di demo adalah simulasi netral, tidak terhubung ke Google atau layanan peta mana pun.

![Sahut: hero](docs/screenshots/01_hero.png)

## 🇬🇧 In English

Sahut is a Maps review reply assistant for restaurants. It reads each incoming review, tags what is praised and what is complained about, writes a reply in the owner's voice, and decides the route: clean praise publishes itself after a short countdown, complaints wait for the owner's approval, and risky reviews (food safety, billing mistakes, staff conduct, public threats) are held with a WhatsApp alert to the owner. A weekly report turns complaints into numbers and three concrete actions. AI mode runs on Groq; without a key, a rule-based quick mode writes the replies from approved restaurant facts. ENG | ID toggle in the top bar.

## Yang bisa dicoba

| Bagian | Isinya |
| --- | --- |
| **Putar demo 40 detik** | 5 ulasan baru masuk satu per satu, dengan keterangan langkah demi langkah: pujian terbit sendiri, keluhan antre menunggu pemilik, ulasan "sakit perut" ditahan dan pemilik dapat WhatsApp |
| **Inbox ulasan** | Bagian teks yang dibaca Sahut ditandai langsung di ulasannya (pujian, keluhan, kata berisiko). Draf balasan bisa diganti nadanya (Hangat / Profesional / Singkat), ditulis ulang, diedit, disalin, lalu diterbitkan. Setiap terbit bisa diurungkan. Ada pencarian, filter cabang, dan pratinjau tampilan di Maps |
| **Ulasan lama** | 30 ulasan dari sebelum Sahut aktif yang tidak pernah dibalas, bisa dibalas sekaligus (dan diurungkan) |
| **Laporan mingguan** | Rating, tingkat balasan, median waktu balas, 3 hal untuk dibereskan yang bisa dicentang, tema keluhan minggu ini vs minggu lalu lengkap dengan kutipan pelanggan dan tombol ke ulasannya, tren 8 minggu, per cabang, dan pesan WhatsApp untuk pemilik |
| **Autopilot** | Aturan pemilik: bintang minimal untuk terbit otomatis, jeda, nada, tanda tangan, boleh/tidak menawarkan minuman gratis, kata yang selalu ditahan. Diagram tiga jalur di sebelahnya langsung ikut berubah |
| **Coba sendiri** | Tulis ulasan apa saja (Indonesia atau Inggris) dan lihat Sahut membaca, memutuskan, dan membalas |

![Inbox: ulasan berisiko ditahan](docs/screenshots/02_inbox.png)

![Laporan mingguan](docs/screenshots/03_laporan.png)

![Tampilan di HP](docs/screenshots/06_hp.png)

## Tampilan

Arah visualnya peta kota di atas kertas: latar krem, tinta navy, dan tiga warna jalur yang dipakai konsisten di seluruh halaman (hijau = terbit otomatis, oranye = menunggu pemilik, merah = ditahan). Peta di bagian pembuka adalah sketsa SVG Yogyakarta dengan pin kedua cabang yang bisa diklik, dan tiga jalur ulasan digambar seperti rute transit yang tebal garisnya mengikuti jumlah ulasan.

- **Font:** Fraunces untuk judul, Geist untuk teks, Geist Mono untuk label. Semuanya di-host sendiri di `src/fonts/`.
- **Foto:** foto bakmi dan suasana resto dari Unsplash (Sandi Firmansyah, Fariz Albar, Ikhsan Baihaqi, Salman Mukti, Muhammad Fawdy, Yosafat Herdian, Mufid Majnun), disimpan di `public/photos/`.
- **HP:** inbox berubah jadi daftar lalu detail, tombol terbit menempel di bawah layar, menu dan notifikasi tampil kecil supaya tidak menutupi isi.

## Cara kerjanya

```
ulasan masuk
   │
   ▼
baca (src/lib/analyze.ts, berbasis aturan, ID + EN)
   pujian & keluhan per tema · risiko · bahasa · menu yang disebut · lama menunggu
   │
   ├─ ada risiko?            → TAHAN + WhatsApp ke pemilik
   ├─ ≥4★ tanpa keluhan?     → terbit otomatis setelah jeda (bisa ditahan)
   └─ lainnya                → draf menunggu persetujuan
   │
   ▼
tulis balasan
   mode AI (Groq) ─ gagal / kuota habis ─▶ mode cepat (src/lib/compose.ts)
```

Prinsip yang dipegang:

- **Tidak mengarang.** Balasan hanya memakai fakta resto di `src/data/business.ts` (info parkir per cabang, perbaikan yang sedang berjalan, jam buka). Tidak ada janji diskon, refund, atau ganti rugi. Satu-satunya "hadiah" (wedang jahe gratis) hanya muncul kalau pemilik menyalakannya.
- **AI hanya menulis kata-kata.** Tema keluhan, risiko, dan jalur terbit diputuskan aturan yang sama di mode AI maupun mode cepat. Balasan AI diperiksa dulu: ditolak kalau berisi tautan, nomor telepon lain, janji kompensasi, atau menyebut AI. Tanda tangan ditambahkan sistem.
- **Yang berisiko tidak pernah otomatis.** Keamanan makanan, salah tagih, sikap staf, dan ancaman viral selalu ditahan; balasannya minta maaf tanpa membantah atau mengakui detail, lalu mengajak lanjut lewat WhatsApp.
- **Tetap jalan saat AI sibuk.** Urutan cadangan `gpt-oss-120b` → `gpt-oss-20b` → `qwen3.8-27b`, satu permintaan per balasan. Kalau semuanya sibuk, mode cepat langsung mengambil alih.
- **Data demo tinggal di browser.** Ulasan, draf, dan pengaturan disimpan di `localStorage`. Server hanya mencatat mode dan model yang menjawab, bukan isi ulasan.

## Struktur

```
src/
  data/business.ts    fakta resto, cabang, menu, tema, pengaturan awal
  data/reviews.ts     56 ulasan tertulis + skenario demo
  data/photos.ts      foto listing dan foto ulasan
  lib/analyze.ts      pembaca ulasan: tema, pujian/keluhan, risiko, bahasa, bagian teks yang ditandai
  lib/compose.ts      mode cepat: balasan dari kalimat yang disiapkan
  lib/pipeline.ts     jalur terbit: otomatis, persetujuan, ditahan
  lib/seed.ts         data 8 minggu (sebelum dan sesudah Sahut)
  lib/stats.ts        angka mingguan, tema keluhan, kutipan
  lib/report.ts       laporan mingguan + pesan WhatsApp
  lib/ai.ts           prompt, pemeriksaan balasan, panggilan Groq
  lib/store.ts        state demo di browser, termasuk Urungkan dan demo terpandu
  app/api/reply       draf balasan AI (cek Origin + batas 40 / 10 menit)
  app/api/report      laporan mingguan AI
  components/         Hero, CityMap, Routes, Workspace, Inbox, MapsCard, Report, Autopilot, TryIt
tests/                49 tes (node:test)
```

## Menjalankan

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # 49 tes
npm run typecheck
npm run build
```

Mode AI butuh `GROQ_API_KEY` (lihat `.env.example`). Tanpa kunci, semua fitur tetap jalan dengan mode cepat. Cek mode yang aktif di `/api/status` (`{"ai": true}` berarti Groq tersambung), atau lihat lencana di pojok kanan atas. `?lang=en` membuka versi bahasa Inggris.

## Lisensi

Hak cipta dilindungi, bukan open source. Lihat [LICENSE](LICENSE).
