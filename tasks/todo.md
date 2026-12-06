# Tasks: Nadia Chief of Staff (V1)

## Task 1: Setup test harness & build `memory-goals` module (TDD)
**Description:** Tambahkan `cloud/package.json` minimal (`"type": "module"`) lalu bangun modul `memory-goals.js` mencakup normalisasi state baru, profil terstruktur, CRUD tujuan jangka pendek/panjang, penyimpanan/deduplikasi conversation digest, formatter konteks ringkas untuk AI, dan mesin state onboarding `/kenalan` (3 langkah).

**Acceptance criteria:**
- [ ] Default extensions tidak menimpa field existing dan mengisi struktur valid bila data lama belum punya field baru.
- [ ] Profil & memori mendukung tambah/update/hapus unik dengan batas kapasitas aman.
- [ ] Tujuan mendukung tambah, update progres (0..100), tandai selesai, hapus, dan pemisahan `pendek` vs `panjang`.
- [ ] Conversation digest menyimpan ringkasan/komitmen per tanggal (maks 14 hari), deduplikasi komitmen, dan menentukan kapan digest otomatis perlu dijalankan.
- [ ] Alur `/kenalan` memandu 3 langkah dan menyimpan hasil ke `profil` dan `tujuan`.

**Verification:**
- [ ] Tests pass: `node --test tests/memory-goals.test.js`

**Dependencies:** None  
**Files likely touched:** `cloud/package.json`, `cloud/src/modules/memory-goals.js`, `cloud/tests/memory-goals.test.js`  
**Estimated scope:** Medium (3 files)

---

## Task 2: Build `reminders` module (TDD)
**Description:** Bangun modul `reminders.js` untuk manajemen jadwal & pengingat kustom (sekali jalan, harian, mingguan), evaluasi jatuh tempo WIB dalam window 5 menit, anti-double-send, tombol Telegram, dan snooze +15 menit (termasuk lintas tengah malam).

**Acceptance criteria:**
- [ ] Validasi format jam `HH:MM`, tanggal `YYYY-MM-DD`, dan daftar hari `[0..6]`.
- [ ] Evaluasi jatuh tempo cocok tepat untuk tipe `sekali`, `harian`, `mingguan`, dan `snooze_sampai`.
- [ ] Anti-double-send mencegah jadwal terkirim ulang di window/hari yang sama; jadwal `sekali` otomatis nonaktif setelah terkirim.
- [ ] Snooze +15 menit menggeser waktu dengan benar termasuk transisi 23:50 -> 00:05 hari berikutnya.

**Verification:**
- [ ] Tests pass: `node --test tests/reminders.test.js`

**Dependencies:** None  
**Files likely touched:** `cloud/src/modules/reminders.js`, `cloud/tests/reminders.test.js`  
**Estimated scope:** Small (2 files)

---

## Checkpoint: Foundation
- [ ] `node --test tests/memory-goals.test.js tests/reminders.test.js` lulus 100%

---

## Task 3: Build `proactive-planner` module (TDD)
**Description:** Bangun modul `proactive-planner.js` untuk analisis pola kebiasaan deterministik (Redmi Watch 7 hari, pengeluaran 7 hari, tugas selesai/telat, komitmen kemarin), builder prompt & parser check-in AI dinamis (07:00 / 12:00 / 19:00 WIB) beserta fallback aman tanpa AI, dan aksi penerimaan usulan to-do pagi anti-duplikat.

**Acceptance criteria:**
- [ ] Analisis kebiasaan menghitung rata-rata tidur, langkah, belanja 7 hari, jumlah tugas telat, dan saran kebiasaan deterministik.
- [ ] Parser respon AI pagi/siang/malam mengekstrak `pesan`, `mood`, dan `usulan_todo` (maks 5) dengan fallback aman jika JSON rusak/AI gagal.
- [ ] Menerima `rencana_harian` menambahkan usulan to-do ke `data.tugas` tanpa duplikat dan menandai `diterima: true`.

