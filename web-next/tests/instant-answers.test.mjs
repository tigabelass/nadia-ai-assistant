import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { jawabInstanNadia } from "../components/nadiaInstantAnswers.js";

const now = new Date();
const bulanIni = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

const SAMPLE_TUGAS = [
  { id: 1, teks: "Review PR backend", selesai: false, deadline: "2026-12-30" },
  { id: 2, teks: "Olahraga pagi", selesai: true },
];

const SAMPLE_TX = [
  { id: 1, tipe: "masuk", jumlah: 5000000, kantong: "Harian", kategori: "Gaji", catatan: "Gaji", bulan: bulanIni },
  { id: 2, tipe: "transfer", jumlah: 1500000, dari: "Harian", ke: "Dana Darurat", catatan: "Tabung darurat", bulan: bulanIni },
  { id: 3, tipe: "keluar", jumlah: 35000, kantong: "Harian", kategori: "Makan", catatan: "Kopi susu", bulan: bulanIni },
  { id: 4, tipe: "keluar", jumlah: 40000, kantong: "Harian", kategori: "Makan", catatan: "Kopi susu", bulan: bulanIni },
  { id: 5, tipe: "keluar", jumlah: 25000, kantong: "Harian", kategori: "Transport", catatan: "Bensin", bulan: bulanIni },
];

describe("nadiaInstantAnswers: 0ms deterministic data & Gen-Z roast engine", () => {
  it("menjawab Ringkasan Data, Pengeluaran Terbesar, Tugas Belum Selesai, dan Simulasi Darurat secara instan", () => {
    const ringkas = jawabInstanNadia({
      pertanyaan: "Buat ringkasan singkat kondisi tugas dan keuangan saya saat ini.",
      tugas: SAMPLE_TUGAS,
      transaksi: SAMPLE_TX,
      pengaturan: { targetDarurat: 6000000, budgetBulanan: 1000000 },
    });
    assert.ok(ringkas);
    assert.equal(ringkas.uiCards[0].type, "saldo");
    assert.equal(ringkas.uiCards[0].totalAset, 4900000);

    const terbesar = jawabInstanNadia({
      pertanyaan: "Pengeluaran terbesar saya di kategori apa?",
      tugas: SAMPLE_TUGAS,
      transaksi: SAMPLE_TX,
    });
    assert.ok(terbesar);
    assert.match(terbesar.jawaban, /Makan/);
    assert.match(terbesar.jawaban, /75\.000/);
    assert.match(terbesar.jawaban, /75%/);

    const tugas = jawabInstanNadia({
      pertanyaan: "Tugas apa saja yang belum selesai?",
      tugas: SAMPLE_TUGAS,
      transaksi: SAMPLE_TX,
    });
    assert.ok(tugas);
    assert.match(tugas.jawaban, /Review PR backend/);

    const darurat = jawabInstanNadia({
      pertanyaan: "Cek simulasi progres Dana Darurat aku dong Nad!",
      tugas: SAMPLE_TUGAS,
      transaksi: SAMPLE_TX,
      pengaturan: { targetDarurat: 6000000 },
    });
    assert.ok(darurat);
    assert.equal(darurat.uiCards[0].type, "darurat");
    assert.equal(darurat.uiCards[0].persen, 25);
  });

  it("menghasilkan variasi Roast Keuangan berbasis data asli dan membiarkan kalimat aksi tetap ke backend AI", () => {
    const r0 = jawabInstanNadia({
      pertanyaan:
        "Roast pengeluaran keuangan saya bulan ini dengan gaya bercanda, lucu, akrab, tapi tetap perhatian dan kasih 1 saran hemat yang manis.",
      tugas: SAMPLE_TUGAS,
      transaksi: SAMPLE_TX,
      putaran: 0,
    });
    const r1 = jawabInstanNadia({
      pertanyaan: "roast keuanganku dong",
      tugas: SAMPLE_TUGAS,
      transaksi: SAMPLE_TX,
      putaran: 1,
    });
    assert.ok(r0 && r1);
    assert.notEqual(r0.jawaban, r1.jawaban, "Setiap klik Roast harus memberi variasi kalimat segar");
    assert.match(r0.jawaban, /kopi susu/i);

    const aksiCatat = jawabInstanNadia({
      pertanyaan: "tadi beli kopi 25 ribu",
      tugas: SAMPLE_TUGAS,
      transaksi: SAMPLE_TX,
    });
    assert.equal(aksiCatat, null, "Kalimat transaksi baru wajib diteruskan ke backend AI");
  });
});
