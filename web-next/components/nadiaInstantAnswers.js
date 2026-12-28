// Mesin Jawaban Instan (<15ms, 0 LLM Wait) untuk pertanyaan data template & Roast Keuangan Nadia.
// Semua angka dihitung deterministik 100% akurat dari state live di browser, dengan variasi bahasa Gen-Z sesuai gaya!

function kunciBulanSekarang() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function ambilKunciBulan(item) {
  if (item?.bulan) return item.bulan;
  if (item?.tanggal && item.tanggal.includes("/")) {
    const p = item.tanggal.split("/");
    if (p.length === 3) return `${p[2]}-${p[1].padStart(2, "0")}`;
  }
  const d = new Date(item?.id || Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function analisisDataLokal({ tugas = [], transaksi = [], pengaturan = {}, streak = {} }) {
  const bulanIni = kunciBulanSekarang();
  const saldo = { Harian: 0, "Dana Darurat": 0, Investasi: 0 };
  let keluarBulan = 0;
  let masukBulan = 0;
  const perKategori = {};
  const itemKeluarBulan = [];
  const nabungPerBulan = {};

  for (const t of transaksi) {
    const jml = Number(t?.jumlah) || 0;
    if (jml <= 0) continue;
    const bln = ambilKunciBulan(t);

    if (t.tipe === "transfer") {
      if (saldo[t.dari] !== undefined) saldo[t.dari] -= jml;
      if (saldo[t.ke] !== undefined) saldo[t.ke] += jml;
      if (t.ke === "Dana Darurat") {
        nabungPerBulan[bln] = (nabungPerBulan[bln] || 0) + jml;
      }
    } else {
      const ktg = saldo[t.kantong] !== undefined ? t.kantong : "Harian";
      if (t.tipe === "masuk") {
        saldo[ktg] += jml;
        if (ktg === "Dana Darurat") {
          nabungPerBulan[bln] = (nabungPerBulan[bln] || 0) + jml;
        }
        if (bln === bulanIni) masukBulan += jml;
      } else if (t.tipe === "keluar") {
        saldo[ktg] -= jml;
        if (bln === bulanIni) {
          keluarBulan += jml;
          const kat = t.kategori || "Lainnya";
          perKategori[kat] = (perKategori[kat] || 0) + jml;
          itemKeluarBulan.push(t);
        }
      }
    }
  }

  const totalAset = saldo.Harian + saldo["Dana Darurat"] + saldo.Investasi;
  const urutKat = Object.entries(perKategori).sort((a, b) => b[1] - a[1]);
  const katTerbesar = urutKat.length
    ? {
        nama: urutKat[0][0],
        jumlah: urutKat[0][1],
        persen: keluarBulan > 0 ? Math.round((urutKat[0][1] / keluarBulan) * 100) : 0,
      }
    : null;

  const txTerbesar = [...itemKeluarBulan].sort((a, b) => (Number(b.jumlah) || 0) - (Number(a.jumlah) || 0))[0] || null;

  // Cari jajan yang paling sering berulang dari catatan
  const frekCatatan = {};
  for (const item of itemKeluarBulan) {
    const key = String(item.catatan || item.kategori || "")
      .trim()
      .toLowerCase();
    if (!key) continue;
    frekCatatan[key] = (frekCatatan[key] || 0) + 1;
  }
  const seringJajan = Object.entries(frekCatatan).sort((a, b) => b[1] - a[1])[0] || null;

  const belum = [...tugas]
    .filter((t) => !t.selesai)
    .sort((a, b) => (a.deadline || "9999-99-99").localeCompare(b.deadline || "9999-99-99"));
  const selesaiCount = tugas.filter((t) => t.selesai).length;

  const targetDarurat = Number(pengaturan?.targetDarurat) || 0;
  const budgetBulanan = Number(pengaturan?.budgetBulanan) || 0;
  const persenBudget = budgetBulanan > 0 ? Math.round((keluarBulan / budgetBulanan) * 100) : 0;

  const saldoDarurat = Math.max(0, saldo["Dana Darurat"]);
  const targetSim = targetDarurat > 0 ? targetDarurat : 10_000_000;
  const kurang = Math.max(0, targetSim - saldoDarurat);
  const persenDarurat = Math.min(100, Math.round((saldoDarurat / targetSim) * 100));
  const listNabung = Object.values(nabungPerBulan);
  const rataNabung = listNabung.length
    ? Math.round(listNabung.reduce((a, b) => a + b, 0) / listNabung.length)
    : 500_000;
  const ritmeNabung = Math.max(100_000, rataNabung);
  const estimasiBulan = kurang > 0 ? Math.max(1, Math.ceil(kurang / ritmeNabung)) : 0;

  return {
    saldo,
    totalAset,
    keluarBulan,
    masukBulan,
    urutKat,
    katTerbesar,
    txTerbesar,
    seringJajan,
    itemKeluarCount: itemKeluarBulan.length,
    belum,
    selesaiCount,
    totalTugas: tugas.length,
    budgetBulanan,
    persenBudget,
    streakHari: Number(streak?.hari) || 0,
    simDarurat: {
      saldoDarurat,
      target: targetSim,
      kurang,
      persen: persenDarurat,
      ritmeNabung,
      estimasiBulan,
    },
  };
}

export function jawabInstanNadia({
  pertanyaan,
  gaya = "santai",
  tugas = [],
  transaksi = [],
  pengaturan = {},
  streak = {},
  formatRupiah,
  putaran = 0,
}) {
  const q = String(pertanyaan || "").trim().toLowerCase();

  // Jangan potong kalimat yang mengandung aksi tulis/ubah data (mis. catat transaksi baru, tambah/selesai tugas, atur target)
  if (
    /\b(beli|bayar|sewa|catat|catet|sisihkan|pindah|transfer|tambah|ingetin|deadline|atur|ubah|set|ajarin|kuis|bitcoin|btc|cari|berita|riset)\b/i.test(
      q
    )
  ) {
    return null;
  }

  const isRingkasan =
    q === "buat ringkasan singkat kondisi tugas dan keuangan saya saat ini." ||
    /^(cek\s+)?(ringkasan(\s+data)?|saldo(\s+sekarang)?|kondisi\s+keuangan)\??$/i.test(q);
  const isTerbesar =
    q.includes("pengeluaran terbesar saya di kategori apa") ||
    /^(apa\s+)?pengeluaran\s+terbesar(\s+saya|\s+aku)?(\s+bulan\s+ini)?\??$/i.test(q);
  const isTugasBelum =
    q === "tugas apa saja yang belum selesai?" ||
    /^(apa\s+saja\s+)?(daftar\s+)?tugas(\s+yang)?\s+belum(\s+selesai|\s+kelar)?\??$/i.test(q);
  const isSimDarurat =
    q.includes("cek simulasi progres dana darurat") ||
    /^(cek\s+)?simulasi(\s+progres)?\s+dana\s+darurat(\s+aku)?[!?.]*$/i.test(q);
  const isRoast =
    q.startsWith("roast pengeluaran keuangan saya bulan ini") ||
    /^roast\s+(pengeluaran|keuangan|dompet|saldo)/i.test(q);

  if (!isRingkasan && !isTerbesar && !isTugasBelum && !isSimDarurat && !isRoast) {
    return null;
  }

  const d = analisisDataLokal({ tugas, transaksi, pengaturan, streak });
  const rp = (n) => (typeof formatRupiah === "function" ? formatRupiah(n) : `Rp ${Math.round(n).toLocaleString("id-ID")}`);

  if (isRingkasan) {
    const teksTugas =
      d.belum.length === 0
        ? d.totalTugas > 0
          ? `Semua ${d.totalTugas} tugas udah rata beres!`
          : "Daftar tugas masih kosong bersih."
        : `Masih ada ${d.belum.length} tugas aktif (terdekat: "${d.belum[0].teks}").`;

    const jawaban =
      gaya === "ringkas"
        ? `Nih ringkasan kilatmu do:\n• Total Aset: ${rp(d.totalAset)}\n• Keluar bulan ini: ${rp(d.keluarBulan)}${d.budgetBulanan > 0 ? ` (${d.persenBudget}% budget)` : ""}\n• Tugas: ${teksTugas}`
        : gaya === "tegas"
          ? `Nih laporan real-time kamu do! Total aset di 3 kantong sekarang ${rp(d.totalAset)}, dan bulan ini udah keluar ${rp(d.keluarBulan)}${d.budgetBulanan > 0 ? ` (${d.persenBudget}% dari budget)` : ""}.\n\nSoal kerjaan: ${teksTugas} ${d.belum.length > 0 ? "Jangan ditunda lagi, gas cicil sekarang!" : "Pertahanin disiplinnya!"}`
          : `Nih update kilat kondisi kamu do! ✨ Total uang di 3 kantong sekarang ${rp(d.totalAset)}, terus pengeluaran bulan ini di angka ${rp(d.keluarBulan)}${d.budgetBulanan > 0 ? ` (${d.persenBudget}% budget)` : ""}.\n\nBuat urusan tugas: ${teksTugas} Mau beresin yang mana dulu nih kita?`;

    return {
      mood: d.belum.length === 0 ? "senang" : "semangat",
      jawaban,
      logAksi: [],
      uiCards: [{ type: "saldo", saldo: d.saldo, totalAset: d.totalAset }],
    };
  }

  if (isTerbesar) {
    if (!d.katTerbesar || d.keluarBulan <= 0) {
      return {
        mood: "senang",
        jawaban:
          "Bulan ini belum ada catatan pengeluaran sama sekali nih do! Dompet masih aman sentosa 100%, slay banget!",
        logAksi: [],
        uiCards: [],
      };
    }
    const runnerUp = d.urutKat[1] ? `, disusul ${d.urutKat[1][0]} (${rp(d.urutKat[1][1])})` : "";
    const detailPuncak = d.txTerbesar
      ? ` Transaksi paling gedenya tuh "${d.txTerbesar.catatan || d.txTerbesar.kategori}" sebesar ${rp(d.txTerbesar.jumlah)}.`
      : "";

    const jawaban =
      gaya === "ringkas"
        ? `Juara pengeluaran bulan ini: kategori ${d.katTerbesar.nama} sebesar ${rp(d.katTerbesar.jumlah)} (${d.katTerbesar.persen}% dari total ${rp(d.keluarBulan)})${runnerUp}.${detailPuncak}`
        : `Juara bertahan pengeluaran kamu bulan ini jatuh ke kategori **${d.katTerbesar.nama}** do — totalnya ${rp(d.katTerbesar.jumlah)} alias **${d.katTerbesar.persen}%** dari seluruh pengeluaranmu (${rp(d.keluarBulan)})${runnerUp}!${detailPuncak}\n\nMenurutmu masih aman terkendali apa perlu kita rem dikit nih?`;

    return {
      mood: d.katTerbesar.persen >= 60 ? "peduli" : "mikir",
      jawaban,
      logAksi: [],
      uiCards: [],
    };
  }

  if (isTugasBelum) {
    if (d.belum.length === 0) {
      return {
        mood: "senang",
        jawaban:
          d.totalTugas > 0
            ? `Slay banget Aldo! Semua ${d.totalTugas} tugas kamu udah kelar 100% tanpa sisa. Valid banget buat rehat santai sekarang!`
            : "Belum ada tugas yang nyangkut di daftar nih do! Mau tambah target baru buat hari ini?",
        logAksi: [],
        uiCards: [],
      };
    }
    const list = d.belum
      .slice(0, 6)
      .map((t, i) => `${i + 1}. ${t.teks}${t.deadline ? ` (deadline ${t.deadline})` : ""}`)
      .join("\n");
    const sisaLain = d.belum.length > 6 ? `\n(+${d.belum.length - 6} tugas lainnya)` : "";
    return {
      mood: d.belum.length >= 5 ? "mikir" : "semangat",
      jawaban:
        `Masih ada **${d.belum.length} tugas** yang nunggu sentuhanmu nih do:\n${list}${sisaLain}\n\n` +
        `Gas sikat nomor 1 ("${d.belum[0].teks}") dulu yuk biar langsung dapet momentum!`,
      logAksi: [],
      uiCards: [],
    };
  }

  if (isSimDarurat) {
    const s = d.simDarurat;
    const jawaban =
      s.kurang <= 0
        ? `Gila sih keren banget do! Dana Darurat kamu udah ${rp(s.saldoDarurat)} — tembus **100%** dari target ${rp(s.target)}! Sekarang kamu bisa makin tenang fokus ke kantong Investasi nih.`
        : `Sekarang Dana Darurat kamu udah kekumpul **${rp(s.saldoDarurat)}** (${s.persen}% dari target ${rp(s.target)}). Masih kurang ${rp(s.kurang)} lagi nih do — dengan ritme nabung sekitar ${rp(s.ritmeNabung)}/bulan, estimasi **~${s.estimasiBulan} bulan** lagi bakal tembus 100%! Konsisten dikit-dikit pasti nyampe kok.`;
    return {
      mood: s.kurang <= 0 ? "senang" : "semangat",
      jawaban,
      logAksi: [`🛡️ Dana Darurat: ${rp(s.saldoDarurat)} / ${rp(s.target)} (${s.persen}%)`],
      uiCards: [{ type: "darurat", ...s }],
    };
  }

  // Roast Keuanganku — instan 0ms dengan variasi dinamis berdasarkan data asli!
  if (d.keluarBulan <= 0) {
    return {
      mood: "senang",
      jawaban:
        "Yah gimana mau aku roast do, pengeluaran bulan ini aja masih Rp 0 bersih! Dompetmu lagi suci banget kayak baru gajian lima detik lalu wkwk. Pertahanin tapi jangan sampe lupa makan ya!",
      logAksi: [],
      uiCards: [],
    };
  }

  const katNama = d.katTerbesar?.nama || "Lainnya";
  const katJml = rp(d.katTerbesar?.jumlah || d.keluarBulan);
  const katPct = d.katTerbesar?.persen || 100;
  const puncakNama = d.txTerbesar?.catatan || katNama;
  const puncakJml = rp(d.txTerbesar?.jumlah || d.keluarBulan);
  const langganan =
    d.seringJajan && d.seringJajan[1] >= 2
      ? `mana "${d.seringJajan[0]}" nongol sampe ${d.seringJajan[1]}x lagi di catatan,`
      : `apalagi pas ngeluarin ${puncakJml} buat "${puncakNama}",`;

  const variasiRoast = [
    `Aduh bestie, coba tarik napas dulu liat angka ini: bulan ini udah melayang **${rp(d.keluarBulan)}** dari ${d.itemKeluarCount}x transaksi, dan **${katPct}%**-nya (${katJml}) abis di **${katNama}** doang! Itu ${langganan} dompet Harian kamu sampe megap-megap sisa ${rp(d.saldo.Harian)} wkwk.\n\nSaran manis dari aku: minggu ini coba rem jajan ${katNama.toLowerCase()}-nya sehari aja terus oper 20-50 ribu ke Dana Darurat biar masa depanmu ikut senyum ya do!`,
    `Jujurly kantong Harian kamu kalo bisa ngomong pasti udah minta cuti deh do! Baru jalan bulan ini udah kebakar **${rp(d.keluarBulan)}**${d.budgetBulanan > 0 ? ` (udah **${d.persenBudget}%** dari budget bulanan!)` : ""}, juara bocornya siapa lagi kalo bukan **${katNama}** (${katJml}), ${langganan} bener-bener definisi self-reward tiada henti.\n\nYuk mulai besok pasang aturan 24 jam sebelum jajan impulsif, lumayan banget selisihnya buat nambahin Dana Darurat kamu yang sekarang di ${rp(d.saldo["Dana Darurat"])}!`,
    `Mode jujur bestie nyala nih: pengeluaranmu bulan ini udah tembus **${rp(d.keluarBulan)}**, dan kategori **${katNama}** sendirian nyedot **${katJml}** (${katPct}%)! Itu ${langganan} lama-lama kantong Harian (${rp(d.saldo.Harian)}) bisa tipis kayak tisu dibagi dua lho wkwk.\n\nGapapa seneng-seneng mah valid, tapi coba tantang diri kamu 2 hari ke depan puasa jajan tambahan biar cashflow balik adem lagi ya Aldo!`,
  ];

  const idx = Math.abs(putaran + d.itemKeluarCount) % variasiRoast.length;
  return {
    mood: d.persenBudget >= 85 ? "peduli" : "senang",
    jawaban: variasiRoast[idx],
    logAksi: [],
    uiCards: [],
  };
}
