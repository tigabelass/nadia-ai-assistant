import { describe, it } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";
import { formatJamWIB, formatTanggalWIB } from "../src/modules/reminders.js";

function buatFakeDB(initialData = null) {
  const store = new Map();
  if (initialData) store.set("data", JSON.stringify(initialData));
  let writeCount = 0;
  return {
    get raw() {
      const v = store.get("data");
      return v ? JSON.parse(v) : null;
    },
    get writes() {
      return writeCount;
    },
    prepare(sql) {
      const execFirst = async (key = "data") => {
        const val = store.get(key);
        return val !== undefined ? { value: val } : null;
      };
      const execRun = async (key, val) => {
        if (sql.includes("INSERT")) {
          store.set(key, val);
          writeCount += 1;
        }
        return { success: true };
      };
      return {
        async first() {
          return execFirst("data");
        },
        bind(...args) {
          return {
            async first() {
              return execFirst(args[0] || "data");
            },
            async run() {
              if (sql.includes("VALUES ('data', ?)")) {
                return execRun("data", args[0]);
              }
              return execRun(args[0], args[1]);
            },
          };
        },
      };
    },
  };
}

function buatLingkungan(initialData = null, aiResponder = null) {
  const db = buatFakeDB(initialData);
  const aiCalls = [];
  const telegramCalls = [];

  const env = {
    DB: db,
    TELEGRAM_BOT_TOKEN: "TEST_TOKEN",
    TELEGRAM_CHAT_ID: "999",
    TELEGRAM_WEBHOOK_SECRET: "SECRET_OK",
    ADMIN_PIN: "1234",
    AI: {
      async run(model, input) {
        aiCalls.push({ model, input });
        if (aiResponder) return { response: aiResponder(model, input) };
        return { response: '{"mood":"semangat","aksi":[],"ingat":[],"balasan":"Siap bro!"}' };
      },
    },
    ASSETS: {
      async fetch() {
        return new Response("ok");
      },
    },
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.startsWith("https://api.telegram.org/")) {
      const method = u.split("/").pop();
      const body = opts?.body ? JSON.parse(opts.body) : {};
      telegramCalls.push({ method, body });
      return new Response(JSON.stringify({ ok: true, result: {} }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    return originalFetch(url, opts);
  };

  const restore = () => {
    globalThis.fetch = originalFetch;
  };

  return { env, db, aiCalls, telegramCalls, restore };
}

function reqTelegram(update) {
  return new Request("https://worker.test/telegram", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Bot-Api-Secret-Token": "SECRET_OK",
    },
    body: JSON.stringify(update),
  });
}

describe("worker integration: cron split */5 * * * *", () => {
  it("hening total dan 0 pemanggilan AI saat tidak ada pengingat jatuh tempo", async () => {
    const ctx = buatLingkungan({ jadwal: [] });
    try {
      await worker.scheduled({ cron: "*/5 * * * *" }, ctx.env);
      assert.equal(ctx.aiCalls.length, 0);
      assert.equal(ctx.telegramCalls.length, 0);
      assert.equal(ctx.db.writes, 0);
    } finally {
      ctx.restore();
    }
  });

  it("mengirim pengingat kustom tepat waktu 1x saja tanpa double-send dan tanpa AI call", async () => {
    const nowWIB = new Date(Date.now() + 7 * 3600 * 1000);
    const jamNow = formatJamWIB(nowWIB);
    const tglNow = formatTanggalWIB(nowWIB);

    const ctx = buatLingkungan({
      jadwal: [
        {
          id: 777,
          judul: "Minum air putih",
          jam: jamNow,
          tanggal: tglNow,
          ulang: "sekali",
          hari: [],
          aktif: true,
          terakhir_kirim: "",
          snooze_sampai: "",
        },
      ],
    });
    try {
      await worker.scheduled({ cron: "*/5 * * * *" }, ctx.env);
      assert.equal(ctx.aiCalls.length, 0);
      const msgs = ctx.telegramCalls.filter((c) => c.method === "sendMessage");
      assert.equal(msgs.length, 1);
      assert.match(msgs[0].body.text, /Minum air putih/);
      assert.equal(msgs[0].body.reply_markup.inline_keyboard[0][0].callback_data, "jadwal:selesai:777");
      assert.equal(msgs[0].body.reply_markup.inline_keyboard[0][1].callback_data, "jadwal:snooze:777");

      // Jalankan cron kedua kalinya di menit yang sama -> tidak boleh kirim ulang
      await worker.scheduled({ cron: "*/5 * * * *" }, ctx.env);
      const msgsAfter = ctx.telegramCalls.filter((c) => c.method === "sendMessage");
      assert.equal(msgsAfter.length, 1);
    } finally {
      ctx.restore();
    }
  });
});

