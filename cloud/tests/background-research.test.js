import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  tambahAntreanRiset,
  deteksiModeKirimRiset,
  jalankanSatuRisetAntrean,
  ambilDanTandaiRisetSiapKirim,
  formatLaporanRiset,
  MAX_RISET_PER_HARI,
} from "../src/modules/background-research.js";

function wib(y, m, d, hh = 21) {
  return new Date(Date.UTC(y, m - 1, d, hh, 0, 0));
}

describe("background-research: antrean, kuota harian & mode pagi/segera", () => {
  it("mendeteksi mode besok pagi vs segera dan membatasi maksimal 3 riset per hari", () => {
    assert.equal(deteksiModeKirimRiset("riset laptop 10 jutaan, kabari besok pagi"), "pagi");
    assert.equal(deteksiModeKirimRiset("riset harga SSD NVMe"), "segera");

    const data = { riset_antrean: [] };
    const malam = wib(2026, 12, 8, 22);

    const r1 = tambahAntreanRiset(data, { topik: "Laptop 10 jutaan", kirim_mode: "pagi" }, malam);
    assert.equal(r1.ok, true);
    assert.equal(r1.item.target_tgl, "2026-12-09");

    const r2 = tambahAntreanRiset(data, { topik: "SSD NVMe terbaik", kirim_mode: "segera" }, malam);
    const r3 = tambahAntreanRiset(data, { topik: "Monitor 27 inch 2K", kirim_mode: "segera" }, malam);
    assert.equal(r2.ok, true);
    assert.equal(r3.ok, true);

    // Ke-4 di hari yang sama harus ditolak oleh kuota harian
    const r4 = tambahAntreanRiset(data, { topik: "Keyboard mechanical", kirim_mode: "segera" }, malam);
    assert.equal(r4.ok, false);
    assert.equal(data.riset_antrean.length, MAX_RISET_PER_HARI);
  });

  it("menjalankan riset multi-sudut, menggabungkan sumber unik, dan menandai terkirim saat pagi", async () => {
    const data = { riset_antrean: [] };
    tambahAntreanRiset(data, { topik: "Node.js 24 fitur baru", kirim_mode: "pagi" }, wib(2026, 12, 8, 22));

    const fakeCari = async (_env, q) => ({
      ok: true,
      ringkasan: `Temuan untuk ${q}: performa meningkat dan native test runner makin stabil.`,
      sumber: [{ title: "Node Docs", uri: "https://nodejs.org/en/blog" }],
    });
    const fakeAI = async () => ({
      text: "• Performa V8 meningkat.\n• Test runner bawaan makin stabil.\nKesimpulan: layak upgrade buat proyek baru!",
    });

    const run = await jalankanSatuRisetAntrean({}, data, wib(2026, 12, 8, 22), {
      cariWebFn: fakeCari,
      panggilAIFn: fakeAI,
    });
    assert.equal(run.diproses, true);
    assert.equal(run.item.status, "selesai_siap_kirim");
    assert.equal(run.item.sumber.length, 1);

    // Belum boleh dikirim di mode "segera"
    assert.equal(ambilDanTandaiRisetSiapKirim(data, "segera", "2026-12-08").length, 0);

    // Dikirim saat check-in pagi 2026-12-09
    const pagi = ambilDanTandaiRisetSiapKirim(data, "pagi", "2026-12-09");
    assert.equal(pagi.length, 1);
    const teks = formatLaporanRiset(pagi[0]);
    assert.match(teks, /Node\.js 24 fitur baru/);
    assert.match(teks, /https:\/\/nodejs\.org\/en\/blog/);

    // Tidak dikirim ulang kedua kalinya
    assert.equal(ambilDanTandaiRisetSiapKirim(data, "pagi", "2026-12-09").length, 0);
  });
});
