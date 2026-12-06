import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  kelolaJadwal,
  cariPengingatJatuhTempo,
  tandaiPengingatTerkirim,
  snoozePengingat,
  selesaikanPengingat,
  ambilJadwalHariIni,
  formatDaftarJadwal,
  buatTombolPengingat,
} from "../src/modules/reminders.js";

function wib(isoWib) {
  // isoWib contoh: "2026-12-03T15:30:00Z" (Date dengan komponen UTC == WIB)
  return new Date(isoWib);
}

describe("reminders: kelolaJadwal", () => {
  it("menambah pengingat sekali jalan dengan normalisasi jam dan tanggal default hari ini/besok", () => {
    const data = { jadwal: [] };
    // Jam sekarang 14:00 WIB -> pasang jam 15.30 -> harus hari ini (2026-12-03)
    const r1 = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Bayar kos", jam: "15.30", ulang: "sekali" },
      wib("2026-12-03T14:00:00Z")
    );
    assert.equal(r1.ok, true);
    assert.equal(r1.jadwal.jam, "15:30");
    assert.equal(r1.jadwal.tanggal, "2026-12-03");
    assert.equal(r1.jadwal.aktif, true);

    // Jam sekarang 14:00 WIB -> pasang jam 09:00 tanpa tanggal -> otomatis besok (2026-12-04)
    const r2 = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Cek email pagi", jam: "9:00", ulang: "sekali" },
      wib("2026-12-03T14:00:00Z")
    );
    assert.equal(r2.ok, true);
    assert.equal(r2.jadwal.jam, "09:00");
    assert.equal(r2.jadwal.tanggal, "2026-12-04");
  });

  it("menolak format jam tidak valid", () => {
    const data = { jadwal: [] };
    const r = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Ngaco", jam: "25:99", ulang: "harian" },
      wib("2026-12-03T14:00:00Z")
    );
    assert.equal(r.ok, false);
    assert.equal(data.jadwal.length, 0);
  });

  it("menambah pengingat mingguan dengan daftar hari valid dan mendukung hapus", () => {
    const data = { jadwal: [] };
    const r = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Evaluasi mingguan", jam: "20:00", ulang: "mingguan", hari: [1, 4] },
      wib("2026-12-03T14:00:00Z")
    );
    assert.equal(r.ok, true);
    assert.deepEqual(r.jadwal.hari, [1, 4]);

    const del = kelolaJadwal(data, { aksi: "hapus", kata_kunci: "evaluasi" }, wib("2026-12-03T14:00:00Z"));
    assert.equal(del.ok, true);
    assert.equal(data.jadwal.length, 0);
  });
});

describe("reminders: evaluasi jatuh tempo window 5 menit & anti-double-send", () => {
  it("memicu pengingat sekali jalan tepat di window 5 menit, tidak ganda, dan menonaktifkan setelah terkirim", () => {
    const data = { jadwal: [] };
    kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Meeting proyek", jam: "15:30", tanggal: "2026-12-03", ulang: "sekali" },
      wib("2026-12-03T10:00:00Z")
    );

    // 15:29 -> belum jatuh tempo
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T15:29:00Z")).length, 0);

    // 15:32 -> masuk window [15:30, 15:35)
    const due = cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T15:32:00Z"));
    assert.equal(due.length, 1);
    assert.equal(due[0].judul, "Meeting proyek");

    // Setelah ditandai terkirim -> tidak boleh muncul lagi di 15:34 dan status sekali jalan nonaktif
    tandaiPengingatTerkirim(due[0], wib("2026-12-03T15:32:00Z"));
    assert.equal(due[0].aktif, false);
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T15:34:00Z")).length, 0);
  });

  it("memicu pengingat harian setiap hari tanpa menonaktifkan dan mencegah kirim ulang di hari yang sama", () => {
    const data = { jadwal: [] };
    kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Minum vitamin", jam: "08:00", ulang: "harian" },
      wib("2026-12-03T07:00:00Z")
    );

    const due1 = cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T08:00:00Z"));
    assert.equal(due1.length, 1);
    tandaiPengingatTerkirim(due1[0], wib("2026-12-03T08:00:00Z"));
    assert.equal(due1[0].aktif, true);
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T08:03:00Z")).length, 0);

    // Besok jam 08:00 harus bunyi lagi
    const due2 = cariPengingatJatuhTempo(data.jadwal, wib("2026-12-04T08:00:00Z"));
    assert.equal(due2.length, 1);
  });

  it("memicu pengingat mingguan hanya pada hari yang dipilih", () => {
    // 2026-12-03 adalah Kamis (getUTCDay() === 4)
    const data = { jadwal: [] };
    kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Review mingguan", jam: "20:00", ulang: "mingguan", hari: [4] },
      wib("2026-12-03T10:00:00Z")
    );
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T20:01:00Z")).length, 1);
    // Jumat (5) -> tidak jatuh tempo
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-04T20:01:00Z")).length, 0);
  });
});

