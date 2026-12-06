# Spec: Nadia Chief of Staff — V1

> Capability Map: [capability-map.md](capability-map.md)  
> Idea One-Pager: [nadia-chief-of-staff.md](../docs/ideas/nadia-chief-of-staff.md)

## Objective
Meningkatkan otak & interaktivitas Nadia di Telegram dari bot pengingat statis menjadi *Personal Chief of Staff* berbasis konteks nyata yang mencakup 7 kemampuan terpadu:
1. Mengingat informasi penting terstruktur tentang Aldo (profil, preferensi, rutinitas, fakta pribadi — tambah, perbarui, hapus).
2. Mengetahui dan melacak tujuan jangka pendek (mingguan/bulanan) dan jangka panjang (tahunan/karir/finansial).
3. Mengatur jadwal & pengingat kustom (sekali jalan maupun berulang harian/mingguan) dengan presisi cek 5 menit tanpa spam.
4. Menyusun usulan to-do list harian tiap pagi dari tujuan, jadwal hari ini, tugas pending, dan kondisi tidur/energi, dengan konfirmasi 1-tap di Telegram.
5. Memberikan rekomendasi adaptif berdasarkan kebiasaan nyata (Redmi Watch 5 Lite, pengeluaran, penyelesaian tugas, jurnal).
6. Menyimpan ringkasan otomatis dari percakapan sebelumnya (*Conversation Digest*) agar obrolan lintas hari tetap nyambung.
7. Membantu mengambil keputusan sehari-hari secara jernih berdasarkan saldo, tujuan, energi, dan jadwal Aldo.

## Tech Stack
- **Runtime:** Cloudflare Workers (ES Modules, `compatibility_date = "2025-10-01"`)
- **Database:** Cloudflare D1 (`tracker-jossjiss-db`, tabel `app_state(key TEXT PRIMARY KEY, value TEXT NOT NULL)`)
- **AI Inference:** Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast` untuk chat/planner/decision; `@cf/meta/llama-3.1-8b-instruct-fast` untuk digest/ekstraksi ringan & fallback)
- **Channel:** Telegram Bot API (Webhook + Inline Keyboard Callbacks)
- **Test Runner:** Node.js v26 built-in test runner (`node --test`, zero external dependencies)

## Commands
```powershell
# Jalankan seluruh unit test backend (dari d:\coding\tracker\cloud)
node --test tests/*.test.js

# Jalankan test fokus 1 modul selama TDD loop
node --test tests/memory-goals.test.js

# Validasi bundling Worker (dry-run tanpa deploy)
npx.cmd wrangler deploy --dry-run

# Deploy ke Cloudflare Workers (setelah semua test & review lulus + izin user)
npx.cmd wrangler deploy
```

## Project Structure
```text
d:\coding\tracker\
├── docs/ideas/
│   └── nadia-chief-of-staff.md        # Idea One-Pager
├── spec/
│   ├── capability-map.md              # Peta modul & urutan build
│   └── SPEC-nadia-chief-of-staff.md   # Dokumen spesifikasi V1 ini
└── cloud/
    ├── package.json                   # Minimal {"type":"module","scripts":{"test":"node --test tests/*.test.js"}}
    ├── wrangler.toml                  # 4 cron triggers (07:00, 12:00, 19:00 WIB + */5 * * * *)
    ├── src/
    │   ├── worker.js                  # Entry point Worker + Telegram & API routing
    │   └── modules/
    │       ├── memory-goals.js        # Profil, tujuan, memori, conversation digest, onboarding
    │       ├── reminders.js           # Jadwal & pengingat kustom, evaluasi jatuh tempo, snooze
    │       ├── proactive-planner.js   # Analisis kebiasaan, 3x AI check-in, auto to-do pagi
    │       └── decision-helper.js     # Analisis keputusan berbasis data nyata
    └── tests/
        ├── memory-goals.test.js
        ├── reminders.test.js
        ├── proactive-planner.test.js
        └── decision-helper.test.js
