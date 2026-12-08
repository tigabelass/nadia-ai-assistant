import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cekRateLimitPin,
  catatGagalPin,
  resetGagalPin,
  cekDanTandaiUpdateTelegram,
  catatRiwayatAksi,
  eksekusiUndoAksi,
  butuhKonfirmasiTransaksi,
  simpanPendingKonfirmasi,
  ambilDanHapusPendingKonfirmasi,
  catatLogError,
  bacaLogError,
  kelolaFiturPrivasi,
} from "../src/modules/safety-reliability.js";

function buatMultiKeyDB() {
  const map = new Map();
  return {
    map,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() {
              const val = map.get(args[0]);
              return val !== undefined ? { value: val } : null;
            },
            async run() {
              if (sql.includes("INSERT")) {
                map.set(args[0], args[1]);
              }
              return { success: true };
            },
          };
        },
      };
    },
  };
}

describe("safety-reliability: PIN rate limit & lockout", () => {
  it("mengunci IP selama 15 menit setelah 5x PIN salah dan reset setelah login sukses", async () => {
    const env = { DB: buatMultiKeyDB() };
    const t0 = 1_700_000_000_000;

    for (let i = 1; i <= 4; i++) {
      const r = await catatGagalPin(env, "1.2.3.4", t0 + i * 1000);
      assert.equal(r.terkunci, false);
      assert.equal(r.sisaPercobaan, 5 - i);
    }

    const kelima = await catatGagalPin(env, "1.2.3.4", t0 + 5000);
    assert.equal(kelima.terkunci, true);
    assert.ok(kelima.retryAfterSeconds > 800);

    const cek = await cekRateLimitPin(env, "1.2.3.4", t0 + 10_000);
    assert.equal(cek.terkunci, true);

    // IP lain tidak ikut terkunci
    const ipLain = await cekRateLimitPin(env, "9.9.9.9", t0 + 10_000);
    assert.equal(ipLain.terkunci, false);

    // Setelah reset, langsung bebas
    await resetGagalPin(env, "1.2.3.4", t0 + 11_000);
    const bebas = await cekRateLimitPin(env, "1.2.3.4", t0 + 12_000);
    assert.equal(bebas.terkunci, false);
  });
});

describe("safety-reliability: Telegram update_id idempotency", () => {
  it("menandai update_id pertama sebagai baru dan mendeteksi retry sebagai duplikat", async () => {
    const env = { DB: buatMultiKeyDB() };
    const r1 = await cekDanTandaiUpdateTelegram(env, 123456);
    assert.equal(r1.duplikat, false);

    const r2 = await cekDanTandaiUpdateTelegram(env, 123456);
    assert.equal(r2.duplikat, true);

    const r3 = await cekDanTandaiUpdateTelegram(env, 123457);
    assert.equal(r3.duplikat, false);
  });
});

describe("safety-reliability: /undo & konfirmasi inline", () => {
  it("membatalkan aksi terakhir dan aman jika tombol undo diklik 2x (idempoten)", () => {
    const data = {
      transaksi: [{ id: 101, jumlah: 20000, catatan: "sewa lapangan" }],
      riwayat_aksi: [],
    };
    const item = catatRiwayatAksi(data, {
      jenis: "transaksi",
      item_id: 101,
      ringkas: "Pengeluaran Rp 20.000 - sewa lapangan",
    });

    const u1 = eksekusiUndoAksi(data, item.id);
    assert.equal(u1.ok, true);
    assert.equal(data.transaksi.length, 0);

    const u2 = eksekusiUndoAksi(data, item.id);
    assert.equal(u2.ok, false);
  });

  it("memicu gerbang konfirmasi untuk struk dan transaksi >= batasKonfirmasi", () => {
    assert.equal(butuhKonfirmasiTransaksi(20_000, {}, "chat"), false);
    assert.equal(butuhKonfirmasiTransaksi(500_000, {}, "chat"), true);
    assert.equal(butuhKonfirmasiTransaksi(25_000, {}, "struk"), true);

    const data = { pending_konfirmasi: [] };
    const p = simpanPendingKonfirmasi(data, { jenis: "transaksi", jumlah: 750000 }, 1000);
    const ambil = ambilDanHapusPendingKonfirmasi(data, p.id, 2000);
    assert.equal(ambil.jumlah, 750000);
    assert.equal(ambilDanHapusPendingKonfirmasi(data, p.id, 3000), null);
  });
});

describe("safety-reliability: error log sanitization & privacy toggles", () => {
  it("menyensor API key/token dari error log dan mendukung matikan fitur kesehatan", async () => {
    const env = { DB: buatMultiKeyDB() };
    await catatLogError(env, "gemini", new Error("Gagal key AQ.Ab8SecretKey123 token 123456789:AAFakeBotTokenXYZ"));
    const logs = await bacaLogError(env, 5);
    assert.equal(logs.length, 1);
    assert.ok(!logs[0].pesan.includes("AQ.Ab8SecretKey123"));
    assert.ok(!logs[0].pesan.includes("AAFakeBotTokenXYZ"));

    const data = { privasi: { kesehatan_aktif: true, proaktif_aktif: true }, kesehatan: { langkah: 5000 } };
    const off = kelolaFiturPrivasi(data, "kesehatan mati");
    assert.equal(off.ok, true);
    assert.equal(data.privasi.kesehatan_aktif, false);

    const wipe = kelolaFiturPrivasi(data, "hapus semua");
    assert.equal(wipe.butuhKonfirmasiHapus, true);
  });
});
