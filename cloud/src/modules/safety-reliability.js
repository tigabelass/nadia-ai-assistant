// Modul Tahap 1: Keamanan & Keandalan
// - Server-side PIN rate-limit & lockout (D1 app_state key 'auth_rate_limit')
// - Telegram update_id idempotency (D1 app_state key 'tg_updates')
// - Riwayat aksi & /undo + tombol inline ↩️ Batalin
// - Gerbang konfirmasi inline (foto struk & transaksi nominal besar)
// - Error logging terstruktur (tanpa membocorkan rahasia)
// - Kontrol privasi (matikan fitur / hapus data aman 2 langkah)

const MAX_GAGAL_PIN = 5;
const JENDELA_RATE_MS = 15 * 60 * 1000; // 15 menit
const DURASI_LOCKOUT_MS = 15 * 60 * 1000; // 15 menit
const MAX_UPDATE_IDS = 80;
const MAX_RIWAYAT_AKSI = 12;
const MAX_PENDING_KONFIRM = 8;
const TTL_PENDING_MS = 30 * 60 * 1000; // 30 menit
const MAX_ERROR_LOGS = 20;
export const BATAS_KONFIRMASI_DEFAULT = 500_000;

async function bacaStateKunci(env, kunci, def = null) {
  if (!env?.DB) return def;
  try {
    const row = await env.DB.prepare("SELECT value FROM app_state WHERE key = ?")
      .bind(kunci)
      .first();
    if (!row || !row.value) return def;
    return JSON.parse(row.value);
  } catch {
    return def;
  }
}