```

## Data Model (Backward-Compatible Extension di `app_state.data`)
Field lama (`tugas`, `transaksi`, `stiker`, `riwayat_chat`, `memori`, `refleksi`, `jurnal`, `kuis_aktif`, `kesehatan`, `streak`, `quest`, `quest_selesai`, `skills`, `pengaturan`) **tidak diubah**. Field baru ditambahkan dengan nilai default aman di `bacaData` & `simpanData`:

```js
// Tambahan field baru pada objek data di D1
const defaultExtensions = {
  profil: {
    pekerjaan: "",
    rutinitas: "",
    preferensi: [],   // maks 15 item ringkas
    hal_penting: [],  // fakta kunci tentang pemilik, maks 20 item
  },
  tujuan: [
    // { id, tipe: "pendek"|"panjang", judul, kategori, target_tgl: "YYYY-MM-DD"|"", status: "aktif"|"selesai", progres: 0..100, dibuat }
  ],
  jadwal: [
    // { id, judul, jam: "HH:MM", tanggal: "YYYY-MM-DD"|"", ulang: "sekali"|"harian"|"mingguan", hari: [0..6], aktif: true, terakhir_kirim: "", snooze_sampai: "" }
  ],
  ringkasan_obrolan: [
    // { tanggal: "YYYY-MM-DD", ringkasan: "...", komitmen: ["..."], topik: ["..."] } — simpan maks 14 hari terakhir
  ],
  rencana_harian: {
    tanggal: "",       // "YYYY-MM-DD"
    usulan: [],        // [{ teks, alasan, prioritas: "tinggi"|"sedang" }]
    diterima: false,
  },
  onboarding: {
    aktif: false,
    langkah: 0,        // 0 = tidak aktif, 1..3 = sedang kenalan
  },
};
```

## Code Style
- ES Modules murni (`export function ...`), bahasa Indonesia konsisten untuk nama domain & pesan ke Aldo, tanpa dependensi eksternal.
- Fungsi logika murni menerima waktu saat ini (`nowWIB`) dan objek `data` sebagai parameter agar deterministik saat diuji:

```js
export function cariPengingatJatuhTempo(daftarJadwal, nowWIB) {
  const tgl = formatTanggalISO(nowWIB);
  const menitSekarang = nowWIB.getUTCHours() * 60 + nowWIB.getUTCMinutes();
  const hariIni = nowWIB.getUTCDay();
  return (daftarJadwal || []).filter((j) =>
    apakahJadwalJatuhTempo(j, { tgl, menitSekarang, hariIni })
  );
}
```

## Functional Requirements per Module

### 1. `memory-goals`
- **Profil & Memori Terstruktur:**
  - Tool AI `simpan_profil` (perbarui pekerjaan/rutinitas/preferensi/hal_penting) dan `hapus_memori` (jika Aldo minta Nadia melupakan/mengkoreksi info lama).
  - Tetap kompatibel dengan `data.memori` lama (otomatis terbaca bersama `profil`).
- **Tujuan Jangka Pendek & Panjang:**
  - Tool AI `kelola_tujuan` (`aksi: "tambah"|"progres"|"selesai"|"hapus"`, `tipe: "pendek"|"panjang"`, `judul`, `kategori`, `target_tgl`, `progres`).
  - Perintah Telegram `/tujuan` untuk melihat daftar tujuan jangka pendek & panjang + progresnya.
- **Conversation Digest (Ingatan Lintas Percakapan):**
  - Menyimpan poin & komitmen penting dari `riwayat_chat` harian ke `ringkasan_obrolan` (maks 14 hari terakhir) menggunakan model ringan `llama-3.1-8b-fast` saat malam (19:00 WIB) atau ketika panjang chat harian mencapai ambang batas (mis. >= 8 pesan baru sejak digest terakhir), dengan deduplikasi agar hemat kuota AI.
- **Alur Kenalan Singkat (`/kenalan`):**
  - 3 pertanyaan singkat berurutan di Telegram: (1) kesibukan & rutinitas harian, (2) 1–2 tujuan jangka pendek (1–3 bulan), (3) 1–2 tujuan jangka panjang (1 tahun+). Jawaban langsung disimpan ke `profil` & `tujuan`.

### 2. `reminders`
- **CRUD Jadwal & Pengingat:**
  - Tool AI `kelola_jadwal` (`aksi: "tambah"|"hapus"|"nonaktif"`, `judul`, `jam: "HH:MM"`, `tanggal: "YYYY-MM-DD"` opsional, `ulang: "sekali"|"harian"|"mingguan"`, `hari: [0..6]` opsional).
  - Perintah Telegram `/jadwal` untuk melihat daftar pengingat aktif + tombol hapus/nonaktif cepat.
- **Cron Pengecek 5 Menit (`*/5 * * * *`):**
  - `scheduled(event, env)` bercabang berdasarkan `event.cron`:
    - `0 0 * * *`, `0 5 * * *`, `0 12 * * *` → Check-in 3x dinamis.
    - `*/5 * * * *` → HANYA jalankan pengecek pengingat jatuh tempo (`0` pemanggilan AI, hening total bila kosong).
  - Window kecocokan: `menitJadwal <= menitSekarang && menitSekarang < menitJadwal + 5` (atau `snooze_sampai` sudah lewat dalam window 10 menit), dicegah kirim ganda lewat `terakhir_kirim`.
  - Pengingat `ulang: "sekali"` otomatis ditandai `aktif: false` setelah terkirim (kecuali user menekan Snooze).
- **Tombol Interaktif di Pesan Pengingat:**
  - `✅ Beres` (`jadwal:selesai:<id>`) — catat XP +10 & matikan jika sekali jalan.
  - `⏰ Snooze 15m` (`jadwal:snooze:<id>`) — geser pengingat +15 menit WIB dan re-aktifkan sementara.

### 3. `proactive-planner`
- **Analisis Kebiasaan Deterministik (0 AI neurons):**
  - Menghitung ringkasan kebiasaan dari data lokal: rata-rata tidur & langkah Redmi Watch 7 hari, pengeluaran 7 hari vs rata-rata, rasio tugas selesai vs telat, streak aktif, dan komitmen dari `ringkasan_obrolan` kemarin.
- **3x Check-in AI Dinamis (07:00, 12:00, 19:00 WIB):**
  - **07:00 WIB (Morning Planner):** Meminta AI menghasilkan sapaan hangat personal (nyambung obrolan kemarin & data tidur Watch), **usulan 3–5 to-do harian** yang selaras dengan `tujuan` & `jadwal` hari ini, serta **1 rekomendasi kebiasaan**. Usulan disimpan di `rencana_harian` dan tombol `✅ Pakai Rencana Ini` (`rencana:terima`) ditawarkan agar 1 klik langsung menambahkannya ke `data.tugas` (anti-duplikat).
  - **12:00 WIB (Midday Habit Check):** Sapaan personal mengecek progres tugas pagi, jadwal sore hari ini, dan 1 saran kebiasaan ringan (misal langkah masih rendah / belum ada progres).
  - **19:00 WIB (Night Wrap-up & Digest):** Sapaan reflektif personal berdasarkan pencapaian hari ini, memicu penyimpanan *Conversation Digest* hari itu (memakai model ringan 8B), dan tetap menjalankan Ringkasan Mingguan di Minggu malam.
  - **Fallback Aman:** Jika Workers AI error atau kuota harian habis, otomatis fallback ke pesan terpersonalisasi berbasis data deterministik (tidak pernah diam/crash).

### 4. `decision-helper`
- **Pemicu:** Perintah `/putuskan <dilema>` ATAU pemanggilan tool AI `bantu_keputusan` saat Aldo menanyakan pilihan/dilema di chat bebas (misal *"mending beli X atau nabung?"*, *"malam ini lanjut kerja atau tidur?"*).
- **Konteks Keputusan:** Menggabungkan saldo 3 kantong + budget bulanan, daftar tujuan jangka pendek & panjang, data tidur/langkah Redmi Watch hari ini, jadwal & tugas mendesak, serta profil preferensi Aldo.
- **Format Jawaban:** Ringkas dan mudah dibaca di Telegram: (1) Fakta kunci dari datamu, (2) Pro & Kontra tiap opsi, (3) **1 Rekomendasi Jelas** ala Nadia + alasan singkat.

## Testing Strategy
- **Unit tests (`cloud/tests/*.test.js`)** menggunakan `node --test` + `node:assert/strict`.
- Pendekatan **TDD (Red-Green-Refactor)** untuk setiap modul sebelum integrasi ke `worker.js`:
  - `memory-goals.test.js`: normalisasi default data, CRUD tujuan, batas panjang memori/profil, pembersihan/deduplikasi digest, alur langkah onboarding.
  - `reminders.test.js`: validasi jam/tanggal/hari, kecocokan window 5 menit untuk sekali/harian/mingguan, anti-double-send, transisi snooze +15 menit, linting lintas tengah malam.
  - `proactive-planner.test.js`: kalkulator pola kebiasaan (tidur kurang, langkah tinggi, tugas telat), penerimaan usulan to-do anti-duplikat, pemisahan fallback saat AI gagal.
  - `decision-helper.test.js`: perakitan konteks keputusan & validasi format output/fallback.
- **Verification build:** `npx.cmd wrangler deploy --dry-run` memastikan bundle Cloudflare Workers valid tanpa error import/syntax.

## Boundaries
- **Always:**
  - Tulis unit test gagal dulu (TDD) sebelum menulis implementasi modul.
  - Jaga 100% kompatibilitas field JSON lama di D1 agar `web-next` & fitur existing tidak rusak.
  - Pastikan semua fungsi AI punya fallback aman jika kuota Workers AI habis.
  - Pisahkan `event.cron` agar cron `*/5 * * * *` tidak pernah memanggil AI saat tidak ada pengingat jatuh tempo.
- **Ask first:**
  - Menjalankan `npx.cmd wrangler deploy` ke production Cloudflare Workers (setelah semua test & review hijau).
  - Mengubah `schema.sql` atau menambah dependency npm eksternal.
- **Never:**
  - Mengubah atau menghapus data D1 production secara destruktif.
  - Menulis secret/token Telegram atau API key ke file repositori.
  - Menghapus atau men-skip unit test agar terlihat hijau.

## Success Criteria
1. Seluruh unit test di `cloud/tests/*.test.js` lulus 100% lewat `node --test`.
2. `npx.cmd wrangler deploy --dry-run` sukses tanpa error.
3. Melalui chat Telegram biasa maupun slash command:
   - Aldo bisa menambah/melihat/update tujuan jangka pendek & panjang (`/tujuan` atau chat natural).
   - Aldo bisa memasang pengingat spesifik jam (sekali jalan / berulang) lewat chat atau `/jadwal`, dan cron `*/5 * * * *` menembak tepat waktu 1x saja dengan tombol `✅ Beres` & `⏰ Snooze 15m`.
   - Cron 07:00, 12:00, dan 19:00 WIB menghasilkan pesan AI dinamis berbasis profil, tujuan, kebiasaan, dan ringkasan obrolan kemarin (dengan tombol `✅ Pakai Rencana Ini` di pagi hari).
   - Obrolan penting otomatis diringkas ke `ringkasan_obrolan` agar konteks antar hari tetap terjaga.
   - Pertanyaan dilema (`/putuskan` atau chat galau) dijawab dengan analisis pro/kontra + 1 rekomendasi tegas yang merujuk data nyata Aldo.
4. Semua endpoint & fitur existing (`/api/data`, `/api/kesehatan`, `/btc`, `/coach`, `/quest`, `/belajar`, stiker, VN, foto struk) tetap berjalan normal tanpa regresi.

## Out of Scope (Deferred to V2)
- Tampilan halaman baru Tujuan, Jadwal, dan Profil Memori di Web Dashboard (`web-next`) — ditunda sampai pengalaman Telegram V1 terbukti nyaman.
- Integrasi Google Calendar dua arah — kompleksitas OAuth tidak sebanding untuk MVP.
- Balasan Voice Note (TTS) dari Nadia — ditunda sampai kualitas percakapan teks & memori V1 solid.
- Notifikasi alert harga BTC otomatis di luar chat — dapat ditambahkan sebagai delta spec terpisah setelah V1.

## Open Questions
1. Untuk **usulan To-Do Harian tiap pagi (07:00 WIB)**, apakah sudah oke jika menunggu kamu klik tombol `✅ Pakai Rencana Ini` dulu sebelum masuk daftar tugas aktif (biar nggak menuh-menuhin list kalau lagi pengen ganti)?
2. Untuk **pengingat kustom**, apakah tombol `✅ Beres` dan `⏰ Snooze 15m` sudah pas, atau mau ada opsi snooze lain (misal 1 jam)?