**Verification:**
- [ ] Tests pass: `node --test tests/proactive-planner.test.js`

**Dependencies:** Task 1, Task 2  
**Files likely touched:** `cloud/src/modules/proactive-planner.js`, `cloud/tests/proactive-planner.test.js`  
**Estimated scope:** Small (2 files)

---

## Task 4: Build `decision-helper` module (TDD)
**Description:** Bangun modul `decision-helper.js` untuk merakit konteks keputusan harian Aldo (saldo kantong, budget, tujuan aktif, tidur/energi Watch, jadwal & tugas hari ini), membangun prompt analisis keputusan, dan memformat output pro/kontra + 1 rekomendasi tegas beserta fallback aman.

**Acceptance criteria:**
- [ ] Konteks keputusan meringkas angka keuangan, tujuan aktif, kondisi kesehatan hari ini, dan beban jadwal secara ringkas.
- [ ] Formatter hasil menampilkan fakta kunci, pro/kontra opsi, dan 1 rekomendasi tegas siap kirim ke Telegram.
- [ ] Fallback deterministik tetap memberikan panduan terstruktur jika panggilan AI gagal.

**Verification:**
- [ ] Tests pass: `node --test tests/decision-helper.test.js`

**Dependencies:** Task 1, Task 2  
**Files likely touched:** `cloud/src/modules/decision-helper.js`, `cloud/tests/decision-helper.test.js`  
**Estimated scope:** Small (2 files)

---

## Checkpoint: Core Modules
- [ ] `node --test tests/*.test.js` lulus 100% untuk semua 4 modul

---

## Task 5: Integrate modules into `worker.js` & `wrangler.toml`
**Description:** Integrasikan keempat modul ke `cloud/src/worker.js` (ekstensi `bacaData`/`simpanData`, tool AI baru `simpan_profil`, `hapus_memori`, `kelola_tujuan`, `kelola_jadwal`, `bantu_keputusan`, slash command `/tujuan`, `/jadwal`, `/kenalan`, `/putuskan`, callback `rencana:terima`, `rencana:tolak`, `jadwal:selesai`, `jadwal:snooze`, `jadwal:hapus`, split cron `event.cron`, dan auto conversation digest) serta tambahkan `"*/5 * * * *"` di `cloud/wrangler.toml`.

**Acceptance criteria:**
- [ ] Semua field existing tetap terjaga di `bacaData`/`simpanData` dan `/api/data`.
- [ ] `scheduled(event, env)` hanya menjalankan reminder checker pada `*/5 * * * *` (0 AI calls saat kosong) dan check-in AI dinamis pada 07:00/12:00/19:00 WIB.
- [ ] Semua command & callback baru bekerja rapi dengan autentikasi chat pribadi existing.

**Verification:**
- [ ] Tests pass: `node --test tests/*.test.js`
- [ ] Dry-run build succeeds: `npx.cmd wrangler deploy --dry-run`

**Dependencies:** Tasks 1–4  
**Files likely touched:** `cloud/src/worker.js`, `cloud/wrangler.toml`, `cloud/tests/worker-integration.test.js`  
**Estimated scope:** Medium (3 files)

---

## Task 6: Full verification & specialist code/security review
**Description:** Jalankan seluruh test suite, validasi dry-run bundle Wrangler, dan lakukan review kualitas + keamanan dengan subagent `code-reviewer` dan `security-auditor`, lalu perbaiki temuan kritikal/tinggi jika ada.

**Acceptance criteria:**
- [ ] Seluruh test lulus 100% tanpa skip.
- [ ] `wrangler deploy --dry-run` sukses tanpa error/warning fatal.
- [ ] Tidak ada temuan keamanan atau bug kritikal tersisa.

**Verification:**
- [ ] Tests pass: `node --test tests/*.test.js`
- [ ] Dry-run build succeeds: `npx.cmd wrangler deploy --dry-run`

**Dependencies:** Task 5  
**Files likely touched:** Perbaikan review jika diperlukan  
**Estimated scope:** Small
