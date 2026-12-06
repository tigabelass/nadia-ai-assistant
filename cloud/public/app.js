const API_BASE = "";

// --- Autentikasi PIN Admin (Cloud Dashboard) ---
const layarKunci = document.getElementById("layarKunci");
const inputPinAdmin = document.getElementById("inputPinAdmin");
const tombolMasukPin = document.getElementById("tombolMasukPin");
const tombolKunci = document.getElementById("tombolKunci");
const errorPin = document.getElementById("errorPin");

let adminPin = sessionStorage.getItem("adminPin") || "";

function apiHeaders() {
  return {
    "Content-Type": "application/json",
    "X-Admin-Pin": adminPin,
  };
}

async function verifikasiPin(pinCoba, senyap) {
  errorPin.textContent = "";
  tombolMasukPin.disabled = true;
  try {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: pinCoba }),
    });
    if (res.ok) {
      adminPin = pinCoba;
      sessionStorage.setItem("adminPin", adminPin);
      layarKunci.classList.add("hidden");
      inputPinAdmin.value = "";
      await muatDariServer();
    } else {
      sessionStorage.removeItem("adminPin");
      adminPin = "";
      layarKunci.classList.remove("hidden");
      if (!senyap) errorPin.textContent = "PIN salah. Coba lagi.";
    }
  } catch {
    if (!senyap) errorPin.textContent = "Gagal terhubung ke server.";
  } finally {
    tombolMasukPin.disabled = false;
  }
}

tombolMasukPin.addEventListener("click", function () {
  verifikasiPin(inputPinAdmin.value.trim());
});
inputPinAdmin.addEventListener("keydown", function (e) {
  if (e.key === "Enter") verifikasiPin(inputPinAdmin.value.trim());
});
tombolKunci.addEventListener("click", function () {
  sessionStorage.removeItem("adminPin");
  adminPin = "";
  layarKunci.classList.remove("hidden");
  inputPinAdmin.focus();
});

// --- Sapaan, Quote Motivasi & Toast ---
const sapaanWaktuEl = document.getElementById("sapaanWaktu");
const statusHarianEl = document.getElementById("statusHarian");
const teksQuoteEl = document.getElementById("teksQuote");
const penulisQuoteEl = document.getElementById("penulisQuote");
const tombolGantiQuote = document.getElementById("tombolGantiQuote");
const kartuProgres = document.getElementById("kartuProgres");
const toastNotif = document.getElementById("toastNotif");
const toastPesan = document.getElementById("toastPesan");
const toastUndo = document.getElementById("toastUndo");

const DAFTAR_QUOTE = [
  {
    teks: "Kamu tidak naik ke level tujuanmu, kamu jatuh ke level sistemmu.",
    penulis: "James Clear — Atomic Habits",
  },
  {
    teks: "Jangan menabung sisa dari pengeluaran, tapi belanjakan sisa dari tabungan.",
    penulis: "Warren Buffett",
  },
  {
    teks: "Mengelola uang dengan baik bukan soal seberapa pintar kamu, tapi soal bagaimana perilakumu.",
    penulis: "Morgan Housel — The Psychology of Money",
  },
  {
    teks: "Keberhasilan bukanlah milik orang yang pintar, melainkan milik mereka yang senantiasa berusaha.",
    penulis: "B.J. Habibie",
  },
  {
    teks: "Kebiasaan kecil yang dilakukan konsisten setiap hari menghasilkan perubahan besar di masa depan.",
    penulis: "James Clear",
  },
  {
    teks: "Waspadalah terhadap pengeluaran kecil; kebocoran kecil bisa menenggelamkan kapal besar.",
    penulis: "Benjamin Franklin",
  },
  {
    teks: "Bukan karena sesuatu itu sulit maka kita tidak berani, tapi karena kita tidak berani maka ia jadi sulit.",
    penulis: "Seneca",
  },
  {
    teks: "Disiplin adalah memilih antara apa yang kamu inginkan sekarang dan apa yang paling kamu inginkan nanti.",
    penulis: "Abraham Lincoln",
  },
];

let indexQuote = new Date().getDate() % DAFTAR_QUOTE.length;
let timerToast = null;
let aksiUndoAktif = null;

function tampilkanQuote() {
  const q = DAFTAR_QUOTE[indexQuote];
  teksQuoteEl.textContent = '"' + q.teks + '"';
  penulisQuoteEl.textContent = "— " + q.penulis;
}

tombolGantiQuote.addEventListener("click", function () {
  indexQuote = (indexQuote + 1) % DAFTAR_QUOTE.length;
  tampilkanQuote();
});