async function simpanStateKunci(env, kunci, obj) {
  if (!env?.DB) return false;
  try {
    await env.DB.prepare(
      "INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
      .bind(kunci, JSON.stringify(obj))
      .run();
    return true;
  } catch {
    return false;
  }
}

// --- 1. Server-side PIN Rate Limit & Lockout ---

export function ambilIpKlien(request) {
  const cfIp = request?.headers?.get?.("CF-Connecting-IP") || "";
  if (cfIp.trim()) return cfIp.trim().slice(0, 64);
  const xff = request?.headers?.get?.("X-Forwarded-For") || "";
  if (xff.trim()) return xff.split(",")[0].trim().slice(0, 64);
  return "client-default";
}

function bersihkanPetaRateLimit(peta, nowMs) {
  const hasil = Object.create(null);
  const entries = Object.entries(peta && typeof peta === "object" ? peta : {});
  for (const [ip, rec] of entries.slice(-60)) {
    if (!rec || typeof rec !== "object") continue;
    const lockedUntil = Number(rec.lockedUntil) || 0;
    const firstAt = Number(rec.firstAt) || 0;
    if (lockedUntil > nowMs || nowMs - firstAt < JENDELA_RATE_MS) {
      hasil[ip] = {
        fails: Math.max(0, Number(rec.fails) || 0),
        firstAt,
        lockedUntil,
      };
    }
  }
  return hasil;
}

export async function cekRateLimitPin(env, ip, nowMs = Date.now()) {
  const raw = await bacaStateKunci(env, "auth_rate_limit", {});
  const peta = bersihkanPetaRateLimit(raw, nowMs);
  const rec = peta[ip];
  if (rec && rec.lockedUntil > nowMs) {
    const retryAfterSeconds = Math.max(1, Math.ceil((rec.lockedUntil - nowMs) / 1000));
    return {
      terkunci: true,
      retryAfterSeconds,
      sisaPercobaan: 0,
      pesan: `Terlalu banyak percobaan PIN salah. Coba lagi dalam ${Math.ceil(retryAfterSeconds / 60)} menit.`,
    };
  }
  const fails = rec && nowMs - rec.firstAt < JENDELA_RATE_MS ? rec.fails : 0;
  return {
    terkunci: false,
    retryAfterSeconds: 0,
    sisaPercobaan: Math.max(0, MAX_GAGAL_PIN - fails),
    pesan: "",
  };
}

export async function catatGagalPin(env, ip, nowMs = Date.now()) {
  const raw = await bacaStateKunci(env, "auth_rate_limit", {});
  const peta = bersihkanPetaRateLimit(raw, nowMs);
  const prev = peta[ip];
  const dalamJendela = prev && nowMs - prev.firstAt < JENDELA_RATE_MS;
  const fails = (dalamJendela ? prev.fails : 0) + 1;
  const firstAt = dalamJendela ? prev.firstAt : nowMs;
  const lockedUntil = fails >= MAX_GAGAL_PIN ? nowMs + DURASI_LOCKOUT_MS : 0;
  peta[ip] = { fails, firstAt, lockedUntil };
  await simpanStateKunci(env, "auth_rate_limit", peta);
  return {
    terkunci: lockedUntil > nowMs,
    fails,
    sisaPercobaan: Math.max(0, MAX_GAGAL_PIN - fails),
    retryAfterSeconds: lockedUntil > nowMs ? Math.ceil((lockedUntil - nowMs) / 1000) : 0,
  };
}

export async function resetGagalPin(env, ip, nowMs = Date.now()) {
  const raw = await bacaStateKunci(env, "auth_rate_limit", {});
  if (!raw || typeof raw !== "object" || !(ip in raw)) return;
  const peta = bersihkanPetaRateLimit(raw, nowMs);
  delete peta[ip];
  await simpanStateKunci(env, "auth_rate_limit", peta);
}

// --- 2. Telegram Webhook Idempotency (update_id) ---

export async function cekDanTandaiUpdateTelegram(env, updateId) {
  if (updateId === undefined || updateId === null) return { duplikat: false };
  const idStr = String(updateId);
  const daftar = await bacaStateKunci(env, "tg_updates", []);
  const arr = Array.isArray(daftar) ? daftar.map(String) : [];
  if (arr.includes(idStr)) {
    return { duplikat: true };
  }
  const baru = [...arr, idStr].slice(-MAX_UPDATE_IDS);
  await simpanStateKunci(env, "tg_updates", baru);
  return { duplikat: false };
}

// --- 3. Normalisasi State Keamanan & Privasi ---

export function normalisasiStateKeamanan(parsed = {}) {
  const p = parsed && typeof parsed === "object" ? parsed : {};
  const priv = p.privasi && typeof p.privasi === "object" ? p.privasi : {};
  return {
    riwayat_aksi: Array.isArray(p.riwayat_aksi) ? p.riwayat_aksi.slice(-MAX_RIWAYAT_AKSI) : [],
    pending_konfirmasi: Array.isArray(p.pending_konfirmasi)
      ? p.pending_konfirmasi.slice(-MAX_PENDING_KONFIRM)
      : [],
    privasi: {
      kesehatan_aktif: priv.kesehatan_aktif !== false,
      proaktif_aktif: priv.proaktif_aktif !== false,
    },
  };
}

// --- 4. Action History & /undo ---

export function catatRiwayatAksi(data, entri) {
  if (!data || !entri || !entri.jenis || entri.item_id === undefined) return null;
  const item = {
    id: `u_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    jenis: String(entri.jenis), // 'transaksi' | 'tugas' | 'tujuan' | 'jadwal'
    item_id: entri.item_id,
    ringkas: String(entri.ringkas || "").slice(0, 120),
    dibuat: Date.now(),
  };
  data.riwayat_aksi = [...(Array.isArray(data.riwayat_aksi) ? data.riwayat_aksi : []), item].slice(
    -MAX_RIWAYAT_AKSI
  );
  return item;
}

export function eksekusiUndoAksi(data, undoId = null) {
  const riwayat = Array.isArray(data?.riwayat_aksi) ? data.riwayat_aksi : [];
  if (riwayat.length === 0) {
    return { ok: false, pesan: "Belum ada aksi terbaru yang bisa di-undo ya do." };
  }

  let idx = riwayat.length - 1;
  if (undoId) {
    idx = riwayat.findIndex((r) => String(r.id) === String(undoId));
    if (idx === -1) {
      return { ok: false, pesan: "Aksi itu udah pernah dibatalin sebelumnya ya do!" };
    }
  }

  const target = riwayat[idx];
  data.riwayat_aksi = riwayat.filter((_, i) => i !== idx);

  const mapKoleksi = {
    transaksi: "transaksi",
    tugas: "tugas",
    tujuan: "tujuan",
    jadwal: "jadwal",
  };
  const key = mapKoleksi[target.jenis];
  if (!key || !Array.isArray(data[key])) {
    return { ok: false, pesan: "Jenis aksi nggak bisa dibatalin otomatis." };
  }

  const sebelum = data[key].length;
  data[key] = data[key].filter((x) => String(x?.id) !== String(target.item_id));
  if (data[key].length === sebelum) {
    return { ok: false, pesan: `Item "${target.ringkas}" udah nggak ada di daftar (mungkin udah dihapus duluan).` };
  }

  return {
    ok: true,
    jenis: target.jenis,
    ringkas: target.ringkas,
    pesan: `↩️ Sip, udah aku batalin ya do!\nDihapus: ${target.ringkas}`,
  };
}

export function buatTombolUndo(aksiItem) {
  if (!aksiItem?.id) return null;
  return {
    inline_keyboard: [[{ text: "↩️ Batalin Aksi Ini", callback_data: `undo:${aksiItem.id}` }]],
  };
}

// --- 5. Gerbang Konfirmasi Inline (Struk & Nominal Besar) ---

export function butuhKonfirmasiTransaksi(jumlah, data = {}, sumber = "chat") {
  if (sumber === "struk") return true;
  const batas = Math.max(
    50_000,
    Number(data?.pengaturan?.batasKonfirmasi) || BATAS_KONFIRMASI_DEFAULT
  );
  return Math.round(Number(jumlah) || 0) >= batas;
}

export function simpanPendingKonfirmasi(data, payload, nowMs = Date.now()) {
  const id = `k_${nowMs}_${Math.floor(Math.random() * 1000)}`;
  const aktif = (Array.isArray(data.pending_konfirmasi) ? data.pending_konfirmasi : []).filter(
    (x) => x && nowMs - (Number(x.dibuat) || 0) < TTL_PENDING_MS
  );
  const entri = { id, dibuat: nowMs, ...payload };
  data.pending_konfirmasi = [...aktif, entri].slice(-MAX_PENDING_KONFIRM);
  return entri;
}

export function ambilDanHapusPendingKonfirmasi(data, pendingId, nowMs = Date.now()) {
  const daftar = Array.isArray(data?.pending_konfirmasi) ? data.pending_konfirmasi : [];
  const idx = daftar.findIndex((x) => String(x?.id) === String(pendingId));
  if (idx === -1) return null;
  const target = daftar[idx];
  data.pending_konfirmasi = daftar.filter((_, i) => i !== idx);
  if (nowMs - (Number(target.dibuat) || 0) > TTL_PENDING_MS) {
    return { kadaluarsa: true };
  }
  return target;
}

export function buatTombolKonfirmasi(pendingId, labelSimpan = "✅ Ya, Simpan") {
  return {
    inline_keyboard: [
      [
        { text: labelSimpan, callback_data: `konfirm:ya:${pendingId}` },
        { text: "❌ Batal", callback_data: `konfirm:batal:${pendingId}` },
      ],
    ],
  };
}

// --- 6. Error Logging Terstruktur (Aman dari Kebocoran Secret) ---

function sanitasiPesanError(err) {
  const raw = String(err?.message || err || "Unknown error");
  return raw
    .replace(/AQ\.[A-Za-z0-9._-]+/g, "[REDACTED_KEY]")
    .replace(/AIza[A-Za-z0-9_-]+/g, "[REDACTED_KEY]")
    .replace(/\d{8,11}:AA[A-Za-z0-9_-]+/g, "[REDACTED_TOKEN]")
    .slice(0, 220);
}

export async function catatLogError(env, sumber, err, nowISO = new Date().toISOString()) {
  const daftar = await bacaStateKunci(env, "error_logs", []);
  const arr = Array.isArray(daftar) ? daftar : [];
  const entri = {
    waktu: String(nowISO).slice(0, 19),
    sumber: String(sumber || "worker").slice(0, 40),
    pesan: sanitasiPesanError(err),
  };
  await simpanStateKunci(env, "error_logs", [...arr, entri].slice(-MAX_ERROR_LOGS));
  return entri;
}

export async function bacaLogError(env, batas = 5) {
  const daftar = await bacaStateKunci(env, "error_logs", []);
  return Array.isArray(daftar) ? daftar.slice(-batas).reverse() : [];
}

// --- 7. Privasi & Penghapusan Data Aman ---

export function kelolaFiturPrivasi(data, arg = "") {
  const priv = normalisasiStateKeamanan(data).privasi;
  data.privasi = priv;
  const s = String(arg || "").trim().toLowerCase();

  if (!s || s === "status") {
    return {
      ok: true,
      butuhKonfirmasiHapus: false,
      pesan:
        `🔒 Kontrol Privasi & Fitur Nadia:\n` +
        `- Sync Kesehatan (Redmi Watch): ${priv.kesehatan_aktif ? "AKTIF ✅" : "MATI ⏸️"}\n` +
        `- Sapaan Proaktif (07/12/19 WIB): ${priv.proaktif_aktif ? "AKTIF ✅" : "MATI ⏸️"}\n\n` +
        `Perintah cepat:\n` +
        `- /privasi kesehatan mati | nyala\n` +
        `- /privasi proaktif mati | nyala\n` +
        `- /privasi hapus kesehatan\n` +
        `- /privasi hapus chat\n` +
        `- /privasi hapus semua (pakai tombol konfirmasi)`,
    };
  }

  if (s.startsWith("kesehatan ")) {
    const nyala = /(nyala|on|aktif|true)/i.test(s);
    priv.kesehatan_aktif = nyala;
    return {
      ok: true,
      butuhKonfirmasiHapus: false,
      pesan: nyala
        ? "✅ Sync data kesehatan (Redmi Watch) udah aku nyalain lagi ya do!"
        : "⏸️ Sync data kesehatan udah dimatiin. Data dari jam tangan nggak akan disimpan dulu.",
    };
  }

  if (s.startsWith("proaktif ")) {
    const nyala = /(nyala|on|aktif|true)/i.test(s);
    priv.proaktif_aktif = nyala;
    return {
      ok: true,
      butuhKonfirmasiHapus: false,
      pesan: nyala
        ? "✅ Check-in proaktif pagi/siang/malam udah nyala lagi ya do!"
        : "⏸️ Check-in proaktif dimatiin dulu. Nadia cuma bakal bales kalau kamu chat duluan.",
    };
  }

  if (s === "hapus kesehatan") {
    data.kesehatan = {
      tanggal: "",
      langkah: 0,
      jam_tidur: 0,
      detak_jantung: 0,
      kalori: 0,
      notif_tidur_tgl: "",
      bonus_tgl: "",
      riwayat: [],
    };
    return {
      ok: true,
      butuhKonfirmasiHapus: false,
      pesan: "🧹 Semua data kesehatan Redmi Watch udah aku hapus bersih ya do.",
    };
  }

  if (s === "hapus chat") {
    data.riwayat_chat = [];
    data.ringkasan_obrolan = [];
    data.chat_sejak_digest = 0;
    return {
      ok: true,
      butuhKonfirmasiHapus: false,
      pesan: "🧹 Riwayat obrolan & ringkasan 14 hari udah dibersihin ya do.",
    };
  }

  if (s === "hapus semua") {
    return {
      ok: true,
      butuhKonfirmasiHapus: true,
      pesan:
        "⚠️ Yakin mau hapus SEMUA data Nadia (tugas, transaksi, jurnal, memori, tujuan, jadwal, kesehatan)?\n" +
        "Aksi ini nggak bisa dibatalin (saran: download Backup JSON di web dulu!).",
    };
  }

  return {
    ok: false,
    butuhKonfirmasiHapus: false,
    pesan: "Format nggak dikenal. Ketik /privasi buat lihat opsi lengkapnya ya do.",
  };
}
