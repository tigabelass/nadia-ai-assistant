import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  analisisKebiasaan,
  tentukanSesiCheckin,
  bangunPromptCheckinDinamis,
  parseHasilCheckinAI,
  buatFallbackCheckin,
  terimaRencanaHarian,
  buatTombolRencanaPagi,
} from "../src/modules/proactive-planner.js";

function wib(iso) {
  return new Date(iso);
}

describe("proactive-planner: analisisKebiasaan & sesi", () => {
  it("menentukan sesi pagi/siang/malam dengan benar", () => {
    assert.equal(tentukanSesiCheckin(7), "pagi");
    assert.equal(tentukanSesiCheckin(12), "siang");
    assert.equal(tentukanSesiCheckin(19), "malam");
  });

  it("menghitung pola kebiasaan dari Redmi Watch, keuangan, tugas telat, dan digest kemarin", () => {
    const now = wib("2026-12-03T07:00:00Z");
    const data = {
      kesehatan: {
        tanggal: "2026-12-03",
        jam_tidur: 5.2,
        langkah: 1200,
        riwayat: [
          { tanggal: "2026-12-02", jam_tidur: 5.8, langkah: 4500 },
          { tanggal: "2026-12-01", jam_tidur: 6.5, langkah: 6200 },
        ],
      },
      transaksi: [
        { id: now.getTime() - 7 * 3600 * 1000 - 86400000, tipe: "keluar", jumlah: 150000, kategori: "Makan" },
        { id: now.getTime() - 7 * 3600 * 1000 - 6.8 * 86400000, tipe: "keluar", jumlah: 50000, kategori: "Transport" },
      ],
      tugas: [
        { id: 1, teks: "Bayar tagihan", selesai: false, deadline: "2026-12-01" },
        { id: 2, teks: "Rapihin kode", selesai: true },
      ],
      ringkasan_obrolan: [
        { tanggal: "2026-12-02", ringkasan: "Mau mulai rutin lari pagi", komitmen: ["Lari 20 menit besok pagi"] },
      ],
    };

    const pola = analisisKebiasaan(data, now);
    assert.equal(pola.tidur_hari_ini, 5.2);
    assert.equal(pola.pengeluaran_7hari, 200000);
    assert.equal(pola.kategori_boros, "Makan");
    assert.equal(pola.tugas_telat, 1);
    assert.deepEqual(pola.komitmen_terakhir, ["Lari 20 menit besok pagi"]);
    assert.ok(pola.saran_kebiasaan.some((s) => /tidur/i.test(s)));
    assert.ok(pola.saran_kebiasaan.some((s) => /telat/i.test(s)));
  });
});

describe("proactive-planner: prompt, parser, fallback & terima rencana harian", () => {
  it("mem-parse output JSON AI untuk check-in pagi lengkap dengan usulan to-do", () => {
    const fallback = { mood: "semangat", pesan: "Fallback", usulan_todo: [], saran_kebiasaan: "" };
    const raw = '```json\n{"mood":"senang","pesan":"Pagi Aldo! Tidurmu lumayan nih.","usulan_todo":[{"teks":"Selesaikan modul memori","prioritas":"tinggi"},{"teks":"Jalan santai 20 menit","prioritas":"sedang"}],"saran_kebiasaan":"Minum air putih dulu ya!"}\n```';
    const parsed = parseHasilCheckinAI(raw, "pagi", fallback);
    assert.equal(parsed.mood, "senang");
    assert.match(parsed.pesan, /Pagi Aldo/);
    assert.equal(parsed.usulan_todo.length, 2);
    assert.equal(parsed.usulan_todo[0].prioritas, "tinggi");
    assert.equal(parsed.saran_kebiasaan, "Minum air putih dulu ya!");
  });

  it("kembali ke fallback deterministik yang relevan jika respon AI rusak", () => {
    const now = wib("2026-12-03T07:00:00Z");
    const data = {
      tujuan: [{ id: 1, tipe: "pendek", judul: "Beresin Nadia Chief of Staff", status: "aktif", progres: 30 }],
      tugas: [{ id: 10, teks: "Review kode worker", selesai: false, deadline: "2026-12-03" }],
      jadwal: [{ id: 20, judul: "Standup", jam: "09:00", ulang: "harian", aktif: true }],
      kesehatan: { tanggal: "2026-12-03", jam_tidur: 7.5, langkah: 500, riwayat: [] },
      ringkasan_obrolan: [],
      transaksi: [],
    };
    const fb = buatFallbackCheckin(data, "pagi", now, "Aldo");
    const hasil = parseHasilCheckinAI("bukan json valid sama sekali", "pagi", fb);
    assert.equal(hasil.pesan, fb.pesan);
    assert.ok(hasil.usulan_todo.length >= 1);
    assert.match(hasil.pesan, /Aldo/);

    const msgs = bangunPromptCheckinDinamis(data, "pagi", now, "Aldo");
    assert.equal(msgs.length, 2);
    assert.equal(msgs[0].role, "system");
  });

  it("menerima usulan to-do pagi ke data.tugas tanpa duplikat dan membangun tombol konfirmasi", () => {
    const data = {
      tugas: [{ id: 1, teks: "Review kode worker", selesai: false }],
      rencana_harian: {
        tanggal: "2026-12-03",
        diterima: false,
        usulan: [
          { teks: "review kode worker", prioritas: "tinggi" },
          { teks: "Jalan santai 20 menit", prioritas: "sedang" },
        ],
      },
    };
    const kb = buatTombolRencanaPagi(data.tugas, true);
    assert.equal(kb.inline_keyboard[0][0].callback_data, "rencana:terima");
    assert.equal(kb.inline_keyboard[0][1].callback_data, "rencana:tolak");

    const res = terimaRencanaHarian(data, "2026-12-03");
    assert.equal(res.ok, true);
    assert.equal(res.ditambahkan.length, 1);
    assert.equal(res.dilewati, 1);
    assert.equal(data.rencana_harian.diterima, true);
    assert.equal(data.tugas.length, 2);
    assert.equal(data.tugas[1].deadline, "2026-12-03");

    // Rencana yang sudah ditolak atau beda tanggal tidak boleh diterapkan
    const dataTolak = {
      tugas: [],
      rencana_harian: {
        tanggal: "2026-12-03",
        status: "ditolak",
        diterima: false,
        usulan: [{ teks: "Tes", prioritas: "sedang" }],
      },
    };
    const resTolak = terimaRencanaHarian(dataTolak, "2026-12-03");
    assert.equal(resTolak.ok, false);
    assert.match(resTolak.pesan, /dilewati/i);

    const dataBasi = {
      tugas: [],
      rencana_harian: {
        tanggal: "2026-12-01",
        status: "menunggu",
        diterima: false,
        usulan: [{ teks: "Tes basi", prioritas: "sedang" }],
      },
    };
    const resBasi = terimaRencanaHarian(dataBasi, "2026-12-03");
    assert.equal(resBasi.ok, false);
    assert.match(resBasi.pesan, /lewat harinya/i);
  });
});