function perbaruiSapaan(sisaTugas, totalTugas) {
  const jam = new Date().getHours();
  let salam = "Selamat malam";
  if (jam >= 4 && jam < 11) salam = "Selamat pagi";
  else if (jam >= 11 && jam < 15) salam = "Selamat siang";
  else if (jam >= 15 && jam < 18) salam = "Selamat sore";

  sapaanWaktuEl.textContent = salam + ", Aldo • Ruang Kendali Harian";

  if (totalTugas === 0) {
    statusHarianEl.textContent =
      "Belum ada tugas tercatat. Mulai tulis 1 hal kecil yang ingin kamu selesaikan hari ini ya.";
  } else if (sisaTugas === 0) {
    statusHarianEl.textContent =
      "Keren banget Aldo! Semua tugas hari ini sudah beres. Istirahat & nikmati waktumu dengan tenang.";
  } else {
    statusHarianEl.textContent =
      "Masih ada " +
      sisaTugas +
      " tugas lagi. Pelan-pelan aja ya, satu per satu pasti beres — jangan lupa istirahat!";
  }
}

function tampilkanToast(pesan, aksiUndo) {
  toastPesan.textContent = pesan;
  aksiUndoAktif = aksiUndo || null;
  toastUndo.classList.toggle("hidden", !aksiUndoAktif);
  toastNotif.classList.remove("hidden");

  if (timerToast) clearTimeout(timerToast);
  timerToast = setTimeout(function () {
    toastNotif.classList.add("hidden");
    aksiUndoAktif = null;
  }, 4500);
}

toastUndo.addEventListener("click", function () {
  if (aksiUndoAktif) {
    const fn = aksiUndoAktif;
    aksiUndoAktif = null;
    toastNotif.classList.add("hidden");
    fn();
  }
});

tampilkanQuote();

const inputTugas = document.getElementById("inputTugas");
const tombolTambah = document.getElementById("tombolTambah");
const daftarTugas = document.getElementById("daftarTugas");
const badgeJumlahTugas = document.getElementById("badgeJumlahTugas");
const ringkasanTugas = document.getElementById("ringkasanTugas");
const progressTugas = document.getElementById("progressTugas");

let tugas = JSON.parse(localStorage.getItem("tugas")) || [];
let pengaturan = JSON.parse(localStorage.getItem("pengaturan")) || {
  targetDarurat: 0,
  budgetBulanan: 0,
};

function sinkronKeServer() {
  if (!layarKunci.classList.contains("hidden")) return;
  fetch(API_BASE + "/api/data", {
    method: "POST",
    headers: apiHeaders(),
    body: JSON.stringify({
      tugas: tugas,
      transaksi: transaksi,
      pengaturan: pengaturan,
    }),
  }).catch(function () {
    // Jika server belum berjalan, data tetap aman di localStorage
  });
}

function simpan() {
  localStorage.setItem("tugas", JSON.stringify(tugas));
  sinkronKeServer();
}

function tampilkan() {
  daftarTugas.innerHTML = "";

  const total = tugas.length;
  const selesaiCount = tugas.filter(function (t) {
    return t.selesai;
  }).length;

  badgeJumlahTugas.textContent = total + " tugas";
  ringkasanTugas.textContent = selesaiCount + " / " + total;
  const persen = total === 0 ? 0 : Math.round((selesaiCount / total) * 100);
  progressTugas.style.width = persen + "%";
  perbaruiSapaan(total - selesaiCount, total);

  if (total === 0) {
    const kosong = document.createElement("li");
    kosong.className = "empty-state";
    kosong.textContent = "Belum ada tugas. Mulai tambahkan tugas pertamamu di atas.";
    daftarTugas.appendChild(kosong);
    return;
  }

  tugas.forEach(function (item) {
    const li = document.createElement("li");
    li.className = "item-row";

    const kiri = document.createElement("div");
    kiri.className = "tugas-left";

    const centang = document.createElement("input");
    centang.type = "checkbox";
    centang.checked = item.selesai;
    centang.addEventListener("change", function () {
      ubahStatus(item.id);
    });

    const teks = document.createElement("span");
    teks.className = "tugas-teks";
    teks.textContent = item.teks;
    if (item.selesai) teks.classList.add("selesai");

    const aksi = document.createElement("div");
    aksi.className = "tugas-actions";

    const tombolEdit = document.createElement("button");
    tombolEdit.className = "btn-edit";
    tombolEdit.textContent = "Edit";
    tombolEdit.addEventListener("click", function () {
      mulaiEditTugas(item, teks);
    });

    const hapus = document.createElement("button");
    hapus.className = "btn-hapus";
    hapus.textContent = "Hapus";
    hapus.addEventListener("click", function () {
      hapusTugas(item.id);
    });

    kiri.appendChild(centang);
    kiri.appendChild(teks);
    aksi.appendChild(tombolEdit);
    aksi.appendChild(hapus);
    li.appendChild(kiri);
    li.appendChild(aksi);
    daftarTugas.appendChild(li);
  });
}

function mulaiEditTugas(item, spanEl) {
  const inputEdit = document.createElement("input");
  inputEdit.type = "text";
  inputEdit.value = item.teks;
  inputEdit.className = "input-inline-edit";
  spanEl.replaceWith(inputEdit);
  inputEdit.focus();
  inputEdit.select();

  let selesaiEdit = false;
  function simpanEdit() {
    if (selesaiEdit) return;
    selesaiEdit = true;
    const baru = inputEdit.value.trim();
    if (baru && baru !== item.teks) {
      item.teks = baru;
      simpan();
      tampilkanToast("Tugas diperbarui.");
    }
    tampilkan();
  }

  inputEdit.addEventListener("blur", simpanEdit);
  inputEdit.addEventListener("keydown", function (e) {
    if (e.key === "Enter") simpanEdit();
    if (e.key === "Escape") {
      selesaiEdit = true;
      tampilkan();
    }
  });
}

