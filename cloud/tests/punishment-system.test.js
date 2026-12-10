import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  evaluasiHukumanHarian,
  tandaiAdaTugasSelesaiHariIni,
  selesaikanMisiHukuman,
  bayarDendaHukuman,
  kelolaPerintahHukuman,
} from "../src/modules/punishment-system.js";

describe("punishment-system: pemicu zero-day, pengecualian adil & penebusan + denda", () => {
  it("menjatuhkan hukuman (Misi Penebusan + Denda Mager) saat ada tugas belum selesai & 0 progres seharian", () => {
    const data = {
      tugas: [
        { id: 1, teks: "Tugas 1", selesai: false },
        { id: 2, teks: "Tugas 2", selesai: false },
        { id: 3, teks: "Tugas 3", selesai: false },
      ],
      transaksi: [],
    };

    const ev = evaluasiHukumanHarian(data, "2026-12-10");
    assert.equal(ev.kena, true);
    assert.equal(ev.hukuman.tugas_terbengkalai, 3);
    assert.equal(ev.hukuman.denda_nominal, 15_000);
    assert.match(ev.pesan, /HUKUMAN ZERO-DAY/);

    // Anti double-punish di hari yang sama
    const ev2 = evaluasiHukumanHarian(data, "2026-12-10");
    assert.equal(ev2.kena, false);

    // Selesaikan misi penebusan -> belum lunas sebelum denda dibayar
    const m = selesaikanMisiHukuman(data, ev.hukuman.id);
    assert.equal(m.ok, true);
    assert.equal(m.baruSelesai, true);
    assert.equal(m.lunas, false);

    // Bayar denda -> transfer Harian -> Dana Darurat & langsung LUNAS + arsip!
    const d = bayarDendaHukuman(data, ev.hukuman.id, "10/12/2026", "2026-12");
    assert.equal(d.ok, true);
    assert.equal(d.baruDibayar, true);
    assert.equal(d.lunas, true);
    assert.equal(data.transaksi.length, 1);
    assert.equal(data.transaksi[0].tipe, "transfer");
    assert.equal(data.transaksi[0].ke, "Dana Darurat");
    assert.equal(data.transaksi[0].jumlah, 15_000);
    assert.equal(data.hukuman.sedang_berjalan, null);
    assert.equal(data.hukuman.riwayat.length, 1);

    // Idempoten: klik bayar denda kedua kali tidak memotong saldo lagi
    const d2 = bayarDendaHukuman(data, ev.hukuman.id, "10/12/2026", "2026-12");
    assert.equal(d2.ok, false);
    assert.equal(data.transaksi.length, 1);
  });

  it("bebas hukuman jika sudah menyelesaikan minimal 1 tugas, sedang /hariberat, /freeze, atau tidur < 6 jam", () => {
    const baseTugas = [{ id: 1, teks: "Tugas 1", selesai: false }];

    // Sudah ada progres 1 tugas hari ini
    const dProgres = { tugas: baseTugas };
    tandaiAdaTugasSelesaiHariIni(dProgres, "2026-12-10");
    assert.equal(evaluasiHukumanHarian(dProgres, "2026-12-10").kena, false);

    // Mode Hari Berat
    assert.equal(
      evaluasiHukumanHarian({ tugas: baseTugas, mode_hari_berat_tgl: "2026-12-10" }, "2026-12-10").kena,
      false
    );

    // Streak Freeze
    assert.equal(
      evaluasiHukumanHarian({ tugas: baseTugas, streak: { freeze_tgl: "2026-12-10" } }, "2026-12-10").kena,
      false
    );

    // Kurang tidur (< 6 jam di Redmi Watch)
    assert.equal(
      evaluasiHukumanHarian({ tugas: baseTugas, kesehatan: { jam_tidur: 4.8 } }, "2026-12-10").kena,
      false
    );
  });

  it("mendukung custom daftar hukuman dan ubah nominal denda lewat kelolaPerintahHukuman", () => {
    const data = {};
    const add = kelolaPerintahHukuman(data, "tambah Lari keliling komplek 15 menit");
    assert.equal(add.ok, true);
    assert.ok(data.hukuman.daftar.includes("Lari keliling komplek 15 menit"));

    const denda = kelolaPerintahHukuman(data, "denda 25rb");
    assert.equal(denda.ok, true);
    assert.equal(data.hukuman.denda_nominal, 25_000);

    const off = kelolaPerintahHukuman(data, "mati");
    assert.equal(off.ok, true);
    assert.equal(data.hukuman.aktif, false);
  });
});
