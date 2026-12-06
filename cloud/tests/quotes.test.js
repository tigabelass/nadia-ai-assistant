import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  kunciMingguWIB,
  perluRefreshQuotes,
  parseQuotesAI,
  generateQuotesMingguan,
  pilihQuoteHariIni,
  normalisasiQuotes,
} from "../src/modules/quotes.js";

function wibDate(y, m, d, hh = 8) {
  return new Date(Date.UTC(y, m - 1, d, hh, 0, 0));
}

describe("quotes module: kunciMingguWIB & perluRefreshQuotes", () => {
  it("membedakan minggu saat berganti dari Minggu ke Senin", () => {
    const minggu = wibDate(2026, 12, 6); // Minggu
    const senin = wibDate(2026, 12, 7); // Senin minggu baru
    assert.equal(kunciMingguWIB(minggu), "2026-W49");
    assert.equal(kunciMingguWIB(senin), "2026-W50");
  });

  it("mendeteksi perlu refresh saat kosong atau edisi sudah beda minggu", () => {
    const sabtu = wibDate(2026, 12, 5);
    assert.equal(perluRefreshQuotes(null, sabtu), true);

    const sama = {
      edisi: "2026-W49",
      diperbarui: "2026-12-05",
      sumber: "ai",
      daftar: [
        { teks: "Satu quote cukup panjang untuk validasi.", penulis: "Nadia ✨", kategori: "Gen Z" },
        { teks: "Dua quote cukup panjang untuk validasi.", penulis: "Nadia ✨", kategori: "Fokus" },
        { teks: "Tiga quote cukup panjang untuk validasi.", penulis: "Nadia ✨", kategori: "Mindset" },
        { teks: "Empat quote cukup panjang untuk validasi.", penulis: "Nadia ✨", kategori: "Tenang" },
      ],
    };
    assert.equal(perluRefreshQuotes(sama, sabtu), false);
    assert.equal(perluRefreshQuotes(sama, wibDate(2026, 12, 7)), true);
  });
});

describe("quotes module: parseQuotesAI & anti-duplikat", () => {
  it("mem-parse JSON meski dibungkus teks dan menyaring duplikat minggu lalu", () => {
    const lama = [{ teks: "Quote lama yang tidak boleh terulang lagi.", penulis: "Nadia ✨", kategori: "Gen Z" }];
    const raw =
      'Berikut daftarnya:\n[\n' +
      '{"teks":"Quote lama yang tidak boleh terulang lagi.","penulis":"Nadia ✨","kategori":"Gen Z"},\n' +
      '{"teks":"Fokus satu langkah hari ini jauh lebih valid daripada rencana selangit.","penulis":"Nadia ✨","kategori":"Fokus"},\n' +
      '{"teks":"Uang yang tenang datang dari keputusan kecil yang sabar setiap hari.","penulis":"Morgan Housel (adaptasi)","kategori":"Keuangan"},\n' +
      '{"teks":"Pendek","penulis":"X","kategori":"Mindset"}\n]';

    const hasil = parseQuotesAI(raw, lama);
    assert.equal(hasil.length, 2);
    assert.equal(hasil[0].kategori, "Fokus");
    assert.equal(hasil[1].kategori, "Keuangan");
  });
});

describe("quotes module: generateQuotesMingguan & pilihQuoteHariIni", () => {
  it("mengembalikan batch AI yang valid saat AI merespons normal", async () => {
    const sabtu = wibDate(2026, 12, 5);
    const fakeAI = async () =>
      JSON.stringify([
        { teks: "Satu kebiasaan rapi hari ini menyelamatkan stres minggu depan.", penulis: "Nadia ✨", kategori: "Konsisten" },
        { teks: "Saldo aman itu bentuk self-care paling realistis buat anak muda.", penulis: "Nadia ✨", kategori: "Keuangan" },
        { teks: "Kerjakan hal terpenting sebelum distraksi pagi mengambil alih.", penulis: "Cal Newport (adaptasi)", kategori: "Fokus" },
        { teks: "Napas dulu sebentar, kamu nggak harus lari terus setiap hari.", penulis: "Nadia ✨", kategori: "Tenang" },
        { teks: "Disiplin kecil yang diulang diam-diam mengubah arah hidup.", penulis: "James Clear (adaptasi)", kategori: "Mindset" },
      ]);

    const res = await generateQuotesMingguan({}, {}, sabtu, { panggilAIFn: fakeAI });
    assert.equal(res.edisi, "2026-W49");
    assert.equal(res.sumber, "ai");
    assert.equal(res.daftar.length, 5);

    const picked = pilihQuoteHariIni(res, sabtu);
    assert.equal(picked.edisi, "2026-W49");
    assert.ok(picked.quote.teks.length >= 15);
  });

  it("fallback aman ke cadangan mingguan jika AI gagal", async () => {
    const sabtu = wibDate(2026, 12, 5);
    const failAI = async () => {
      throw new Error("quota exceeded");
    };
    const res = await generateQuotesMingguan({}, {}, sabtu, { panggilAIFn: failAI });
    assert.equal(res.edisi, "2026-W49");
    assert.equal(res.sumber, "cadangan");
    assert.equal(res.daftar.length, 7);
    assert.equal(normalisasiQuotes(res).daftar.length, 7);
  });
});