function tambahTugas() {
  const teks = inputTugas.value.trim();
  if (teks === "") return;

  tugas.push({
    id: Date.now(),
    teks: teks,
    selesai: false,
  });
  inputTugas.value = "";
  simpan();
  tampilkan();
  tampilkanToast("Tugas ditambahkan.");
}

function ubahStatus(id) {
  const item = tugas.find(function (t) {
    return t.id === id;
  });
  item.selesai = !item.selesai;
  simpan();
  tampilkan();

  if (item.selesai && tugas.length > 0 && tugas.every(function (t) { return t.selesai; })) {
    kartuProgres.classList.remove("kpi-celebrate");
    void kartuProgres.offsetWidth;
    kartuProgres.classList.add("kpi-celebrate");
    tampilkanToast("Mantap! Semua tugas hari ini sudah beres!");
  }
}

function hapusTugas(id) {
  const index = tugas.findIndex(function (t) {
    return t.id === id;
  });
  if (index === -1) return;
  const terhapus = tugas[index];

  tugas.splice(index, 1);
  simpan();
  tampilkan();

  tampilkanToast('Tugas "' + terhapus.teks + '" dihapus.', function () {
    tugas.splice(index, 0, terhapus);
    simpan();
    tampilkan();
  });
}

tombolTambah.addEventListener("click", tambahTugas);
inputTugas.addEventListener("keydown", function (e) {
  if (e.key === "Enter") tambahTugas();
});
tampilkan();

// --- Tahap 2: Tracker Keuangan (3 Kantong + Pindah Kantong) ---
const tipeTransaksi = document.getElementById("tipeTransaksi");
const jumlahTransaksi = document.getElementById("jumlahTransaksi");
const kantongTransaksi = document.getElementById("kantongTransaksi");
const kategoriTransaksi = document.getElementById("kategoriTransaksi");
const dariKantong = document.getElementById("dariKantong");
const keKantong = document.getElementById("keKantong");
const rowNormal = document.getElementById("rowNormal");
const rowTransfer = document.getElementById("rowTransfer");
const catatanTransaksi = document.getElementById("catatanTransaksi");
const tombolTambahTransaksi = document.getElementById("tombolTambahTransaksi");
const daftarTransaksi = document.getElementById("daftarTransaksi");
const badgeJumlahTransaksi = document.getElementById("badgeJumlahTransaksi");
const totalMasukEl = document.getElementById("totalMasuk");
const totalKeluarEl = document.getElementById("totalKeluar");
const totalSaldoEl = document.getElementById("totalSaldo");
const saldoHarianEl = document.getElementById("saldoHarian");
const saldoDaruratEl = document.getElementById("saldoDarurat");
const saldoInvestasiEl = document.getElementById("saldoInvestasi");
const progressDaruratEl = document.getElementById("progressDarurat");
const teksTargetDaruratEl = document.getElementById("teksTargetDarurat");
const progressBudgetEl = document.getElementById("progressBudget");
const teksBudgetEl = document.getElementById("teksBudget");
const filterBulanEl = document.getElementById("filterBulan");

const grafikDonatEl = document.getElementById("grafikDonat");
const totalDonatEl = document.getElementById("totalDonat");
const daftarKategoriEl = document.getElementById("daftarKategori");
const subJudulKategoriEl = document.getElementById("subJudulKategori");
const inputTargetDarurat = document.getElementById("inputTargetDarurat");
const inputBudgetBulanan = document.getElementById("inputBudgetBulanan");
const tombolSimpanTarget = document.getElementById("tombolSimpanTarget");
const tombolExportCSV = document.getElementById("tombolExportCSV");
const tombolBackupJSON = document.getElementById("tombolBackupJSON");
const tombolRestoreJSON = document.getElementById("tombolRestoreJSON");
const inputRestoreFile = document.getElementById("inputRestoreFile");

const WARNA_KATEGORI = {
  Makan: "#122922",
  Transport: "#2a6f5b",
  Belanja: "#d9822b",
  Tagihan: "#c44536",
  Gaji: "#16794f",
  Lainnya: "#6b7a73",
};

const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function kunciBulanSekarang() {
  const now = new Date();
  const bulan = String(now.getMonth() + 1).padStart(2, "0");
  return now.getFullYear() + "-" + bulan;
}

