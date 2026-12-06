import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalisasiStateEkstensi,
  perbaruiProfil,
  hapusMemoriBerdasarkanKata,
  kelolaTujuan,
  formatDaftarTujuan,
  simpanRingkasanObrolan,
  perluDigestOtomatis,
  bangunKonteksMemoriTujuan,
  mulaiOnboarding,
  prosesLangkahOnboarding,
} from "../src/modules/memory-goals.js";

describe("memory-goals: normalisasiStateEkstensi", () => {
  it("mengisi nilai default aman saat data lama belum memiliki field ekstensi", () => {
    const ext = normalisasiStateEkstensi({});
    assert.deepEqual(ext.profil, {
      pekerjaan: "",
      rutinitas: "",
      preferensi: [],
      hal_penting: [],
    });
    assert.deepEqual(ext.tujuan, []);
    assert.deepEqual(ext.jadwal, []);
    assert.deepEqual(ext.ringkasan_obrolan, []);
    assert.deepEqual(ext.rencana_harian, {
      tanggal: "",
      usulan: [],
      diterima: false,
      status: "menunggu",
    });
    assert.deepEqual(ext.onboarding, { aktif: false, langkah: 0 });
    assert.equal(ext.chat_sejak_digest, 0);
  });

  it("mempertahankan data ekstensi yang sudah tersimpan", () => {
    const ext = normalisasiStateEkstensi({
      profil: { pekerjaan: "Developer", preferensi: ["kopi hitam"] },
      tujuan: [{ id: 1, tipe: "pendek", judul: "Rilis Nadia V2", status: "aktif", progres: 40 }],
      chat_sejak_digest: 5,
    });
    assert.equal(ext.profil.pekerjaan, "Developer");
    assert.deepEqual(ext.profil.preferensi, ["kopi hitam"]);
    assert.deepEqual(ext.profil.hal_penting, []);
    assert.equal(ext.tujuan.length, 1);
    assert.equal(ext.chat_sejak_digest, 5);
  });
});

describe("memory-goals: profil & hapus memori", () => {
  it("memperbarui profil secara unik dan membatasi kapasitas", () => {
    const data = normalisasiStateEkstensi({});
    const hasil = perbaruiProfil(data, {
      pekerjaan: "  Software Engineer  ",
      rutinitas: "Ngoding malam, olahraga pagi",
      preferensi: ["suka kopi", "suka kopi", "anti ribet"],
      hal_penting: ["pakai Redmi Watch 5 Lite"],
    });
    assert.equal(hasil.berubah, true);
    assert.equal(data.profil.pekerjaan, "Software Engineer");
    assert.deepEqual(data.profil.preferensi, ["suka kopi", "anti ribet"]);
    assert.deepEqual(data.profil.hal_penting, ["pakai Redmi Watch 5 Lite"]);
  });

  it("menghapus memori yang cocok dari memori lama maupun profil", () => {
    const data = {
      ...normalisasiStateEkstensi({}),
      memori: ["suka begadang", "gajian tanggal 25"],
    };
    data.profil.preferensi.push("kopi manis");
    data.profil.hal_penting.push("sering begadang saat weekend");

    const terhapus = hapusMemoriBerdasarkanKata(data, "begadang");
    assert.equal(terhapus.length, 2);
    assert.deepEqual(data.memori, ["gajian tanggal 25"]);
    assert.deepEqual(data.profil.hal_penting, []);
    assert.deepEqual(data.profil.preferensi, ["kopi manis"]);
  });
});