describe("worker integration: Telegram /kenalan, /tujuan, /jadwal, /rencana & /putuskan", () => {
  it("menyelesaikan alur 3 langkah /kenalan lalu menampilkannya lewat /tujuan", async () => {
    const ctx = buatLingkungan({});
    try {
      await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: "/kenalan" } }), ctx.env);
      await worker.fetch(
        reqTelegram({ message: { chat: { id: 999 }, text: "Kerja remote, olahraga sore" } }),
        ctx.env
      );
      await worker.fetch(
        reqTelegram({ message: { chat: { id: 999 }, text: "Beresin Nadia V1, Tidur 7 jam" } }),
        ctx.env
      );
      await worker.fetch(
        reqTelegram({ message: { chat: { id: 999 }, text: "Dana darurat 6 bulan aman" } }),
        ctx.env
      );
      await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: "/tujuan" } }), ctx.env);

      assert.equal(ctx.db.raw.profil.rutinitas, "Kerja remote, olahraga sore");
      assert.equal(ctx.db.raw.tujuan.length, 3);
      assert.equal(ctx.db.raw.onboarding.aktif, false);
      const lastMsg = ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop();
      assert.match(lastMsg.body.text, /Beresin Nadia V1/);
      assert.match(lastMsg.body.text, /Dana darurat 6 bulan aman/);
    } finally {
      ctx.restore();
    }
  });

  it("menjalankan /rencana lalu menerima usulan to-do lewat tombol rencana:terima", async () => {
    const ctx = buatLingkungan({}, () =>
      JSON.stringify({
        mood: "semangat",
        pesan: "Pagi Aldo! Yuk fokus hari ini.",
        usulan_todo: [
          { teks: "Deploy upgrade Nadia", prioritas: "tinggi" },
          { teks: "Jalan santai 20 menit", prioritas: "sedang" },
        ],
        saran_kebiasaan: "Jangan lupa minum air putih!",
      })
    );
    try {
      await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: "/rencana" } }), ctx.env);
      assert.equal(ctx.db.raw.rencana_harian.usulan.length, 2);
      assert.equal(ctx.db.raw.rencana_harian.diterima, false);

      await worker.fetch(
        reqTelegram({
          callback_query: {
            id: "cb1",
            data: "rencana:terima",
            message: { chat: { id: 999 } },
          },
        }),
        ctx.env
      );
      assert.equal(ctx.db.raw.rencana_harian.diterima, true);
      assert.equal(ctx.db.raw.tugas.length, 2);
    } finally {
      ctx.restore();
    }
  });

  it("menjalankan /putuskan dan mengembalikan analisis terstruktur berbasis data", async () => {
    const ctx = buatLingkungan(
      {
        transaksi: [{ id: Date.now(), tipe: "masuk", jumlah: 5000000, kantong: "Harian", kategori: "Gaji" }],
      },
      () =>
        JSON.stringify({
          mood: "mikir",
          fakta_kunci: ["Saldo Harian Rp 5.000.000"],
          opsi: [
            { nama: "Beli sekarang", pro: "Langsung pakai", kontra: "Kurangi tabungan" },
            { nama: "Tunggu promo", pro: "Lebih hemat", kontra: "Menunggu" },
          ],
          rekomendasi: "Tunggu promo akhir bulan biar cashflow tetap lega.",
          pertanyaan_lanjut: "Butuh dipakai mendesak minggu ini nggak?",
        })
    );
    try {
      await worker.fetch(
        reqTelegram({ message: { chat: { id: 999 }, text: "/putuskan beli monitor atau tunggu promo?" } }),
        ctx.env
      );
      const lastMsg = ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop();
      assert.match(lastMsg.body.text, /BANTU KEPUTUSAN NADIA/);
      assert.match(lastMsg.body.text, /Tunggu promo akhir bulan/);
    } finally {
      ctx.restore();
    }
  });

  it("menjaga kompatibilitas penuh endpoint /api/data dengan autentikasi PIN", async () => {
    const ctx = buatLingkungan({
      tugas: [{ id: 1, teks: "Tugas lama", selesai: false }],
    });
    try {
      const denied = await worker.fetch(new Request("https://worker.test/api/data"), ctx.env);
      assert.equal(denied.status, 401);

      const ok = await worker.fetch(
        new Request("https://worker.test/api/data", { headers: { "X-Admin-Pin": "1234" } }),
        ctx.env
      );
      assert.equal(ok.status, 200);
      const body = await ok.json();
      assert.equal(body.tugas[0].teks, "Tugas lama");
      assert.ok(Array.isArray(body.tujuan));
      assert.ok(Array.isArray(body.jadwal));
      assert.ok(body.profil && typeof body.profil === "object");
    } finally {
      ctx.restore();
    }
  });

  it("menolak webhook tanpa secret token, JSON rusak, dan callback non-pemilik sebelum answerCallbackQuery", async () => {
    const ctx = buatLingkungan({});
    try {
      const noSecret = await worker.fetch(
        new Request("https://worker.test/telegram", { method: "POST", body: "{}" }),
        ctx.env
      );
      assert.equal(noSecret.status, 403);

      const badJson = await worker.fetch(
        new Request("https://worker.test/telegram", {
          method: "POST",
          headers: { "X-Telegram-Bot-Api-Secret-Token": "SECRET_OK" },
          body: "not-json",
        }),
        ctx.env
      );
      assert.equal(badJson.status, 400);

      await worker.fetch(
        reqTelegram({
          callback_query: {
            id: "cb_evil",
            from: { id: 12345 },
            data: "rencana:terima",
            message: { chat: { id: 999 } },
          },
        }),
        ctx.env
      );
      assert.equal(ctx.telegramCalls.length, 0);
    } finally {
      ctx.restore();
    }
  });

  it("menangani /tujuan@BotName & /tujuan pendek kosong dengan bersih, serta memblokir hapus_memori tanpa niat hapus", async () => {
    const ctx = buatLingkungan(
      { memori: ["gajian tiap tanggal 25"] },
      () =>
        JSON.stringify({
          mood: "semangat",
          aksi: [{ tool: "hapus_memori", kata_kunci: "gajian" }],
          ingat: [],
          balasan: "Oke siap!",
        })
    );
    try {
      await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: "/tujuan@NadiaBot" } }), ctx.env);
      await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: "/tujuan pendek" } }), ctx.env);
      assert.equal(ctx.db.raw.tujuan?.length || 0, 0);

      // Prompt injection / halusinasi LLM tidak bisa menghapus memori saat user tidak meminta hapus
      await worker.fetch(
        reqTelegram({ message: { chat: { id: 999 }, text: "Halo Nadia, gimana cuaca hari ini?" } }),
        ctx.env
      );
      assert.deepEqual(ctx.db.raw.memori, ["gajian tiap tanggal 25"]);
    } finally {
      ctx.restore();
    }
  });

  it("mem-parse penuh payload Life Dashboard Companion di POST /api/kesehatan (langkah, tidur, detak jantung, kalori) dan menjaga nilai antar delta sync", async () => {
    const nowWIB = new Date(Date.now() + 7 * 3600 * 1000);
    const tglNow = formatTanggalWIB(nowWIB);
    const ctx = buatLingkungan({});
    try {
      // Sync 1: lengkap dengan daily_totals array, sleep duration_seconds, heart_rate bucketed
      const res1 = await worker.fetch(
        new Request("https://worker.test/api/kesehatan?pin=1234", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: "health_connect",
            daily_totals: [{ date: tglNow, steps: 5400, active_calories: 320.6 }],
            sleep: [
              {
                uuid: "s1",
                session_end_time: new Date().toISOString(),
                duration_seconds: 26640, // 7.4 jam
              },
            ],
            heart_rate: [
              { bucket_start: new Date(Date.now() - 3600000).toISOString(), bucket_end: new Date().toISOString(), sample_count: 8, avg: 76.4, min: 64, max: 90 },
            ],
          }),
        }),
        ctx.env
      );
      assert.equal(res1.status, 200);
      assert.equal(ctx.db.raw.kesehatan.langkah, 5400);
      assert.equal(ctx.db.raw.kesehatan.jam_tidur, 7.4);
      assert.equal(ctx.db.raw.kesehatan.detak_jantung, 76);
      assert.equal(ctx.db.raw.kesehatan.kalori, 321);

      // Sync 2: delta sync hanya bawa steps baru (tanpa sleep/heart_rate) -> data tidur & BPM tidak boleh hilang!
      const res2 = await worker.fetch(
        new Request("https://worker.test/api/kesehatan?pin=1234", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: "health_connect",
            daily_totals: [{ date: tglNow, steps: 6100 }],
          }),
        }),
        ctx.env
      );
      assert.equal(res2.status, 200);
      assert.equal(ctx.db.raw.kesehatan.langkah, 6100);
      assert.equal(ctx.db.raw.kesehatan.jam_tidur, 7.4);
      assert.equal(ctx.db.raw.kesehatan.detak_jantung, 76);
      assert.equal(ctx.db.raw.kesehatan.kalori, 321);
    } finally {
      ctx.restore();
    }
  });

  it("menjalankan 2-Step ReAct reflection untuk tool live (simulasi_darurat) dan perintah /otak", async () => {
    let aiTurn = 0;
    const ctx = buatLingkungan(
      {
        pengaturan: { targetDarurat: 10000000, budgetBulanan: 2000000 },
        transaksi: [
          { id: Date.now(), tipe: "transfer", jumlah: 4000000, dari: "Harian", ke: "Dana Darurat", kategori: "Pindah Kantong" },
        ],
      },
      () => {
        aiTurn += 1;
        if (aiTurn === 1) {
          return JSON.stringify({
            mood: "semangat",
            aksi: [{ tool: "simulasi_darurat" }],
            ingat: [],
            balasan: "Bentar aku hitungin ya!",
          });
        }
        return "Mantap Aldo, Dana Darurat kamu udah 40% (Rp 4 juta dari Rp 10 juta), gas terus pelan-pelan!";
      }
    );
    try {
      await worker.fetch(
        reqTelegram({ message: { chat: { id: 999 }, text: "cek progres dana daruratku dong" } }),
        ctx.env
      );
      const msgs = ctx.telegramCalls.filter((c) => c.method === "sendMessage");
      assert.equal(aiTurn, 2);
      assert.match(msgs[0].body.text, /40%/);

      await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: "/otak" } }), ctx.env);
      const lastMsg = ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop();
      assert.match(lastMsg.body.text, /STATUS OTAK NADIA/);
      assert.match(lastMsg.body.text, /2-Step ReAct/);
    } finally {
      ctx.restore();
    }
  });

  it("otomatis memperbarui quote mingguan di /api/data, /api/quotes/refresh, dan /quote baru", async () => {
    const sampleQuotes = JSON.stringify([
      { teks: "Satu kebiasaan kecil yang konsisten mengalahkan motivasi sesaat.", penulis: "Nadia ✨", kategori: "Konsisten" },
      { teks: "Saldo aman itu bentuk ketenangan pikiran paling realistis.", penulis: "Nadia ✨", kategori: "Keuangan" },
      { teks: "Kerjakan satu hal terpenting sebelum distraksi pagi datang.", penulis: "Cal Newport (adaptasi)", kategori: "Fokus" },
      { teks: "Napas dulu sebentar, istirahat juga bagian dari proses maju.", penulis: "Nadia ✨", kategori: "Tenang" },
      { teks: "Nggak perlu bandingin proses awal kamu sama hasil akhir orang lain.", penulis: "Nadia ✨", kategori: "Gen Z" },
    ]);
    const ctx = buatLingkungan({}, () => sampleQuotes);
    try {
      const resData = await worker.fetch(
        new Request("https://worker.test/api/data", { headers: { "X-Admin-Pin": "1234" } }),
        ctx.env
      );
      assert.equal(resData.status, 200);
      const body = await resData.json();
      assert.equal(body.quotes.sumber, "ai");
      assert.equal(body.quotes.daftar.length, 5);
      assert.match(body.quotes.edisi, /^\d{4}-W\d{2}$/);

      // Request kedua di minggu yang sama tidak memanggil AI lagi
      const callsBefore = ctx.aiCalls.length;
      const resData2 = await worker.fetch(
        new Request("https://worker.test/api/data", { headers: { "X-Admin-Pin": "1234" } }),
        ctx.env
      );
      assert.equal(resData2.status, 200);
      assert.equal(ctx.aiCalls.length, callsBefore);

      // Refresh manual lewat POST /api/quotes/refresh & Telegram /quote
      const resRefresh = await worker.fetch(
        new Request("https://worker.test/api/quotes/refresh", {
          method: "POST",
          headers: { "X-Admin-Pin": "1234" },
        }),
        ctx.env
      );
      assert.equal(resRefresh.status, 200);
      const bodyRefresh = await resRefresh.json();
      assert.ok(bodyRefresh.quotes.daftar.length >= 4);

      await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: "/quote" } }), ctx.env);
      const lastMsg = ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop();
      assert.match(lastMsg.body.text, /Quote Edisi \d{4}-W\d{2}/);
    } finally {
      ctx.restore();
    }
  });

  it("mencatat transaksi format singkat natural ('20rb sewa lapangan nad', 'rokok 30rb', 'patungan gocap') dan tetap memblokir pertanyaan polos", async () => {
    const skenario = [
      {
        pesan: "20rb sewa lapangan nad",
        aksi: [{ tool: "catat_transaksi", tipe: "keluar", jumlah: 20000, kategori: "Lainnya", kantong: "Harian", catatan: "sewa lapangan" }],
        harusTersimpan: true,
        expectedJumlah: 20000,
      },
      {
        pesan: "rokok 30rb",
        aksi: [{ tool: "catat_transaksi", tipe: "keluar", jumlah: "Rp 30.000", kategori: "Lainnya", kantong: "Harian", catatan: "rokok" }],
        harusTersimpan: true,
        expectedJumlah: 30000,
      },
      {
        pesan: "patungan futsal gocap",
        aksi: [{ tool: "catat_transaksi", tipe: "keluar", jumlah: "50rb", kategori: "Lainnya", kantong: "Harian", catatan: "patungan futsal" }],
        harusTersimpan: true,
        expectedJumlah: 50000,
      },
      {
        pesan: "kok plus 50rb dari mana?",
        aksi: [{ tool: "catat_transaksi", tipe: "masuk", jumlah: 50000, kategori: "Lainnya", kantong: "Harian", catatan: "halusinasi" }],
        harusTersimpan: false,
      },
      {
        pesan: "mending beli sepatu 500rb atau nabung?",
        aksi: [{ tool: "catat_transaksi", tipe: "keluar", jumlah: 500000, kategori: "Belanja", kantong: "Harian", catatan: "sepatu" }],
        harusTersimpan: false,
      },
      {
        pesan: "atur target dana darurat 10jt",
        aksi: [{ tool: "catat_transaksi", tipe: "keluar", jumlah: 10000000, kategori: "Lainnya", kantong: "Harian", catatan: "target" }],
        harusTersimpan: false,
      },
    ];

    for (const s of skenario) {
      const ctx = buatLingkungan({}, () =>
        JSON.stringify({
          mood: "semangat",
          aksi: s.aksi,
          ingat: [],
          balasan: "Oke siap do!",
        })
      );
      try {
        await worker.fetch(reqTelegram({ message: { chat: { id: 999 }, text: s.pesan } }), ctx.env);
        const trx = ctx.db.raw?.transaksi || [];
        const msg = ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop()?.body?.text || "";
        if (s.harusTersimpan) {
          assert.equal(trx.length, 1, `Harusnya tersimpan untuk pesan: ${s.pesan}`);
          assert.equal(trx[0].jumlah, s.expectedJumlah);
          assert.match(msg, /⚡ Aksi Nadia:/);
          assert.match(msg, /💸 Tercatat:/);
        } else {
          assert.equal(trx.length, 0, `Harusnya TIDAK tersimpan untuk pesan: ${s.pesan}`);
          assert.match(msg, /⚠️ Transaksi belum dicatet/);
        }
      } finally {
        ctx.restore();
      }
    }
  });

  it("Tahap 1: rate-limit PIN lockout 429, idempotensi update_id, /undo, dan konfirmasi nominal besar", async () => {
    const ctx = buatLingkungan({}, () =>
      JSON.stringify({
        mood: "semangat",
        aksi: [
          {
            tool: "catat_transaksi",
            tipe: "keluar",
            jumlah: 750000,
            kategori: "Belanja",
            kantong: "Harian",
            catatan: "sepatu baru",
          },
        ],
        ingat: [],
        balasan: "Wih belanja besar nih, konfirmasi dulu ya!",
      })
    );
    try {
      // 1. Rate-limit PIN di /api/auth (5x salah -> 429)
      for (let i = 0; i < 4; i++) {
        const res = await worker.fetch(
          new Request("https://worker.test/api/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.1" },
            body: JSON.stringify({ pin: "0000" }),
          }),
          ctx.env
        );
        assert.equal(res.status, 401);
      }
      const locked = await worker.fetch(
        new Request("https://worker.test/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.1" },
          body: JSON.stringify({ pin: "0000" }),
        }),
        ctx.env
      );
      assert.equal(locked.status, 429);

      // 2. Transaksi nominal besar (>= 500rb) menunggu konfirmasi inline (belum masuk transaksi)
      await worker.fetch(
        reqTelegram({ update_id: 9001, message: { chat: { id: 999 }, text: "beli sepatu baru 750rb" } }),
        ctx.env
      );
      assert.equal((ctx.db.raw?.transaksi || []).length, 0);
      assert.equal((ctx.db.raw?.pending_konfirmasi || []).length, 1);
      const pendingId = ctx.db.raw.pending_konfirmasi[0].id;

      // 3. Idempotensi update_id: kirim ulang update_id 9001 harus diabaikan total
      const msgCountBefore = ctx.telegramCalls.length;
      await worker.fetch(
        reqTelegram({ update_id: 9001, message: { chat: { id: 999 }, text: "beli sepatu baru 750rb" } }),
        ctx.env
      );
      assert.equal(ctx.telegramCalls.length, msgCountBefore);

      // 4. Klik tombol konfirmasi -> baru masuk transaksi
      await worker.fetch(
        reqTelegram({
          update_id: 9002,
          callback_query: {
            id: "cb_konfirm",
            from: { id: 999 },
            message: { chat: { id: 999 } },
            data: `konfirm:ya:${pendingId}`,
          },
        }),
        ctx.env
      );
      assert.equal((ctx.db.raw?.transaksi || []).length, 1);
      assert.equal(ctx.db.raw.transaksi[0].jumlah, 750000);

      // 5. /undo membatalkan transaksi terakhir
      await worker.fetch(
        reqTelegram({ update_id: 9003, message: { chat: { id: 999 }, text: "/undo" } }),
        ctx.env
      );
      assert.equal((ctx.db.raw?.transaksi || []).length, 0);
    } finally {
      ctx.restore();
    }
  });

  it("Tahap 2: /budget, /prediksi, /cocok, /pecah, /hariberat, /freeze, /senyap, dan /privasi kesehatan mati", async () => {
    const ctx = buatLingkungan(
      {
        tugas: [
          { id: 1, teks: "Tugas 1", deadline: "2026-12-01", selesai: false },
          { id: 2, teks: "Tugas 2", selesai: false },
        ],
        transaksi: [
          { id: Date.now(), tipe: "masuk", jumlah: 2000000, kategori: "Gaji", kantong: "Harian" },
        ],
      },
      () => '["Langkah 1 riset cepat (15m)","Langkah 2 kerjakan inti (25m)","Langkah 3 review akhir (15m)"]'
    );
    try {
      await worker.fetch(reqTelegram({ update_id: 9101, message: { chat: { id: 999 }, text: "/budget Makan 500rb" } }), ctx.env);
      assert.equal(ctx.db.raw.pengaturan.budgetKategori.Makan, 500000);

      await worker.fetch(reqTelegram({ update_id: 9102, message: { chat: { id: 999 }, text: "/prediksi" } }), ctx.env);
      assert.match(ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop().body.text, /Prediksi Saldo Sampai Gajian/);

      await worker.fetch(reqTelegram({ update_id: 9103, message: { chat: { id: 999 }, text: "/pecah Bikin portofolio" } }), ctx.env);
      assert.match(ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop().body.text, /Langkah 1 riset cepat/);

      await worker.fetch(reqTelegram({ update_id: 9104, message: { chat: { id: 999 }, text: "/hariberat" } }), ctx.env);
      assert.ok(ctx.db.raw.mode_hari_berat_tgl);

      await worker.fetch(reqTelegram({ update_id: 9105, message: { chat: { id: 999 }, text: "/freeze" } }), ctx.env);
      assert.equal(ctx.db.raw.streak.freeze_terpakai, 1);

      await worker.fetch(reqTelegram({ update_id: 9106, message: { chat: { id: 999 }, text: "/senyap 22:00-06:00" } }), ctx.env);
      assert.equal(ctx.db.raw.pengaturan.jamSenyap.aktif, true);

      // Matikan sync kesehatan via /privasi -> POST /api/kesehatan diabaikan
      await worker.fetch(reqTelegram({ update_id: 9107, message: { chat: { id: 999 }, text: "/privasi kesehatan mati" } }), ctx.env);
      assert.equal(ctx.db.raw.privasi.kesehatan_aktif, false);
      const healthRes = await worker.fetch(
        new Request("https://worker.test/api/kesehatan", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Admin-Pin": "1234" },
          body: JSON.stringify({ daily_totals: [{ date: "2026-12-08", steps: 9000 }] }),
        }),
        ctx.env
      );
      const healthBody = await healthRes.json();
      assert.equal(healthBody.diabaikan, true);
    } finally {
      ctx.restore();
    }
  });

  it("Fitur #3 & #4: /eksperimen (usulan -> terima -> checkin) dan /riset + tool buat_riset_latar", async () => {
    let call = 0;
    const ctx = buatLingkungan({}, () => {
      call += 1;
      if (call === 1) {
        return JSON.stringify({
          judul: "Mulai kerja 10 menit lebih pagi",
          hipotesis: "Biar fokus pagi lebih optimal dan tidur nggak kemalaman.",
          metrik: "tugas_dan_tidur",
        });
      }
      return JSON.stringify({
        mood: "semangat",
        aksi: [{ tool: "buat_riset_latar", topik: "SSD NVMe 1TB terbaik 2026", kirim_mode: "pagi" }],
        ingat: [],
        balasan: "Siap do, aku masukin antrean riset buat aku laporin besok pagi ya!",
      });
    });
    try {
      // 1. /eksperimen baru -> terima -> checkin
      await worker.fetch(reqTelegram({ update_id: 9201, message: { chat: { id: 999 }, text: "/eksperimen baru" } }), ctx.env);
      const expId = ctx.db.raw.eksperimen.aktif.id;
      assert.equal(ctx.db.raw.eksperimen.aktif.status, "usulan");

      await worker.fetch(
        reqTelegram({
          update_id: 9202,
          callback_query: {
            id: "cb_exp_acc",
            from: { id: 999 },
            message: { chat: { id: 999 } },
            data: `exp:terima:${expId}`,
          },
        }),
        ctx.env
      );
      assert.equal(ctx.db.raw.eksperimen.aktif.status, "berjalan");

      await worker.fetch(
        reqTelegram({
          update_id: 9203,
          callback_query: {
            id: "cb_exp_chk",
            from: { id: 999 },
            message: { chat: { id: 999 } },
            data: `exp:checkin:${expId}`,
          },
        }),
        ctx.env
      );
      assert.equal(ctx.db.raw.eksperimen.aktif.hari_berhasil.length, 1);

      // 2. /riset pagi & natural chat tool buat_riset_latar
      await worker.fetch(
        reqTelegram({ update_id: 9204, message: { chat: { id: 999 }, text: "/riset pagi perbandingan laptop 10 jutaan" } }),
        ctx.env
      );
      assert.equal(ctx.db.raw.riset_antrean.length, 1);
      assert.equal(ctx.db.raw.riset_antrean[0].kirim_mode, "pagi");

      await worker.fetch(
        reqTelegram({ update_id: 9205, message: { chat: { id: 999 }, text: "tolong riset SSD NVMe 1TB terbaik 2026, kabari besok pagi" } }),
        ctx.env
      );
      assert.equal(ctx.db.raw.riset_antrean.length, 2);
      assert.equal(ctx.db.raw.riset_antrean[1].topik, "SSD NVMe 1TB terbaik 2026");

      await worker.fetch(reqTelegram({ update_id: 9206, message: { chat: { id: 999 }, text: "/riset" } }), ctx.env);
      assert.match(ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop().body.text, /Status Riset Latar Belakang/);
    } finally {
      ctx.restore();
    }
  });

  it("Sistem Hukuman Zero-Day: /hukuman custom + denda, /hukuman tes -> bayar denda ke Dana Darurat -> lunas, dan bebas jika tugas kelar dari Web", async () => {
    const ctx = buatLingkungan({
      tugas: [
        { id: 1, teks: "Tugas 1", selesai: false },
        { id: 2, teks: "Tugas 2", selesai: false },
        { id: 3, teks: "Tugas 3", selesai: false },
      ],
      transaksi: [
        { id: Date.now(), tipe: "masuk", jumlah: 500000, kategori: "Gaji", kantong: "Harian" },
      ],
    });
    try {
      await worker.fetch(reqTelegram({ update_id: 9301, message: { chat: { id: 999 }, text: "/hukuman denda 20rb" } }), ctx.env);
      assert.equal(ctx.db.raw.hukuman.denda_nominal, 20000);

      await worker.fetch(reqTelegram({ update_id: 9302, message: { chat: { id: 999 }, text: "/hukuman tambah Push-up 30x" } }), ctx.env);
      assert.ok(ctx.db.raw.hukuman.daftar.includes("Push-up 30x"));

      // Jalankan /hukuman tes -> karena 0 tugas selesai, hukuman turun!
      await worker.fetch(reqTelegram({ update_id: 9303, message: { chat: { id: 999 }, text: "/hukuman tes" } }), ctx.env);
      const hkmId = ctx.db.raw.hukuman.sedang_berjalan?.id;
      assert.ok(hkmId);

      // Klik tombol Misi Kelar & Bayar Denda -> pindah Rp 20rb ke Dana Darurat + lunas!
      await worker.fetch(
        reqTelegram({
          update_id: 9304,
          callback_query: { id: "cb_hm", from: { id: 999 }, message: { chat: { id: 999 } }, data: `hkm:misi:${hkmId}` },
        }),
        ctx.env
      );
      await worker.fetch(
        reqTelegram({
          update_id: 9305,
          callback_query: { id: "cb_hd", from: { id: 999 }, message: { chat: { id: 999 } }, data: `hkm:denda:${hkmId}` },
        }),
        ctx.env
      );
      assert.equal(ctx.db.raw.hukuman.sedang_berjalan, null);
      assert.equal(ctx.db.raw.hukuman.riwayat.length, 1);
      const dendaTx = ctx.db.raw.transaksi.find((t) => t.tipe === "transfer" && t.ke === "Dana Darurat");
      assert.equal(dendaTx.jumlah, 20000);

      // Selesaikan 1 tugas lewat Web POST /api/data -> otomatis terdeteksi ada progres hari ini -> bebas hukuman!
      await worker.fetch(
        new Request("https://worker.test/api/data", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Admin-Pin": "1234" },
          body: JSON.stringify({
            tugas: [
              { id: 1, teks: "Tugas 1", selesai: true },
              { id: 2, teks: "Tugas 2", selesai: false },
              { id: 3, teks: "Tugas 3", selesai: false },
            ],
          }),
        }),
        ctx.env
      );
      await worker.fetch(reqTelegram({ update_id: 9306, message: { chat: { id: 999 }, text: "/hukuman tes" } }), ctx.env);
      assert.equal(ctx.db.raw.hukuman.sedang_berjalan, null);
      assert.match(ctx.telegramCalls.filter((c) => c.method === "sendMessage").pop().body.text, /Aman do/);
    } finally {
      ctx.restore();
    }
  });
});