function ambilKunciBulan(item) {
  if (item.bulan) return item.bulan;
  if (item.tanggal && item.tanggal.includes("/")) {
    const parts = item.tanggal.split("/");
    if (parts.length === 3) {
      const m = parts[1].padStart(2, "0");
      const y = parts[2];
      return y + "-" + m;
    }
  }
  const d = new Date(item.id || Date.now());
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function formatNamaBulan(kunci) {
  if (kunci === "Semua") return "Semua Bulan";
  const parts = kunci.split("-");
  const idx = Number(parts[1]) - 1;
  return (NAMA_BULAN[idx] || parts[1]) + " " + parts[0];
}

let transaksi = JSON.parse(localStorage.getItem("transaksi")) || [];
let filterKantongAktif = "Semua";
let filterBulanAktif = kunciBulanSekarang();

function perbaruiOpsiBulan() {
  const setBulan = new Set([kunciBulanSekarang()]);
  transaksi.forEach(function (item) {
    setBulan.add(ambilKunciBulan(item));
  });

  const daftarBulan = Array.from(setBulan).sort().reverse();
  if (filterBulanAktif !== "Semua" && !setBulan.has(filterBulanAktif)) {
    filterBulanAktif = kunciBulanSekarang();
  }

  filterBulanEl.innerHTML = "";
  daftarBulan.forEach(function (kunci) {
    const opt = document.createElement("option");
    opt.value = kunci;
    opt.textContent = formatNamaBulan(kunci);
    filterBulanEl.appendChild(opt);
  });

  const optSemua = document.createElement("option");
  optSemua.value = "Semua";
  optSemua.textContent = "Semua Bulan";
  filterBulanEl.appendChild(optSemua);

  filterBulanEl.value = filterBulanAktif;
}

filterBulanEl.addEventListener("change", function () {
  filterBulanAktif = filterBulanEl.value;
  tampilkanTransaksi();
});

function perbaruiFormKeuangan() {
  const isTransfer = tipeTransaksi.value === "transfer";
  rowNormal.classList.toggle("hidden", isTransfer);
  rowTransfer.classList.toggle("hidden", !isTransfer);
}

tipeTransaksi.addEventListener("change", perbaruiFormKeuangan);

function simpanTransaksi() {
  localStorage.setItem("transaksi", JSON.stringify(transaksi));
  sinkronKeServer();
}

function formatRupiah(angka) {
  const negatif = angka < 0 ? "-" : "";
  return negatif + "Rp " + Math.abs(angka).toLocaleString("id-ID");
}

function hitungSaldoKantong() {
  const saldo = {
    Harian: 0,
    "Dana Darurat": 0,
    Investasi: 0,
  };
  let totalMasuk = 0;
  let totalKeluar = 0;

  transaksi.forEach(function (item) {
    if (item.tipe === "transfer") {
      const dari = item.dari || "Harian";
      const ke = item.ke || "Dana Darurat";
      if (saldo[dari] !== undefined) saldo[dari] -= item.jumlah;
      if (saldo[ke] !== undefined) saldo[ke] += item.jumlah;
    } else {
      const kantong = item.kantong || "Harian";
      if (item.tipe === "masuk") {
        totalMasuk += item.jumlah;
        if (saldo[kantong] !== undefined) saldo[kantong] += item.jumlah;
      } else {
        totalKeluar += item.jumlah;
        if (saldo[kantong] !== undefined) saldo[kantong] -= item.jumlah;
      }
    }
  });

  return {
    saldo: saldo,
    totalMasuk: totalMasuk,
    totalKeluar: totalKeluar,
    totalAset: saldo.Harian + saldo["Dana Darurat"] + saldo.Investasi,
  };
}

function tampilkanTransaksi() {
  perbaruiOpsiBulan();
  daftarTransaksi.innerHTML = "";

  // Saldo kantong & total aset selalu akumulatif dari seluruh waktu
  const ringkas = hitungSaldoKantong();
  totalSaldoEl.textContent = formatRupiah(ringkas.totalAset);
  saldoHarianEl.textContent = formatRupiah(ringkas.saldo.Harian);
  saldoDaruratEl.textContent = formatRupiah(ringkas.saldo["Dana Darurat"]);
  saldoInvestasiEl.textContent = formatRupiah(ringkas.saldo.Investasi);

  // Filter berdasarkan bulan yang dipilih
  const transaksiBulan = transaksi.filter(function (item) {
    if (filterBulanAktif === "Semua") return true;
    return ambilKunciBulan(item) === filterBulanAktif;
  });

  // Masuk & Keluar mengikuti bulan yang dipilih
  let masukBulan = 0;
  let keluarBulan = 0;
  transaksiBulan.forEach(function (item) {
    if (item.tipe === "masuk") masukBulan += item.jumlah;
    else if (item.tipe === "keluar") keluarBulan += item.jumlah;
  });

  totalMasukEl.textContent = formatRupiah(masukBulan);
  totalKeluarEl.textContent = formatRupiah(keluarBulan);

  // Perbarui progress Target Dana Darurat
  const targetDarurat = Number(pengaturan.targetDarurat) || 0;
  if (targetDarurat > 0) {
    const persenDarurat = Math.min(
      100,
      Math.max(0, Math.round((ringkas.saldo["Dana Darurat"] / targetDarurat) * 100))
    );
    progressDaruratEl.style.width = persenDarurat + "%";
    teksTargetDaruratEl.textContent =
      persenDarurat + "% dari " + formatRupiah(targetDarurat);
  } else {
    progressDaruratEl.style.width = "0%";
    teksTargetDaruratEl.textContent = "Target: belum diatur";
  }

  // Perbarui progress Batas Budget Bulanan
  const budgetBulanan = Number(pengaturan.budgetBulanan) || 0;
  progressBudgetEl.classList.remove("budget-aman", "budget-waspada", "budget-lebih");
  if (budgetBulanan > 0) {
    const persenBudget = Math.round((keluarBulan / budgetBulanan) * 100);
    progressBudgetEl.style.width = Math.min(100, Math.max(0, persenBudget)) + "%";
    if (persenBudget >= 100) {
      progressBudgetEl.classList.add("budget-lebih");
    } else if (persenBudget >= 80) {
      progressBudgetEl.classList.add("budget-waspada");
    } else {
      progressBudgetEl.classList.add("budget-aman");
    }
    teksBudgetEl.textContent =
      formatRupiah(keluarBulan) +
      " / " +
      formatRupiah(budgetBulanan) +
      " (" +
      persenBudget +
      "%)";
  } else {
    progressBudgetEl.style.width = "0%";
    teksBudgetEl.textContent = "Belum diatur";
  }

  // Render Grafik Donat & Ringkasan per Kategori
  tampilkanAnalisisKategori(transaksiBulan, keluarBulan);

  const daftarTampil = transaksiBulan.filter(function (item) {
    if (filterKantongAktif === "Semua") return true;
    if (item.tipe === "transfer") {
      return item.dari === filterKantongAktif || item.ke === filterKantongAktif;
    }
    return (item.kantong || "Harian") === filterKantongAktif;
  });

  badgeJumlahTransaksi.textContent = daftarTampil.length + " transaksi";

  if (daftarTampil.length === 0) {
    const kosong = document.createElement("li");
    kosong.className = "empty-state";
    kosong.textContent =
      "Belum ada transaksi di " +
      formatNamaBulan(filterBulanAktif) +
      (filterKantongAktif === "Semua" ? "." : " (" + filterKantongAktif + ").");
    daftarTransaksi.appendChild(kosong);
    return;
  }

  daftarTampil
    .slice()
    .reverse()
    .forEach(function (item) {
      const li = document.createElement("li");
      li.className = "item-row";

      const info = document.createElement("div");
      info.className = "tx-info";

      const top = document.createElement("div");
      top.className = "tx-top";

      const kat = document.createElement("span");
      kat.className = "tx-kat";

      const badgeKantong = document.createElement("span");
      badgeKantong.className = "tx-kantong";

      if (item.tipe === "transfer") {
        kat.textContent = "Pindah Kantong";
        badgeKantong.textContent = (item.dari || "Harian") + " → " + (item.ke || "Dana Darurat");
      } else {
        kat.textContent = item.kategori;
        badgeKantong.textContent = item.kantong || "Harian";
      }

      const catatan = document.createElement("span");
      catatan.className = "tx-catatan";
      catatan.textContent = item.catatan || kat.textContent;

      const tanggal = document.createElement("span");
      tanggal.className = "tx-tanggal";
      tanggal.textContent = item.tanggal;

      top.appendChild(kat);
      top.appendChild(badgeKantong);
      top.appendChild(catatan);
      info.appendChild(top);
      info.appendChild(tanggal);

      const kanan = document.createElement("div");
      kanan.className = "tx-right";

      const nominal = document.createElement("span");
      nominal.className = "tx-nominal " + item.tipe;
      const tanda =
        item.tipe === "masuk" ? "+" : item.tipe === "keluar" ? "-" : "⇄ ";
      nominal.textContent = tanda + formatRupiah(item.jumlah);

      const hapus = document.createElement("button");
      hapus.className = "btn-hapus";
      hapus.textContent = "Hapus";
      hapus.addEventListener("click", function () {
        hapusTransaksi(item.id);
      });

      kanan.appendChild(nominal);
      kanan.appendChild(hapus);

      li.appendChild(info);
      li.appendChild(kanan);
      daftarTransaksi.appendChild(li);
    });
}

function tambahTransaksi() {
  const jumlah = Number(jumlahTransaksi.value);
  if (!jumlah || jumlah <= 0) return;

  const tipe = tipeTransaksi.value;
  if (tipe === "transfer") {
    if (dariKantong.value === keKantong.value) {
      alert("Kantong asal dan tujuan tidak boleh sama.");
      return;
    }
    transaksi.push({
      id: Date.now(),
      tipe: "transfer",
      jumlah: jumlah,
      kategori: "Pindah Kantong",
      dari: dariKantong.value,
      ke: keKantong.value,
      catatan:
        catatanTransaksi.value.trim() ||
        "Pindah ke " + keKantong.value,
      tanggal: new Date().toLocaleDateString("id-ID"),
      bulan: kunciBulanSekarang(),
    });
  } else {
    transaksi.push({
      id: Date.now(),
      tipe: tipe,
      jumlah: jumlah,
      kategori: kategoriTransaksi.value,
      kantong: kantongTransaksi.value,
      catatan: catatanTransaksi.value.trim(),
      tanggal: new Date().toLocaleDateString("id-ID"),
      bulan: kunciBulanSekarang(),
    });
  }

  jumlahTransaksi.value = "";
  catatanTransaksi.value = "";
  simpanTransaksi();
  tampilkanTransaksi();
  tampilkanToast(
    tipe === "transfer" ? "Pindah kantong berhasil dicatat." : "Transaksi berhasil disimpan."
  );
}

function hapusTransaksi(id) {
  const index = transaksi.findIndex(function (t) {
    return t.id === id;
  });
  if (index === -1) return;
  const terhapus = transaksi[index];

  transaksi.splice(index, 1);
  simpanTransaksi();
  tampilkanTransaksi();

  tampilkanToast("Transaksi dihapus.", function () {
    transaksi.splice(index, 0, terhapus);
    simpanTransaksi();
    tampilkanTransaksi();
  });
}

tombolTambahTransaksi.addEventListener("click", tambahTransaksi);
catatanTransaksi.addEventListener("keydown", function (e) {
  if (e.key === "Enter") tambahTransaksi();
});

document.querySelectorAll("#filterKantong [data-filter]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    filterKantongAktif = btn.getAttribute("data-filter");
    document
      .querySelectorAll("#filterKantong [data-filter]")
      .forEach(function (el) {
        el.classList.remove("chip-active");
      });
    btn.classList.add("chip-active");
    tampilkanTransaksi();
  });
});

