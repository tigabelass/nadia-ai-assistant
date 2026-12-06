# Implementation Plan: Nadia Chief of Staff (V1)

Source spec: `spec/SPEC-nadia-chief-of-staff.md`  
Capability map: `spec/capability-map.md`

## Overview
Membangun 4 modul ESM murni di `cloud/src/modules/` secara bertahap dengan pendekatan TDD (`node --test`) lalu mengintegrasikannya ke `cloud/src/worker.js` dan `cloud/wrangler.toml` tanpa merusak kontrak API/D1 yang sudah dipakai `web-next`.

## Architecture Decisions
- **Pure ESM modules with dependency injection:** Semua fungsi logika menerima `nowWIB`, `data`, atau callback AI sebagai parameter agar 100% deterministik saat diuji dengan `node --test` dan zero external dependencies.
- **Backward-compatible D1 extension:** Menambahkan `profil`, `tujuan`, `jadwal`, `ringkasan_obrolan`, `rencana_harian`, dan `onboarding` sebagai properti opsional dengan default aman di `bacaData`/`simpanData` tanpa migrasi SQL.
- **Cron split (`event.cron`):** Cron `*/5 * * * *` khusus mengecek pengingat jatuh tempo (`0` AI call bila kosong), sedangkan `0 0 * * *`, `0 5 * * *`, dan `0 12 * * *` menjalankan 3x check-in AI dinamis.
- **Model tiering untuk hemat kuota Workers AI gratis:** `llama-3.1-8b-fast` untuk digest obrolan/ekstraksi latar belakang; `llama-3.3-70b` untuk chat utama, morning planner, dan decision helper, dengan fallback deterministik aman bila kuota habis.

## Task List

### Phase 1: Foundation (`memory-goals` & `reminders`)
- [x] Task 1: Setup ESM test harness (`cloud/package.json`) & implement `memory-goals` via TDD
- [x] Task 2: Implement `reminders` module via TDD

### Checkpoint: Foundation
- [x] `node --test tests/memory-goals.test.js tests/reminders.test.js` lulus 100%

### Phase 2: Intelligence (`proactive-planner` & `decision-helper`)
- [x] Task 3: Implement `proactive-planner` (habit analyzer, 3x AI dynamic check-in prompts + fallback, daily to-do accept flow) via TDD
- [x] Task 4: Implement `decision-helper` (dilemma context builder, prompt, parser + safe fallback) via TDD

### Checkpoint: Core Modules
- [x] Seluruh unit test 4 modul (`node --test tests/*.test.js`) lulus 100%

### Phase 3: Integration & Verification
- [x] Task 5: Integrate 4 modules into `cloud/src/worker.js` & `cloud/wrangler.toml` + add integration tests
- [x] Task 6: Run full test suite, `wrangler deploy --dry-run`, plus specialist `code-reviewer` & `security-auditor` pass

### Checkpoint: Ready to Deploy
- [x] Semua test hijau, dry-run bundle bersih, temuan review kritikal beres, siap minta konfirmasi deploy ke Aldo

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Kuota Workers AI gratis habis saat cron + chat ramai | High | Pakai 8B untuk digest latar belakang, ringkas payload konteks, sediakan fallback deterministik di semua cron & decision helper |
| Pengingat kustom terkirim dua kali di window 5 menit | Med | Simpan `terakhir_kirim` (stamp tanggal+jam+menit) & matikan otomatis untuk jadwal `sekali` setelah terkirim |
| Regresi fitur lama di `worker.js` atau `web-next` | High | Field baru bersifat additive dengan default aman; tidak menyentuh kontrak `/api/data` lama; verifikasi dengan unit + integration test & dry-run |