describe("reminders: snooze +15 menit (termasuk lintas tengah malam) & selesaikan", () => {
  it("menggeser snooze 15 menit melewati tengah malam dan memicu kembali di waktu baru", () => {
    const data = { jadwal: [] };
    const { jadwal } = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Backup data", jam: "23:50", tanggal: "2026-12-03", ulang: "sekali" },
      wib("2026-12-03T20:00:00Z")
    );
    tandaiPengingatTerkirim(jadwal, wib("2026-12-03T23:50:00Z"));

    const snz = snoozePengingat(data, jadwal.id, wib("2026-12-03T23:50:00Z"), 15);
    assert.equal(snz.ok, true);
    assert.equal(snz.targetTanggal, "2026-12-04");
    assert.equal(snz.targetJam, "00:05");

    // 00:04 -> belum
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-04T00:04:00Z")).length, 0);
    // 00:05 -> bunyi!
    const due = cariPengingatJatuhTempo(data.jadwal, wib("2026-12-04T00:05:00Z"));
    assert.equal(due.length, 1);
    tandaiPengingatTerkirim(due[0], wib("2026-12-04T00:05:00Z"));
    assert.equal(due[0].snooze_sampai, "");
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-04T00:06:00Z")).length, 0);
  });

  it("menyelesaikan pengingat membersihkan snooze dan menyediakan tombol Telegram yang benar", () => {
    const data = { jadwal: [] };
    const { jadwal } = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Kirim invoice", jam: "11:00", ulang: "sekali" },
      wib("2026-12-03T09:00:00Z")
    );
    snoozePengingat(data, jadwal.id, wib("2026-12-03T11:00:00Z"), 15);
    const done = selesaikanPengingat(data, jadwal.id);
    assert.equal(done.ok, true);
    assert.equal(jadwal.snooze_sampai, "");
    assert.equal(jadwal.aktif, false);

    const kb = buatTombolPengingat(jadwal);
    assert.equal(kb.inline_keyboard[0][0].callback_data, `jadwal:selesai:${jadwal.id}`);
    assert.equal(kb.inline_keyboard[0][1].callback_data, `jadwal:snooze:${jadwal.id}`);
  });

  it("mengambil jadwal hari ini dan memformat daftar jadwal dengan rapi", () => {
    const data = { jadwal: [] };
    kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Standup", jam: "09:30", ulang: "harian" },
      wib("2026-12-03T07:00:00Z")
    );
    kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Bayar listrik", jam: "18:00", tanggal: "2026-12-03", ulang: "sekali" },
      wib("2026-12-03T07:00:00Z")
    );
    const hariIni = ambilJadwalHariIni(data.jadwal, wib("2026-12-03T07:00:00Z"));
    assert.equal(hariIni.length, 2);
    assert.equal(hariIni[0].jam, "09:30");
    const teks = formatDaftarJadwal(data.jadwal, wib("2026-12-03T07:00:00Z"));
    assert.match(teks, /Standup/);
    assert.match(teks, /Bayar listrik/);
  });

  it("memicu pengingat lintas tengah malam (23:58 WIB) saat cron 00:00 hari berikutnya tanpa dobel", () => {
    const data = { jadwal: [] };
    kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Cek server tengah malam", jam: "23:58 WIB", tanggal: "2026-12-03", ulang: "sekali" },
      wib("2026-12-03T20:00:00Z")
    );
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T23:55:00Z")).length, 0);

    const due = cariPengingatJatuhTempo(data.jadwal, wib("2026-12-04T00:00:00Z"));
    assert.equal(due.length, 1);
    assert.equal(due[0].judul, "Cek server tengah malam");
    tandaiPengingatTerkirim(due[0], wib("2026-12-04T00:00:00Z"));
    assert.equal(due[0].terakhir_kirim, "2026-12-03 23:58");
    assert.equal(due[0].aktif, false);
    assert.equal(cariPengingatJatuhTempo(data.jadwal, wib("2026-12-04T00:02:00Z")).length, 0);
  });

  it("mencegah double-claim XP saat selesaikanPengingat ditekan berulang dan membersihkan snooze basi", () => {
    const data = { jadwal: [] };
    const { jadwal } = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Minum obat", jam: "08:00", ulang: "harian" },
      wib("2026-12-03T07:00:00Z")
    );
    tandaiPengingatTerkirim(jadwal, wib("2026-12-03T08:00:00Z"));
    const first = selesaikanPengingat(data, jadwal.id, wib("2026-12-03T08:01:00Z"));
    const second = selesaikanPengingat(data, jadwal.id, wib("2026-12-03T08:02:00Z"));
    assert.equal(first.ok, true);
    assert.equal(second.ok, false);

    // Snooze kadaluarsa > 15 menit dibersihkan otomatis dan tidak tampil sebagai ghost reminder
    jadwal.aktif = false;
    jadwal.snooze_sampai = "2026-12-03 08:15";
    cariPengingatJatuhTempo(data.jadwal, wib("2026-12-03T09:00:00Z"));
    assert.equal(jadwal.snooze_sampai, "");
    assert.doesNotMatch(formatDaftarJadwal(data.jadwal, wib("2026-12-03T09:00:00Z")), /Minum obat/);
  });

  it("aman dari prototype lookup di hari mingguan dan menerima ISO 7 serta nama Inggris", () => {
    const data = { jadwal: [] };
    const res = kelolaJadwal(
      data,
      { aksi: "tambah", judul: "Sprint review", jam: "10:00", ulang: "mingguan", hari: ["constructor", "senin", 7] },
      wib("2026-12-03T07:00:00Z")
    );
    assert.equal(res.ok, true);
    assert.deepEqual(res.jadwal.hari, [0, 1]);
  });
});