function tampilkanAnalisisKategori(transaksiBulan, totalKeluarBulan) {
  subJudulKategoriEl.textContent =
    "Pengeluaran pada " + formatNamaBulan(filterBulanAktif) + ".";
  totalDonatEl.textContent = formatRupiah(totalKeluarBulan);
  daftarKategoriEl.innerHTML = "";

  const perKategori = {};
  transaksiBulan.forEach(function (item) {
    if (item.tipe === "keluar") {
      const k = item.kategori || "Lainnya";
      perKategori[k] = (perKategori[k] || 0) + item.jumlah;
    }
  });

  const entri = Object.entries(perKategori).sort(function (a, b) {
    return b[1] - a[1];
  });

  if (entri.length === 0 || totalKeluarBulan <= 0) {
    grafikDonatEl.style.background = "conic-gradient(var(--garis) 0% 100%)";
    const li = document.createElement("li");
    li.className = "empty-state";
    li.textContent = "Belum ada pengeluaran pada periode ini.";
    daftarKategoriEl.appendChild(li);
    return;
  }

  let posisi = 0;
  const segmen = [];

  entri.forEach(function (pair) {
    const nama = pair[0];
    const jumlah = pair[1];
    const persen = (jumlah / totalKeluarBulan) * 100;
    const warna = WARNA_KATEGORI[nama] || "#4c6b5e";
    segmen.push(warna + " " + posisi.toFixed(2) + "% " + (posisi + persen).toFixed(2) + "%");
    posisi += persen;

    const li = document.createElement("li");
    li.className = "legend-item";

    const kiri = document.createElement("div");
    kiri.className = "legend-left";

    const dot = document.createElement("span");
    dot.className = "legend-dot";
    dot.style.background = warna;

    const label = document.createElement("span");
    label.textContent = nama + " (" + Math.round(persen) + "%)";

    const val = document.createElement("span");
    val.className = "legend-val";
    val.textContent = formatRupiah(jumlah);

    kiri.appendChild(dot);
    kiri.appendChild(label);
    li.appendChild(kiri);
    li.appendChild(val);
    daftarKategoriEl.appendChild(li);
  });

  grafikDonatEl.style.background = "conic-gradient(" + segmen.join(", ") + ")";
}

