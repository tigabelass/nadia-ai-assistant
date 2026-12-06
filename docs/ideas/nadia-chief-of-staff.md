# Nadia Chief of Staff (Interactive Personal AI Upgrade)

## Problem Statement
Bagaimana mengubah Nadia dari bot pengingat Telegram berbasis template statis (07:00, 12:00, 19:00 WIB) menjadi partner harian (*Personal Chief of Staff*) yang benar-benar mengenal Aldo, memahami tujuan jangka pendek & panjangnya, nyambung dari percakapan sebelumnya, membantu menyusun jadwal & to-do harian, memberi rekomendasi berbasis kebiasaan nyata, dan mendampingi pengambilan keputusan sehari-hari — tanpa berubah menjadi spam?

## Recommended Direction
**Arah A — Nadia Chief of Staff (Telegram-First, Calm 3x Dynamic Check-in + Precision 5-Min Custom Reminders).**

Ketujuh kebutuhan Aldo dibangun sebagai satu siklus konteks yang saling menguatkan di backend Cloudflare Workers (`cloud/`):
1. **Otak Konteks 3 Lapis (`memory-goals`):** Profil & memori terstruktur (fakta, preferensi, rutinitas, bisa ditambah/diperbarui/dilupakan), daftar tujuan jangka pendek & panjang dengan progres, serta *Conversation Digest* harian agar obrolan hari kemarin tetap terbawa ke hari berikutnya.
2. **Jadwal & Pengingat Kustom (`reminders`):** Penjadwalan bahasa alami lewat chat (*sekali jalan* atau *berulang harian/mingguan*) yang dicek setiap 5 menit via cron terpisah yang hening 100% saat tidak ada jadwal jatuh tempo.
3. **Check-in 3x Sehari 100% AI Dinamis + Auto To-Do & Rekomendasi Kebiasaan (`proactive-planner`):**
   - **07:00 WIB (Morning Planner):** Membaca tujuan, jadwal hari ini, tidur Redmi Watch, dan ringkasan kemarin → menyusun usulan 3–5 to-do harian + 1 rekomendasi kebiasaan, siap diterima lewat tombol Telegram (`✅ Pakai Rencana Ini`).
   - **12:00 WIB (Midday Habit Nudge):** Check-in progres siang + saran kebiasaan adaptif (langkah Watch, jajan, tugas tertunda).
   - **19:00 WIB (Night Wrap-up & Digest):** Refleksi ringan 2 arah + auto-ringkas poin penting percakapan hari itu.
4. **Mode Bantu Keputusan (`decision-helper`):** Analisis keputusan sehari-hari (`/putuskan` atau chat galau) yang menimbang saldo kantong, tujuan aktif, tidur/energi Redmi Watch, dan jadwal hari ini lalu memberi pro/kontra ringkas + 1 rekomendasi jujur.

## Key Assumptions to Validate
- [ ] **Kuota Workers AI Gratis (~10.000 neurons/hari):** Background digest/ekstraksi memakai model ringan (`llama-3.1-8b-fast`), sedangkan chat utama, morning planner, dan decision helper memakai `llama-3.3-70b` (dengan fallback otomatis ke 8B/template aman jika kuota mentok). *Validasi:* pantau pemakaian harian selama 3 hari pertama setelah deploy.
- [ ] **Onboarding data awal:** Rekomendasi & daily planner baru terasa tajam setelah Nadia tahu profil dan tujuan Aldo. *Validasi:* sediakan alur `/kenalan` interaktif singkat (3–4 langkah) segera setelah deploy.
- [ ] **Presisi 5 menit untuk pengingat kustom:** Cron `*/5 * * * *` cukup akurat untuk pengingat manusiawi tanpa memboroskan request Worker (288 run/hari, ~0 neurons saat kosong). *Validasi:* uji buat pengingat 5–10 menit ke depan di Telegram.
- [ ] **Kompatibilitas Web Dashboard (`web-next`):** Penambahan field baru di JSON `app_state` tidak merusak endpoint existing `/api/data` maupun tampilan PWA saat ini. *Validasi:* tes endpoint dan schema backward-compatibility lewat unit test.

## MVP Scope (V1)
**Masuk V1:**
- Modul `memory-goals`: profil terstruktur, tujuan jangka pendek & panjang (CRUD via chat & `/tujuan`), conversation digest otomatis, alur kenalan singkat `/kenalan`.
- Modul `reminders`: pengingat sekali jalan & berulang (harian/mingguan) via chat & `/jadwal`, cron pengecek tiap 5 menit (hening jika kosong), tombol snooze/selesai di Telegram.
- Modul `proactive-planner`: check-in 07:00 / 12:00 / 19:00 WIB 100% AI dinamis (dengan fallback anti-gagal), usulan to-do harian interaktif dengan tombol `✅ Pakai Rencana Ini`, serta rekomendasi berbasis kebiasaan (Redmi Watch + keuangan + tugas).
- Modul `decision-helper`: tool & perintah `/putuskan` + deteksi otomatis saat Aldo bertanya dilema di chat, menghasilkan pro/kontra berbasis data nyata + 1 rekomendasi.
- Unit test otomatis (`node --test`) untuk seluruh logika inti murni.

**Keluar V1 (Di luar MVP):**
- Perubahan UI Web Dashboard (`web-next`) untuk menampilkan tujuan/jadwal baru (masuk V2 setelah Telegram terbukti enak dipakai).

## Not Doing (and Why)
- **Sinkronisasi Google Calendar / OAuth eksternal** — terlalu banyak beban setup & pemeliharaan token untuk MVP; jadwal di D1 + Telegram sudah cukup cepat dan terintegrasi langsung dengan otak Nadia.
- **Balasan Voice Note (TTS) dari Nadia** — keren tapi menambah kompleksitas biaya/latensi audio sebelum otak utamanya benar-benar pintar; diparkir ke V2.
- **Spam ping acak di luar 3 jadwal + pengingat buatan Aldo** — Aldo secara eksplisit memilih ritme santai (3x check-in dinamis + pengingat yang memang dipasang sendiri).
- **Mini-game / kuis acak non-tujuan** — fokus V1 adalah utilitas personal yang hidup & relevan dengan tujuan, bukan gimmick.

## Open Questions
1. Untuk alur **usulan To-Do Pagi (07:00 WIB)**, apakah usulan Nadia sebaiknya menunggu konfirmasi tombol `✅ Pakai Rencana Ini` dulu sebelum masuk ke daftar tugas aktif, atau langsung masuk otomatis? *(Default di spec: tunggu klik tombol supaya daftar tugas tetap bersih.)*
2. Untuk **pengingat kustom**, apakah perlu tombol **Snooze 15 menit** dan **Selesai** langsung di pesan notifikasinya? *(Default di spec: Ya, keduanya disediakan.)*
