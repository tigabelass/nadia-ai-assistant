# Deploy Tracker Jossjiss + Nadia (24 Jam Gratis di Cloudflare)

Pastikan sudah:
1. Daftar akun gratis di https://dash.cloudflare.com/sign-up
2. Install Node.js LTS (https://nodejs.org atau `winget install OpenJS.NodeJS.LTS`)

## Langkah Deploy (Sekali Saja)

Buka CMD baru, masuk ke folder `cloud`:
```cmd
cd /d d:\coding\tracker\cloud
```

### 1. Login ke Cloudflare
```cmd
npx wrangler login
```
*(Browser akan terbuka, klik **Allow**)*

### 2. Buat Database D1 (Gratis)
```cmd
npx wrangler d1 create tracker-jossjiss-db
```
Salin `database_id` yang muncul di layar, lalu tempel ke file `wrangler.toml` menggantikan `GANTI_DENGAN_DATABASE_ID`.

### 3. Buat Tabel Database
```cmd
npx wrangler d1 execute tracker-jossjiss-db --remote --file=schema.sql
```

### 4. Simpan Secret (Token Telegram, Chat ID, Webhook Secret, PIN Admin)
Jalankan satu per satu lalu masukkan nilainya saat diminta:
```cmd
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put ADMIN_PIN
```
- `TELEGRAM_WEBHOOK_SECRET`: isi kata acak apa saja (mis. `rahasia_nadia_2026`).
- `ADMIN_PIN`: PIN untuk membuka Web Dashboard (mis. `123456`).

### 5. Deploy!
```cmd
npx wrangler deploy
```
Nanti muncul URL aplikasimu, contoh: `https://tracker-jossjiss.nama-kamu.workers.dev`

### 6. Aktifkan Webhook Telegram (Sekali Klik)
Buka URL ini di browser (ganti `URL_KAMU` dan `PIN_KAMU`):
```
https://URL_KAMU/api/setup-webhook?pin=PIN_KAMU
```
Jika muncul `"ok": true`, **selesai!** Nadia sekarang aktif **24 jam penuh** di Telegram (termasuk pengingat 07:00, 12:00, 19:00 WIB) dan Web Dashboard-mu bisa dibuka dari HP/laptop di `https://URL_KAMU`!

> **Catatan:** Setelah webhook cloud aktif, matikan `python server.py` di PC (karena Telegram tidak bisa pakai polling lokal dan webhook cloud secara bersamaan).
> Untuk memindahkan data lama dari versi lokal ke cloud: klik **Backup JSON** di versi lokal, lalu klik **Restore JSON** di versi cloud!

## Cara Update di Masa Depan
Cukup edit file di folder `cloud/`, lalu jalankan 1 perintah:
```cmd
npx wrangler deploy
```
