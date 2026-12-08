import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buatUsulanEksperimenMingguan,
  terimaEksperimen,
  catatCheckinEksperimen,
  evaluasiEksperimenMingguan,
} from "../src/modules/weekly-experiments.js";

function wib(y, m, d, hh = 19) {
  return new Date(Date.UTC(y, m - 1, d, hh, 0, 0));
}

describe("weekly-experiments: usulan, check-in harian, dan evaluasi berbasis data", () => {
  it("membuat usulan eksperimen via AI (anti-duplikat), menerima, mencatat check-in, dan mengevaluasi jujur", async () => {
    const data = {
      tugas: [
        { id: 1, teks: "Tugas A", selesai: true },
        { id: 2, teks: "Tugas B", selesai: false },
      ],
      transaksi: [],
      kesehatan: {
        jam_tidur: 5.5,
        riwayat: [
          { tanggal: "2026-12-04", jam_tidur: 5.5, langkah: 4000 },
          { tanggal: "2026-12-05", jam_tidur: 5.8, langkah: 4200 },
          { tanggal: "2026-12-06", jam_tidur: 5.6, langkah: 4500 },
          { tanggal: "2026-12-07", jam_tidur: 5.9, langkah: 4800 },
        ],
      },
    };

    const fakeAI = async () =>
      JSON.stringify({
        judul: "Taruh HP 20 menit sebelum tidur",
        hipotesis: "Biar rata-rata tidur naik di atas 6.5 jam minggu ini.",
        metrik: "tidur",
      });

    const exp = await buatUsulanEksperimenMingguan({}, data, wib(2026, 12, 8), { panggilAIFn: fakeAI });
    assert.equal(exp.status, "usulan");
    assert.equal(exp.judul, "Taruh HP 20 menit sebelum tidur");

    const acc = terimaEksperimen(data, exp.id);
    assert.equal(acc.ok, true);
    assert.equal(data.eksperimen.aktif.status, "berjalan");

    // Check-in 4 hari (dan anti-duplikat hari yang sama)
    assert.equal(catatCheckinEksperimen(data, "2026-12-09").baruDitambah, true);
    assert.equal(catatCheckinEksperimen(data, "2026-12-09").baruDitambah, false);
    catatCheckinEksperimen(data, "2026-12-10");
    catatCheckinEksperimen(data, "2026-12-11");
    catatCheckinEksperimen(data, "2026-12-12");

    // Simulasikan tidur membaik & tugas beres semua
    data.kesehatan.riwayat = [
      { tanggal: "2026-12-09", jam_tidur: 7.0, langkah: 6000 },
      { tanggal: "2026-12-10", jam_tidur: 7.2, langkah: 6200 },
      { tanggal: "2026-12-11", jam_tidur: 6.9, langkah: 6100 },
      { tanggal: "2026-12-12", jam_tidur: 7.1, langkah: 6500 },
    ];
    data.tugas[1].selesai = true;

    const evalRes = evaluasiEksperimenMingguan(data, wib(2026, 12, 13), true);
    assert.equal(evalRes.ok, true);
    assert.equal(evalRes.dataCukup, true);
    assert.match(evalRes.ringkasan, /4\/7 hari/);
    assert.match(evalRes.ringkasan, /Terbukti ngefek positif/);
    assert.equal(data.eksperimen.aktif, null);
    assert.equal(data.eksperimen.riwayat.length, 1);
  });

  it("memberi peringatan jujur jika data belum cukup lengkap (anti false correlation)", async () => {
    const data = { tugas: [], transaksi: [], kesehatan: { riwayat: [] } };
    const exp = await buatUsulanEksperimenMingguan({}, data, wib(2026, 12, 8), {
      panggilAIFn: async () => {
        throw new Error("offline");
      },
    });
    assert.equal(exp.status, "usulan");
    terimaEksperimen(data, exp.id);
    catatCheckinEksperimen(data, "2026-12-09"); // cuma 1 hari

    const evalRes = evaluasiEksperimenMingguan(data, wib(2026, 12, 13), false);
    assert.equal(evalRes.dataCukup, false);
    assert.match(evalRes.ringkasan, /belum cukup lengkap/);
  });
});
