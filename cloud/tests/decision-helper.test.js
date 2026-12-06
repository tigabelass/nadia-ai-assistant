import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  bangunKonteksKeputusan,
  bangunPromptKeputusan,
  parseDanFormatKeputusan,
  buatFallbackKeputusan,
} from "../src/modules/decision-helper.js";

function wib(iso) {
  return new Date(iso);
}

describe("decision-helper: konteks, prompt & formatter", () => {
  it("merakit konteks keputusan dari saldo, tujuan, kesehatan Watch, dan jadwal hari ini", () => {
    const now = wib("2026-12-03T18:00:00Z");
    const data = {
      profil: { pekerjaan: "Engineer", preferensi: ["hemat", "anti ribet"] },
      pengaturan: { targetDarurat: 10000000, budgetBulanan: 2500000 },
      tujuan: [
        { id: 1, tipe: "pendek", judul: "Rilis Nadia V1", status: "aktif", progres: 70 },
        { id: 2, tipe: "panjang", judul: "Dana darurat 6 bulan", status: "aktif", progres: 40 },
      ],
      kesehatan: { tanggal: "2026-12-03", jam_tidur: 5.5, langkah: 6400 },
      jadwal: [{ id: 1, judul: "Tidur awal", jam: "22:30", ulang: "harian", aktif: true }],
      tugas: [{ id: 1, teks: "Beresin unit test", selesai: false, deadline: "2026-12-03" }],
    };
    const saldoInfo = {
      saldo: { Harian: 1200000, "Dana Darurat": 4000000, Investasi: 2000000 },
      totalAset: 7200000,
    };

    const ctx = bangunKonteksKeputusan(data, saldoInfo, now);
    assert.equal(ctx.keuangan.saldo_harian, 1200000);
    assert.equal(ctx.kesehatan_hari_ini.jam_tidur, 5.5);
    assert.equal(ctx.tujuan_aktif.length, 2);
    assert.equal(ctx.jadwal_hari_ini.length, 1);

    const msgs = bangunPromptKeputusan("Mending beli headphone 800rb atau tahan dulu?", ctx, "Aldo");
    assert.equal(msgs.length, 2);
    assert.match(msgs[1].content, /headphone 800rb/);
  });

  it("mem-parse JSON AI keputusan menjadi pesan Telegram terstruktur dengan pro/kontra dan rekomendasi", () => {
    const raw = JSON.stringify({
      mood: "mikir",
      fakta_kunci: ["Saldo Harian Rp 1.200.000", "Dana Darurat masih 40% dari target"],
      opsi: [
        { nama: "Beli sekarang", pro: "Langsung nyaman kerja", kontra: "Saldo harian langsung menipis 66%" },
        { nama: "Tunda bulan depan", pro: "Cashflow aman & tujuan darurat jalan", kontra: "Tahan keinginan sebentar" },
      ],
      rekomendasi: "Tunda sampai gajian berikutnya atau sisihkan dulu dari budget belanja biar saldo harian aman.",
      pertanyaan_lanjut: "Headphone lama masih bisa dipakai dulu nggak minggu ini?",
    });

    const out = parseDanFormatKeputusan(raw, "Beli headphone 800rb?", {}, "Aldo");
    assert.equal(out.mood, "mikir");
    assert.match(out.teks, /BANTU KEPUTUSAN/i);
    assert.match(out.teks, /Beli sekarang/);
    assert.match(out.teks, /Rekomendasi Nadia/i);
    assert.match(out.teks, /Headphone lama/);
  });

  it("menyediakan fallback aman berbasis data jika respon AI error atau bukan JSON", () => {
    const ctx = {
      keuangan: { saldo_harian: 900000, dana_darurat: 2000000, target_darurat: 10000000 },
      kesehatan_hari_ini: { jam_tidur: 5, langkah: 3000 },
      tujuan_aktif: [{ judul: "Dana darurat aman", tipe: "panjang", progres: 20 }],
      tugas_mendesak: ["Beresin bug"],
    };
    const fb = buatFallbackKeputusan("Malam ini lanjut lembur atau tidur?", ctx, "Aldo");
    const out = parseDanFormatKeputusan("ERROR_INVALID", "Malam ini lanjut lembur atau tidur?", ctx, "Aldo");
    assert.equal(out.teks, fb.teks);
    assert.match(out.teks, /5 jam/);
    assert.match(out.teks, /Dana darurat aman/);
  });
});