describe("memory-goals: kelolaTujuan & formatDaftarTujuan", () => {
  it("menambah tujuan jangka pendek dan panjang tanpa duplikat", () => {
    const data = normalisasiStateEkstensi({});
    const r1 = kelolaTujuan(
      data,
      {
        aksi: "tambah",
        tipe: "pendek",
        judul: "Kumpulkan dana darurat 10 juta",
        kategori: "Finansial",
        target_tgl: "2026-12-31",
      },
      "2026-12-03"
    );
    assert.equal(r1.ok, true);
    assert.equal(data.tujuan.length, 1);
    assert.equal(data.tujuan[0].tipe, "pendek");
    assert.equal(data.tujuan[0].target_tgl, "2026-12-31");

    const dup = kelolaTujuan(
      data,
      { aksi: "tambah", tipe: "pendek", judul: "kumpulkan dana darurat 10 juta" },
      "2026-12-03"
    );
    assert.equal(dup.ok, false);
    assert.equal(data.tujuan.length, 1);
  });

  it("memperbarui progres tujuan dan otomatis menandai selesai saat mencapai 100%", () => {
    const data = normalisasiStateEkstensi({});
    kelolaTujuan(data, { aksi: "tambah", tipe: "panjang", judul: "Beli laptop kerja baru" }, "2026-12-03");
    const rProg = kelolaTujuan(data, { aksi: "progres", kata_kunci: "laptop", progres: 60 }, "2026-12-03");
    assert.equal(rProg.ok, true);
    assert.equal(data.tujuan[0].progres, 60);
    assert.equal(data.tujuan[0].status, "aktif");

    const rDone = kelolaTujuan(data, { aksi: "progres", kata_kunci: "laptop", progres: 120 }, "2026-12-03");
    assert.equal(rDone.ok, true);
    assert.equal(data.tujuan[0].progres, 100);
    assert.equal(data.tujuan[0].status, "selesai");
  });

  it("memformat daftar tujuan terpisah antara jangka pendek dan jangka panjang", () => {
    const teks = formatDaftarTujuan([
      { id: 1, tipe: "pendek", judul: "Tidur 7 jam rutin", status: "aktif", progres: 50, target_tgl: "2026-12-30" },
      { id: 2, tipe: "panjang", judul: "Dana darurat 6 bulan", status: "aktif", progres: 25, target_tgl: "" },
    ]);
    assert.match(teks, /Jangka Pendek/i);
    assert.match(teks, /Tidur 7 jam rutin/);
    assert.match(teks, /50%/);
    assert.match(teks, /Jangka Panjang/i);
    assert.match(teks, /Dana darurat 6 bulan/);
  });
});

describe("memory-goals: conversation digest & konteks ringkas", () => {
  it("menyimpan dan menggabungkan digest harian dengan deduplikasi dan batas 14 hari", () => {
    const data = normalisasiStateEkstensi({ chat_sejak_digest: 10 });
    simpanRingkasanObrolan(
      data,
      {
        ringkasan: "Aldo bahas rencana upgrade Nadia jadi asisten proaktif",
        komitmen: ["Beresin modul memori"],
        topik: ["Nadia", "Coding"],
      },
      "2026-12-03"
    );
    simpanRingkasanObrolan(
      data,
      {
        ringkasan: "Lanjut finalisasi jadwal pengingat 5 menit",
        komitmen: ["Beresin modul memori", "Tes cron 5 menit"],
        topik: ["Cron"],
      },
      "2026-12-03"
    );

    assert.equal(data.ringkasan_obrolan.length, 1);
    assert.equal(data.chat_sejak_digest, 0);
    assert.deepEqual(data.ringkasan_obrolan[0].komitmen, ["Beresin modul memori", "Tes cron 5 menit"]);
    assert.match(data.ringkasan_obrolan[0].ringkasan, /upgrade Nadia/);
    assert.match(data.ringkasan_obrolan[0].ringkasan, /jadwal pengingat/);
  });

  it("mendeteksi kapan digest otomatis perlu dijalankan", () => {
    const data = {
      ...normalisasiStateEkstensi({ chat_sejak_digest: 8 }),
      riwayat_chat: [
        { role: "user", content: "a" },
        { role: "assistant", content: "b" },
        { role: "user", content: "c" },
        { role: "assistant", content: "d" },
      ],
    };
    assert.equal(perluDigestOtomatis(data, 8), true);
    data.chat_sejak_digest = 3;
    assert.equal(perluDigestOtomatis(data, 8), false);
  });

  it("membangun konteks ringkas untuk prompt AI", () => {
    const data = {
      ...normalisasiStateEkstensi({}),
      memori: ["gajian tgl 25"],
    };
    perbaruiProfil(data, { pekerjaan: "Builder", hal_penting: ["tinggal di WIB"] });
    kelolaTujuan(data, { aksi: "tambah", tipe: "pendek", judul: "Rilis fitur V1" }, "2026-12-03");
    const ctx = bangunKonteksMemoriTujuan(data);
    assert.equal(ctx.profil.pekerjaan, "Builder");
    assert.equal(ctx.tujuan_pendek.length, 1);
    assert.deepEqual(ctx.tujuan_panjang, []);
    assert.deepEqual(ctx.memori_tambahan, ["gajian tgl 25"]);
  });
});