function isiFormPengaturan() {
  inputTargetDarurat.value = pengaturan.targetDarurat || "";
  inputBudgetBulanan.value = pengaturan.budgetBulanan || "";
}

tombolSimpanTarget.addEventListener("click", function () {
  pengaturan = {
    targetDarurat: Math.max(0, Number(inputTargetDarurat.value) || 0),
    budgetBulanan: Math.max(0, Number(inputBudgetBulanan.value) || 0),
  };
  localStorage.setItem("pengaturan", JSON.stringify(pengaturan));
  sinkronKeServer();
  tampilkanTransaksi();
  tampilkanToast("Target Dana Darurat & Budget Bulanan disimpan.");
});

// Export CSV untuk Excel / Google Sheets
tombolExportCSV.addEventListener("click", function () {
  const header = ["Tanggal", "Bulan", "Tipe", "Kantong/Dari", "Ke", "Kategori", "Jumlah", "Catatan"];
  const baris = [header.join(",")];

  transaksi.forEach(function (t) {
    const aman = function (v) {
      return '"' + String(v || "").replace(/"/g, '""') + '"';
    };
    const dari = t.tipe === "transfer" ? t.dari || "Harian" : t.kantong || "Harian";
    const ke = t.tipe === "transfer" ? t.ke || "Dana Darurat" : "";
    baris.push(
      [
        aman(t.tanggal),
        aman(ambilKunciBulan(t)),
        aman(t.tipe),
        aman(dari),
        aman(ke),
        aman(t.kategori),
        t.jumlah,
        aman(t.catatan),
      ].join(",")
    );
  });

  const blob = new Blob(["\uFEFF" + baris.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tracker-keuangan-" + kunciBulanSekarang() + ".csv";
  a.click();
  URL.revokeObjectURL(url);
  tampilkanToast("File Excel (CSV) berhasil diunduh.");
});

// Backup JSON lengkap
tombolBackupJSON.addEventListener("click", function () {
  const payload = {
    dieksportPada: new Date().toISOString(),
    tugas: tugas,
    transaksi: transaksi,
    pengaturan: pengaturan,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tracker-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  URL.revokeObjectURL(url);
  tampilkanToast("Backup JSON berhasil diunduh.");
});

// Restore dari file JSON
tombolRestoreJSON.addEventListener("click", function () {
  inputRestoreFile.click();
});

inputRestoreFile.addEventListener("change", function (e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (ev) {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!Array.isArray(parsed.tugas) || !Array.isArray(parsed.transaksi)) {
        tampilkanToast("Format file backup tidak valid.");
        return;
      }
      tugas = parsed.tugas;
      transaksi = parsed.transaksi;
      if (parsed.pengaturan) pengaturan = parsed.pengaturan;
      localStorage.setItem("tugas", JSON.stringify(tugas));
      localStorage.setItem("transaksi", JSON.stringify(transaksi));
      localStorage.setItem("pengaturan", JSON.stringify(pengaturan));
      sinkronKeServer();
      isiFormPengaturan();
      tampilkan();
      tampilkanTransaksi();
      tampilkanToast("Data berhasil dipulihkan dari backup!");
    } catch (err) {
      tampilkanToast("Gagal membaca file backup JSON.");
    } finally {
      inputRestoreFile.value = "";
    }
  };
  reader.readAsText(file);
});

isiFormPengaturan();
perbaruiFormKeuangan();
tampilkanTransaksi();

// --- Tahap 3: Asisten AI (via server.py -> Ollama) ---
const inputCatatAI = document.getElementById("inputCatatAI");
const tombolCatatAI = document.getElementById("tombolCatatAI");
const statusCatatAI = document.getElementById("statusCatatAI");

const inputTanyaAI = document.getElementById("inputTanyaAI");
const tombolTanyaAI = document.getElementById("tombolTanyaAI");
const tombolRingkasanAI = document.getElementById("tombolRingkasanAI");
const jawabanAI = document.getElementById("jawabanAI");

let gayaAI = localStorage.getItem("gayaAI") || "santai";

function perbaruiTombolGayaAI() {
  document.querySelectorAll("#pilihGayaAI [data-gaya]").forEach(function (btn) {
    btn.classList.toggle("chip-active", btn.getAttribute("data-gaya") === gayaAI);
  });
}

document.querySelectorAll("#pilihGayaAI [data-gaya]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    gayaAI = btn.getAttribute("data-gaya");
    localStorage.setItem("gayaAI", gayaAI);
    perbaruiTombolGayaAI();
    tampilkanToast("Gaya asisten AI diubah ke: " + btn.textContent);
  });
});
perbaruiTombolGayaAI();

