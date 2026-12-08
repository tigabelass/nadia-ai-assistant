import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aturBudgetKategori,
  cekPeringatanBudgetKategori,
  hitungPrediksiGajian,
  hitungSelisihSaldo,
  parseLangkahKecil,
  deteksiHariBerat,
  saringTugasHariBerat,
  aktifkanStreakFreeze,
  apakahStreakTerlindungiFreeze,
  aturJamSenyap,
  sedangModeSenyap,
} from "../src/modules/finance-wellbeing.js";

function wib(y, m, d, hh = 10, mm = 0) {
  return new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
}

describe("finance-wellbeing: budget per kategori & prediksi gajian", () => {
  it("mengatur budget kategori dan memicu warning 80% serta 100%", () => {
    const data = { pengaturan: {} };
    const r = aturBudgetKategori(data, "Makan 500rb");
    assert.equal(r.ok, true);
    assert.equal(data.pengaturan.budgetKategori.Makan, 500_000);

    const trx = [
      { tipe: "keluar", kategori: "Makan", jumlah: 420_000, bulan: "2026-12" },
    ];
    const w80 = cekPeringatanBudgetKategori(trx[0], trx, data.pengaturan, "2026-12");
    assert.match(w80, /84%/);

    trx.push({ tipe: "keluar", kategori: "Makan", jumlah: 100_000, bulan: "2026-12" });
    const w100 = cekPeringatanBudgetKategori(trx[1], trx, data.pengaturan, "2026-12");
    assert.match(w100, /104%/);
  });

  it("menghitung prediksi saldo sampai gajian dan selisih cocok saldo secara deterministik", () => {
    const nowWIB = wib(2026, 12, 15, 12, 0); // 10 hari lagi ke tgl 25
    const nowMs = nowWIB.getTime() - 7 * 3600 * 1000;
    const trx = [
      { id: nowMs - 86_400_000, tipe: "keluar", kantong: "Harian", jumlah: 100_000, tanggal: "14/12/2026" },
      { id: nowMs - 2 * 86_400_000, tipe: "keluar", kantong: "Harian", jumlah: 100_000, tanggal: "13/12/2026" },
    ];
    const pred = hitungPrediksiGajian(trx, 800_000, { tanggalGajian: 25 }, nowWIB);
    assert.equal(pred.hariMenujuGajian, 10);
    assert.equal(pred.rataHarian, 100_000);
    assert.equal(pred.proyeksiSisa, -200_000);
    assert.equal(pred.batasAmanHarian, 80_000);
    assert.equal(pred.status, "defisit");

    const cocok = hitungSelisihSaldo(800_000, "750rb");
    assert.equal(cocok.selisih, -50_000);
    assert.equal(cocok.tipePenyesuaian, "keluar");
    assert.equal(cocok.jumlahPenyesuaian, 50_000);
  });
});

describe("finance-wellbeing: pecah tugas, hari berat, streak freeze & mode senyap", () => {
  it("mem-parse langkah kecil AI dan menyediakan fallback jika AI gagal", () => {
    const ok = parseLangkahKecil('["Riset 3 inspirasi (15m)","Bikin outline utama (20m)"]', "Buat artikel");
    assert.equal(ok.length, 2);
    const fb = parseLangkahKecil("bukan json", "Rapikan CV");
    assert.equal(fb.length, 3);
  });

  it("mendeteksi hari berat saat tidur < 6 jam dan menyaring 1-3 tugas terpenting", () => {
    const data = { kesehatan: { jam_tidur: 4.5 } };
    const hb = deteksiHariBerat(data, "2026-12-08");
    assert.equal(hb.aktif, true);
    assert.equal(hb.kurangTidur, true);

    const tugas = [
      { id: 1, teks: "Santai", selesai: false },
      { id: 2, teks: "Telat", deadline: "2026-12-07", selesai: false },
      { id: 3, teks: "Hari ini", deadline: "2026-12-08", selesai: false },
      { id: 4, teks: "Besok", deadline: "2026-12-09", selesai: false },
    ];
    const top3 = saringTugasHariBerat(tugas, "2026-12-08", 3);
    assert.deepEqual(top3.map((t) => t.teks), ["Telat", "Hari ini", "Besok"]);
  });

  it("melindungi streak dengan Streak Freeze (maks 2x/bulan) & menangani Mode Senyap lintas tengah malam", () => {
    const data = { streak: { hari: 12, terakhir: "2026-12-06", xp: 200, terbaik: 12 }, pengaturan: {} };
    const f1 = aktifkanStreakFreeze(data, "2026-12-07", "2026-12");
    assert.equal(f1.ok, true);
    assert.equal(f1.sisa, 1);
    assert.equal(apakahStreakTerlindungiFreeze(data.streak, "2026-12-07", "2026-12-06"), true);

    const f2 = aktifkanStreakFreeze(data, "2026-12-08", "2026-12");
    assert.equal(f2.sisa, 0);
    const f3 = aktifkanStreakFreeze(data, "2026-12-09", "2026-12");
    assert.equal(f3.ok, false);

    const s = aturJamSenyap(data, "22:00-06:00");
    assert.equal(s.ok, true);
    assert.equal(sedangModeSenyap(data.pengaturan, wib(2026, 12, 8, 23, 30)), true);
    assert.equal(sedangModeSenyap(data.pengaturan, wib(2026, 12, 9, 5, 15)), true);
    assert.equal(sedangModeSenyap(data.pengaturan, wib(2026, 12, 9, 7, 0)), false);
  });
});