describe("memory-goals: alur onboarding /kenalan", () => {
  it("menjalankan 3 langkah kenalan dan menyimpan profil serta tujuan pendek & panjang", () => {
    const data = normalisasiStateEkstensi({});
    const s1 = mulaiOnboarding(data, "Aldo");
    assert.equal(data.onboarding.aktif, true);
    assert.equal(data.onboarding.langkah, 1);
    assert.match(s1, /1\/3/);

    const r1 = prosesLangkahOnboarding(data, "Kerja ngoding, biasanya aktif jam 9 pagi - 11 malam", "2026-12-03");
    assert.equal(r1.ditangani, true);
    assert.equal(data.profil.rutinitas, "Kerja ngoding, biasanya aktif jam 9 pagi - 11 malam");
    assert.equal(data.onboarding.langkah, 2);

    const r2 = prosesLangkahOnboarding(data, "Rutin olahraga 4x seminggu, Beresin project Nadia", "2026-12-03");
    assert.equal(r2.ditangani, true);
    assert.equal(data.tujuan.filter((t) => t.tipe === "pendek").length, 2);
    assert.equal(data.onboarding.langkah, 3);

    const r3 = prosesLangkahOnboarding(data, "Punya dana darurat aman & karir tech naik level", "2026-12-03");
    assert.equal(r3.ditangani, true);
    assert.equal(data.onboarding.aktif, false);
    assert.equal(data.onboarding.langkah, 0);
    assert.equal(data.tujuan.filter((t) => t.tipe === "panjang").length, 1);
  });

  it("bisa membatalkan onboarding kapan saja dengan kata batal", () => {
    const data = normalisasiStateEkstensi({});
    mulaiOnboarding(data, "Aldo");
    const res = prosesLangkahOnboarding(data, "batal", "2026-12-03");
    assert.equal(res.ditangani, true);
    assert.equal(data.onboarding.aktif, false);
    assert.equal(data.onboarding.langkah, 0);
  });
});

describe("memory-goals: hardening & regresi", () => {
  it("menolak hapus memori untuk kata terlalu pendek atau yang berisiko mass-wipe", () => {
    const data = {
      ...normalisasiStateEkstensi({}),
      memori: ["item 1", "item 2", "item 3", "item 4", "item 5", "item 6"],
    };
    assert.deepEqual(hapusMemoriBerdasarkanKata(data, "a"), []);
    assert.deepEqual(hapusMemoriBerdasarkanKata(data, "item"), []);
    assert.equal(data.memori.length, 6);
  });

  it("mem-parse progres berbentuk '60%', menolak NaN, dan tidak memberi baruSelesai saat hapus/ulang selesai", () => {
    const data = normalisasiStateEkstensi({});
    kelolaTujuan(data, { aksi: "tambah", tipe: "pendek", judul: "Lari 5K" }, "2026-12-03");
    const rPct = kelolaTujuan(data, { aksi: "progres", kata_kunci: "Lari", progres: "60%" }, "2026-12-03");
    assert.equal(rPct.ok, true);
    assert.equal(data.tujuan[0].progres, 60);

    const rBad = kelolaTujuan(data, { aksi: "progres", kata_kunci: "Lari", progres: "invalid" }, "2026-12-03");
    assert.equal(rBad.ok, false);
    assert.equal(data.tujuan[0].progres, 60);

    const rDone1 = kelolaTujuan(data, { aksi: "selesai", kata_kunci: "Lari" }, "2026-12-03");
    assert.equal(rDone1.baruSelesai, true);
    const rDone2 = kelolaTujuan(data, { aksi: "selesai", kata_kunci: "Lari" }, "2026-12-03");
    assert.equal(rDone2.baruSelesai, false);
    const rDel = kelolaTujuan(data, { aksi: "hapus", kata_kunci: "Lari" }, "2026-12-03");
    assert.equal(rDel.baruSelesai, false);
  });

  it("membatasi ringkasan_obrolan maksimal 14 hari terakhir", () => {
    const data = normalisasiStateEkstensi({});
    for (let i = 1; i <= 16; i++) {
      simpanRingkasanObrolan(
        data,
        { ringkasan: `Hari ke-${i}`, komitmen: [], topik: [] },
        `2026-12-${String(i).padStart(2, "0")}`
      );
    }
    assert.equal(data.ringkasan_obrolan.length, 14);
    assert.equal(data.ringkasan_obrolan[0].tanggal, "2026-12-03");
    assert.equal(data.ringkasan_obrolan[13].tanggal, "2026-12-16");
  });
});