async function catatDenganAI() {
  const teks = inputCatatAI.value.trim();
  if (teks === "" || tombolCatatAI.disabled) return;

  statusCatatAI.innerHTML =
    '<span class="loading-inline"><span class="spinner"></span>Nadia sedang mencatat transaksimu...</span>';
  tombolCatatAI.disabled = true;
  tombolCatatAI.textContent = "Memproses...";

  try {
    const res = await fetch(API_BASE + "/api/catat", {
      method: "POST",
      headers: apiHeaders(),
      body: JSON.stringify({ teks: teks }),
    });
    const rawText = await res.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      statusCatatAI.textContent = "Error server (" + res.status + "): " + rawText.slice(0, 120);
      return;
    }

    if (!res.ok) {
      statusCatatAI.textContent = "Error: " + (data.error || "Gagal memproses.");
      return;
    }

    if (!data.valid) {
      statusCatatAI.textContent = data.pesan;
      return;
    }

    if (data.tipe === "transfer") {
      transaksi.push({
        id: Date.now(),
        tipe: "transfer",
        jumlah: data.jumlah,
        kategori: "Pindah Kantong",
        dari: data.dari || "Harian",
        ke: data.ke || "Dana Darurat",
        catatan: data.catatan,
        tanggal: new Date().toLocaleDateString("id-ID"),
        bulan: kunciBulanSekarang(),
      });
      simpanTransaksi();
      tampilkanTransaksi();

      statusCatatAI.textContent =
        "Pindah Kantong: " +
        (data.dari || "Harian") +
        " → " +
        (data.ke || "Dana Darurat") +
        " (" +
        formatRupiah(data.jumlah) +
        ") - " +
        data.catatan;
    } else {
      transaksi.push({
        id: Date.now(),
        tipe: data.tipe,
        jumlah: data.jumlah,
        kategori: data.kategori,
        kantong: data.kantong || "Harian",
        catatan: data.catatan,
        tanggal: new Date().toLocaleDateString("id-ID"),
        bulan: kunciBulanSekarang(),
      });
      simpanTransaksi();
      tampilkanTransaksi();

      const tanda = data.tipe === "masuk" ? "+" : "-";
      statusCatatAI.textContent =
        "Tercatat: [" +
        data.kategori +
        " • " +
        (data.kantong || "Harian") +
        "] " +
        tanda +
        formatRupiah(data.jumlah) +
        " - " +
        data.catatan;
    }
    inputCatatAI.value = "";
  } catch (err) {
    statusCatatAI.textContent =
      "Gagal terhubung ke Cloudflare Worker: " + (err && err.message ? err.message : err);
  } finally {
    tombolCatatAI.disabled = false;
    tombolCatatAI.textContent = "Catat";
  }
}

