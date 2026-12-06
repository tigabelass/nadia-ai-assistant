# Capability Map: Nadia Chief of Staff (V1)

Inisiatif ini terdiri dari 4 kapabilitas independen yang dapat diuji secara terpisah dan dirakit bertahap ke `cloud/src/worker.js` tanpa memutus fitur existing.

| Module id | Responsibility | Depends on | Target File |
|---|---|---|---|
| `memory-goals` | Profil terstruktur pemilik, tujuan jangka pendek & panjang, memori percakapan (`ringkasan_obrolan`), snapshot konteks ringkas untuk LLM, dan alur `/kenalan` | — | `cloud/src/modules/memory-goals.js` |
| `reminders` | Pengelolaan jadwal & pengingat kustom (sekali jalan, harian, mingguan), parsing & evaluasi jatuh tempo WIB per 5 menit, anti-double-send, dan snooze | — | `cloud/src/modules/reminders.js` |
| `proactive-planner` | Analisis pola kebiasaan (Redmi Watch, keuangan, tugas), pembangkit prompt & fallback untuk 3x check-in AI dinamis (07:00/12:00/19:00 WIB), usulan to-do harian + aksi terima rencana, dan pemicu digest malam | `memory-goals`, `reminders` | `cloud/src/modules/proactive-planner.js` |
| `decision-helper` | Deteksi pertanyaan keputusan, perakitan konteks keputusan (saldo, tujuan, energi Watch, jadwal), prompt khusus pro/kontra + 1 rekomendasi tegas, dan parser hasil aman | `memory-goals`, `reminders` | `cloud/src/modules/decision-helper.js` |

## Build Order

```text
memory-goals ──┬──→ proactive-planner ──┐
               │                         ├──→ worker-integration (worker.js + wrangler.toml)
reminders    ──┴──→ decision-helper   ──┘
```

1. **Phase 1:** `memory-goals` + unit tests (`cloud/tests/memory-goals.test.js`)
2. **Phase 2:** `reminders` + unit tests (`cloud/tests/reminders.test.js`)
3. **Phase 3:** `proactive-planner` + `decision-helper` + unit tests (`cloud/tests/proactive-planner.test.js`, `cloud/tests/decision-helper.test.js`)
4. **Phase 4:** Integrasi ke `cloud/src/worker.js` (tools AI baru, slash command `/tujuan`, `/jadwal`, `/kenalan`, `/putuskan`, callback tombol baru, split cron `event.cron`) + `cloud/wrangler.toml` + uji menyeluruh & review sebelum deploy.

## Boundary Contracts
- Setiap modul baru adalah **pure ESM** tanpa ketergantungan global `env` di fungsi logika murni (injeksi dependensi untuk waktu/AI agar 100% bisa diuji dengan `node --test`).
- Seluruh state disimpan sebagai field tambahan di JSON `app_state` (`key = 'data'`) dengan default aman saat field belum ada — **tanpa mengubah `schema.sql`** dan **tanpa mengubah kontrak field lama** yang dipakai `web-next`.