async function tanyaAI(pertanyaanCustom) {
  const pertanyaan =
    typeof pertanyaanCustom === "string"
      ? pertanyaanCustom
      : inputTanyaAI.value.trim();
  if (pertanyaan === "" || tombolTanyaAI.disabled) return;

  const semuaChipTanya = document.querySelectorAll("[data-tanya]");
  jawabanAI.innerHTML =
    '<span class="loading-inline"><span class="spinner"></span>Nadia sedang menyiapkan jawaban...</span>';
  tombolTanyaAI.disabled = true;
  tombolTanyaAI.textContent = "Mengetik...";
  tombolRingkasanAI.disabled = true;
  semuaChipTanya.forEach(function (c) {
    c.disabled = true;
  });

  try {
    const res = await fetch(API_BASE + "/api/tanya", {
      method: "POST",
      headers: apiHeaders(),
      body: JSON.stringify({
        pertanyaan: pertanyaan,
        tugas: tugas,
        transaksi: transaksi,
        gaya: gayaAI,
      }),
    });
    const rawText = await res.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      jawabanAI.textContent = "Error server (" + res.status + "): " + rawText.slice(0, 120);
      return;
    }

    if (!res.ok) {
      jawabanAI.textContent = "Error: " + (data.error || "Gagal memproses.");
      return;
    }

    jawabanAI.textContent = data.jawaban;
    if (typeof pertanyaanCustom !== "string") {
      inputTanyaAI.value = "";
    }
  } catch (err) {
    jawabanAI.textContent =
      "Gagal terhubung ke Cloudflare Worker: " + (err && err.message ? err.message : err);
  } finally {
    tombolTanyaAI.disabled = false;
    tombolTanyaAI.textContent = "Tanya";
    tombolRingkasanAI.disabled = false;
    document.querySelectorAll("[data-tanya]").forEach(function (c) {
      c.disabled = false;
    });
  }
}

tombolCatatAI.addEventListener("click", catatDenganAI);
inputCatatAI.addEventListener("keydown", function (e) {
  if (e.key === "Enter") catatDenganAI();
});

tombolTanyaAI.addEventListener("click", function () {
  tanyaAI();
});
inputTanyaAI.addEventListener("keydown", function (e) {
  if (e.key === "Enter") tanyaAI();
});

tombolRingkasanAI.addEventListener("click", function () {
  tanyaAI("Buat ringkasan singkat kondisi tugas dan keuangan saya saat ini.");
});

// Chip cepat untuk mengisi contoh & pertanyaan
document.querySelectorAll("[data-fill-catat]").forEach(function (chip) {
  chip.addEventListener("click", function () {
    inputCatatAI.value = chip.getAttribute("data-fill-catat");
    inputCatatAI.focus();
  });
});

document.querySelectorAll("[data-tanya]").forEach(function (chip) {
  chip.addEventListener("click", function () {
    tanyaAI(chip.getAttribute("data-tanya"));
  });
});

// Sinkronisasi awal dengan database D1 di Cloudflare
async function muatDariServer() {
  try {
    const res = await fetch(API_BASE + "/api/data", {
      headers: apiHeaders(),
    });
    if (res.status === 401) {
      layarKunci.classList.remove("hidden");
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    tugas = data.tugas || [];
    transaksi = data.transaksi || [];
    if (data.pengaturan) {
      pengaturan = data.pengaturan;
      localStorage.setItem("pengaturan", JSON.stringify(pengaturan));
      isiFormPengaturan();
    }
    localStorage.setItem("tugas", JSON.stringify(tugas));
    localStorage.setItem("transaksi", JSON.stringify(transaksi));
    tampilkan();
    tampilkanTransaksi();
  } catch (err) {
    // Tetap pakai data localStorage jika offline
  }
}

if (adminPin) {
  verifikasiPin(adminPin, true);
} else {
  // Cek apakah ADMIN_PIN diaktifkan di server
  verifikasiPin("", true);
}
