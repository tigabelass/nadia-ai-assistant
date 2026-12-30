"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard,
  CheckSquare,
  Wallet,
  Sparkles,
  Lock,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  ShieldCheck,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  RefreshCw,
  Download,
  Upload,
  FileSpreadsheet,
  Quote,
  Flame,
  Trophy,
  Swords,
  Loader2,
  BookOpen,
  Brain,
  HeartPulse,
  Footprints,
  Moon,
  Watch,
} from "lucide-react";
import LockScreen from "../components/LockScreen";
import DonutChart from "../components/DonutChart";
import NadiaChat from "../components/NadiaChat";
import NadiaVtuberStage from "../components/NadiaVtuberStage";
import NadiaLobby from "../components/NadiaLobby";
import ConfettiBurst from "../components/ConfettiBurst";
import FocusTimer from "../components/FocusTimer";
import WatchTelemetry from "../components/WatchTelemetry";
import GoalsSchedulePanel from "../components/GoalsSchedulePanel";
import QuickCommandBar from "../components/QuickCommandBar";

// Gunakan same-origin proxy Vercel (/api/* -> Cloudflare Workers)
// agar bebas blokir DNS ISP Indonesia terhadap *.workers.dev & tanpa CORS preflight
const API_BASE = "";

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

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
    teks: "Mengelola uang dengan baik bukan soal seberapa pintar kamu, tapi soal perilakumu.",
    penulis: "Morgan Housel",
  },
  {
    teks: "Keberhasilan milik mereka yang senantiasa berusaha.",
    penulis: "B.J. Habibie",
  },
  {
    teks: "Waspadalah terhadap pengeluaran kecil; kebocoran kecil bisa menenggelamkan kapal besar.",
    penulis: "Benjamin Franklin",
  },
  {
    teks: "Disiplin adalah memilih antara apa yang kamu inginkan sekarang dan apa yang paling kamu inginkan nanti.",
    penulis: "Abraham Lincoln",
  },
];

function kunciBulanSekarang() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function ambilKunciBulan(item) {
  if (item.bulan) return item.bulan;
  if (item.tanggal && item.tanggal.includes("/")) {
    const p = item.tanggal.split("/");
    if (p.length === 3) return `${p[2]}-${p[1].padStart(2, "0")}`;
  }
  const d = new Date(item.id || Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatNamaBulan(kunci) {
  if (kunci === "Semua") return "Semua Bulan";
  const [y, m] = kunci.split("-");
  return `${NAMA_BULAN[Number(m) - 1] || m} ${y}`;
}

function formatRupiah(angka) {
  const negatif = angka < 0 ? "-" : "";
  return negatif + "Rp " + Math.abs(Math.round(angka || 0)).toLocaleString("id-ID");
}

function gelarLevel(level) {
  if (level <= 1) return "Pemula Rapi";
  if (level === 2) return "Pejuang Harian";
  if (level === 3) return "Pengatur Cashflow";
  if (level === 4) return "Penjaga Darurat";
  if (level === 5) return "Investor Muda";
  return "Sultan Disiplin";
}

function tanggalLokalISO(offsetHari = 0) {
  const d = new Date(Date.now() + offsetHari * 86400 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function hitungStreakBaru(prev, bonusXp) {
  const s = { ...(prev || { hari: 0, terakhir: "", xp: 0, terbaik: 0 }) };
  const hariIni = tanggalLokalISO(0);
  const kemarin = tanggalLokalISO(-1);
  if (s.terakhir !== hariIni) {
    s.hari = s.terakhir === kemarin ? (s.hari || 0) + 1 : 1;
    s.terakhir = hariIni;
    s.terbaik = Math.max(s.terbaik || 0, s.hari);
  }
  s.xp = (s.xp || 0) + bonusXp;
  return s;
}

export default function DashboardPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [adminPin, setAdminPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinLoading, setPinLoading] = useState(false);
  const [tabAktif, setTabAktif] = useState("overview");
  const [modeTampilan, setModeTampilan] = useState("lobby");
  const [lobbyPanel, setLobbyPanel] = useState(null);
  const [isDesktop, setIsDesktop] = useState(null);

  // Data utama
  const [tugas, setTugas] = useState([]);
  const [transaksi, setTransaksi] = useState([]);
  const [streak, setStreak] = useState({ hari: 0, terakhir: "", xp: 0, terbaik: 0 });
  const [quest, setQuest] = useState(null);
  const [skills, setSkills] = useState({});
  const [jurnal, setJurnal] = useState([]);
  const [memori, setMemori] = useState([]);
  const [refleksi, setRefleksi] = useState([]);
  const [kesehatan, setKesehatan] = useState(null);
  const [tujuan, setTujuan] = useState([]);
  const [jadwal, setJadwal] = useState([]);
  const [tema, setTema] = useState("light");
  const [jamSekarang, setJamSekarang] = useState("");
  const [celebration, setCelebration] = useState(null);
  const celebrationTimer = useRef(null);
  const [vtuberSpeech, setVtuberSpeech] = useState(null);
  const [chatMoodOverride, setChatMoodOverride] = useState(null);
  const chatMoodTimer = useRef(null);

  function triggerChatMood(nextMood) {
    setChatMoodOverride(nextMood);
    if (chatMoodTimer.current) clearTimeout(chatMoodTimer.current);
    if (nextMood && nextMood !== "mikir") {
      chatMoodTimer.current = setTimeout(() => setChatMoodOverride(null), 12000);
    }
  }
  const [inputJurnal, setInputJurnal] = useState("");
  const [inputMemori, setInputMemori] = useState("");
  const [loadingQuest, setLoadingQuest] = useState(false);
  const [pengaturan, setPengaturan] = useState({
    targetDarurat: 0,
    budgetBulanan: 0,
  });

  // Form Tugas
  const [inputTugas, setInputTugas] = useState("");
  const [inputDeadline, setInputDeadline] = useState("");
  const [editId, setEditId] = useState(null);
  const [editTeks, setEditTeks] = useState("");

  // Form Keuangan
  const [tipeTx, setTipeTx] = useState("keluar");
  const [jumlahTx, setJumlahTx] = useState("");
  const [kantongTx, setKantongTx] = useState("Harian");
  const [kategoriTx, setKategoriTx] = useState("Makan");
  const [dariKantong, setDariKantong] = useState("Harian");
  const [keKantong, setKeKantong] = useState("Dana Darurat");
  const [catatanTx, setCatatanTx] = useState("");

  // Filter
  const [filterKantong, setFilterKantong] = useState("Semua");
  const [filterBulan, setFilterBulan] = useState(kunciBulanSekarang());

  // Target & Budget form
  const [inputTarget, setInputTarget] = useState("");
  const [inputBudget, setInputBudget] = useState("");

  // Quote Mingguan Dinamis, Salam (client-only agar bebas hydration error di Vercel) & Toast
  const [quotesMingguan, setQuotesMingguan] = useState({
    edisi: "",
    diperbarui: "",
    sumber: "cadangan",
    daftar: [],
  });
  const [refreshingQuotes, setRefreshingQuotes] = useState(false);
  const [indexQuote, setIndexQuote] = useState(0);
  const [salam, setSalam] = useState("Halo");
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const restoreInputRef = useRef(null);

  function showToast(pesan, onUndo = null) {
    setToast({ pesan, onUndo });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }

  function rayakan(label = "+15 XP! 🔥") {
    setCelebration({ id: Date.now(), label });
    setVtuberSpeech({
      id: Date.now(),
      mood: "senang",
      nod: true,
      text: "Slay banget Aldo! XP kamu nambah lagi nih, semangat terus ya!",
    });
    if (celebrationTimer.current) clearTimeout(celebrationTimer.current);
    celebrationTimer.current = setTimeout(() => setCelebration(null), 1750);
  }

  function toggleTema() {
    setTema((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("nadiaTheme", next);
      } catch {}
      document.documentElement.dataset.theme = next;
      return next;
    });
  }

  function ubahModeTampilan(nextMode) {
    setModeTampilan(nextMode);
    setLobbyPanel(null);
    setVtuberSpeech(null);
    try {
      localStorage.setItem("nadiaViewMode", nextMode);
    } catch {}
    showToast(
      nextMode === "lobby"
        ? "Masuk Mode Lobby Nadia! Klik menu di bawah buat buka detail."
        : "Pindah ke Mode Klasik (Dashboard Lengkap)."
    );
  }

  // Partial update: hanya kirim field yang berubah supaya tidak menimpa data dari Telegram!
  async function sinkronServer(patch, pinOverride) {
    const pinDipakai = pinOverride ?? adminPin;
    try {
      await fetch(`${API_BASE}/api/data`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Pin": pinDipakai,
        },
        body: JSON.stringify(patch),
      });
    } catch {
      // Tetap aman di state lokal
    }
  }

  async function muatData(pinDipakai, diam = false) {
    if (!diam) setSyncing(true);
    try {
      const res = await fetch(`${API_BASE}/api/data`, {
        headers: { "X-Admin-Pin": pinDipakai },
      });
      if (!res.ok) return;
      const data = await res.json();
      setTugas(data.tugas || []);
      setTransaksi(data.transaksi || []);
      if (data.streak) setStreak(data.streak);
      setQuest(data.quest || null);
      setSkills(data.skills || {});
      setJurnal(data.jurnal || []);
      setMemori(data.memori || []);
      setRefleksi(data.refleksi || []);
      setKesehatan(data.kesehatan || null);
      setTujuan(Array.isArray(data.tujuan) ? data.tujuan : []);
      setJadwal(Array.isArray(data.jadwal) ? data.jadwal : []);
      if (data.quotes && Array.isArray(data.quotes.daftar) && data.quotes.daftar.length > 0) {
        setQuotesMingguan(data.quotes);
        setIndexQuote((prev) => prev % data.quotes.daftar.length);
      }
      const p = data.pengaturan || { targetDarurat: 0, budgetBulanan: 0 };
      setPengaturan(p);
      setInputTarget(p.targetDarurat ? String(p.targetDarurat) : "");
      setInputBudget(p.budgetBulanan ? String(p.budgetBulanan) : "");
    } finally {
      if (!diam) setSyncing(false);
    }
  }

  async function verifikasiPin(pinCoba, senyap = false) {
    setPinError("");
    setPinLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinCoba }),
      });
      if (res.ok) {
        setAdminPin(pinCoba);
        sessionStorage.setItem("adminPin", pinCoba);
        setUnlocked(true);
        await muatData(pinCoba);
      } else {
        sessionStorage.removeItem("adminPin");
        setUnlocked(false);
        if (!senyap) setPinError("PIN salah. Coba lagi.");
      }
    } catch {
      if (!senyap) setPinError("Gagal terhubung ke server Cloudflare.");
    } finally {
      setPinLoading(false);
    }
  }

  useEffect(() => {
    const now = new Date();
    const j = now.getHours();
    setSalam(
      j >= 4 && j < 11
        ? "Selamat pagi"
        : j < 15
          ? "Selamat siang"
          : j < 18
            ? "Selamat sore"
            : "Selamat malam"
    );
    setIndexQuote(now.getDate() % DAFTAR_QUOTE.length);

    try {
      const savedTheme = localStorage.getItem("nadiaTheme") || "light";
      setTema(savedTheme);
      document.documentElement.dataset.theme = savedTheme;
      const savedView = localStorage.getItem("nadiaViewMode");
      if (savedView === "klasik" || savedView === "lobby") {
        setModeTampilan(savedView);
      }
    } catch {}

    const mq = window.matchMedia("(min-width: 1024px)");
    const syncDesktop = () => setIsDesktop(mq.matches);
    syncDesktop();
    mq.addEventListener?.("change", syncDesktop);

    const updateJam = () => {
      const d = new Date();
      setJamSekarang(
        d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false })
      );
    };
    updateJam();
    const clockId = setInterval(updateJam, 30000);

    const saved = sessionStorage.getItem("adminPin") || "";
    verifikasiPin(saved, true);
    return () => {
      clearInterval(clockId);
      mq.removeEventListener?.("change", syncDesktop);
    };
  }, []);

  // Auto-sync data terbaru dari Cloudflare D1 tiap kali tab browser dibuka kembali
  useEffect(() => {
    if (!unlocked) return;
    function onFocus() {
      muatData(adminPin, true);
    }
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [unlocked, adminPin]);

  // Hitungan saldo & filter
  const ringkasan = useMemo(() => {
    const saldo = { Harian: 0, "Dana Darurat": 0, Investasi: 0 };
    for (const item of transaksi) {
      const jml = Number(item.jumlah) || 0;
      if (item.tipe === "transfer") {
        const d = item.dari || "Harian";
        const k = item.ke || "Dana Darurat";
        if (saldo[d] !== undefined) saldo[d] -= jml;
        if (saldo[k] !== undefined) saldo[k] += jml;
      } else {
        const k = item.kantong || "Harian";
        if (item.tipe === "masuk") {
          if (saldo[k] !== undefined) saldo[k] += jml;
        } else {
          if (saldo[k] !== undefined) saldo[k] -= jml;
        }
      }
    }
    return {
      saldo,
      totalAset: saldo.Harian + saldo["Dana Darurat"] + saldo.Investasi,
    };
  }, [transaksi]);

  const daftarBulan = useMemo(() => {
    const s = new Set([kunciBulanSekarang()]);
    transaksi.forEach((t) => s.add(ambilKunciBulan(t)));
    return Array.from(s).sort().reverse();
  }, [transaksi]);

  const transaksiBulan = useMemo(() => {
    return transaksi.filter((t) =>
      filterBulan === "Semua" ? true : ambilKunciBulan(t) === filterBulan
    );
  }, [transaksi, filterBulan]);

  const { masukBulan, keluarBulan } = useMemo(() => {
    let m = 0;
    let k = 0;
    for (const t of transaksiBulan) {
      if (t.tipe === "masuk") m += Number(t.jumlah) || 0;
      else if (t.tipe === "keluar") k += Number(t.jumlah) || 0;
    }
    return { masukBulan: m, keluarBulan: k };
  }, [transaksiBulan]);

  const daftarTransaksiTampil = useMemo(() => {
    return transaksiBulan
      .filter((item) => {
        if (filterKantong === "Semua") return true;
        if (item.tipe === "transfer") {
          return item.dari === filterKantong || item.ke === filterKantong;
        }
        return (item.kantong || "Harian") === filterKantong;
      })
      .slice()
      .reverse();
  }, [transaksiBulan, filterKantong]);

  async function mintaQuestBaru() {
    if (loadingQuest) return;
    setLoadingQuest(true);
    try {
      const res = await fetch(`${API_BASE}/api/quest`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Pin": adminPin,
        },
      });
      const data = await res.json();
      if (res.ok && data.quest) {
        setQuest(data.quest);
        showToast("Misi baru dari Nadia siap!");
      }
    } catch {
      showToast("Gagal membuat misi baru.");
    } finally {
      setLoadingQuest(false);
    }
  }

  async function klaimQuest() {
    if (loadingQuest || !quest || quest.selesai) return;
    setLoadingQuest(true);
    try {
      const res = await fetch(`${API_BASE}/api/quest/klaim`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Pin": adminPin,
        },
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setQuest(data.quest);
        if (data.streak) setStreak(data.streak);
        if (data.skills) setSkills(data.skills);
        rayakan(`+${data.quest.xp} XP • Quest Clear! ⚔️`);
        showToast(
          data.spesial ||
            `Misi selesai! +${data.quest.xp} XP ke skill ${data.quest.skill}!`
        );
      }
    } catch {
      showToast("Gagal klaim misi.");
    } finally {
      setLoadingQuest(false);
    }
  }

  // Aksi Tugas
  function tambahTugas(e) {
    e?.preventDefault();
    const teks = inputTugas.trim();
    if (!teks) return;
    const itemBaru = { id: Date.now(), teks, selesai: false };
    if (inputDeadline) itemBaru.deadline = inputDeadline;
    const next = [...tugas, itemBaru];
    setTugas(next);
    setInputTugas("");
    setInputDeadline("");
    sinkronServer({ tugas: next });
    showToast("Tugas baru ditambahkan.");
  }

  function toggleTugas(id) {
    const targetLama = tugas.find((t) => t.id === id);
    const jadiSelesai = targetLama ? !targetLama.selesai : false;
    const next = tugas.map((t) => (t.id === id ? { ...t, selesai: !t.selesai } : t));
    const nextStreak = jadiSelesai ? hitungStreakBaru(streak, 15) : streak;
    setTugas(next);
    if (jadiSelesai) setStreak(nextStreak);
    sinkronServer({ tugas: next, streak: nextStreak });
    if (next.length > 0 && next.every((t) => t.selesai)) {
      rayakan("ALL CLEAR! +15 XP 🏆");
      showToast("Slay banget Aldo! Semua tugas hari ini udah beres semua! (+15 XP)");
    } else if (jadiSelesai) {
      rayakan("+15 XP • Tugas Beres! 🔥");
      showToast("Tugas selesai! +15 XP");
    }
  }

  function simpanEditTugas(id) {
    const baru = editTeks.trim();
    if (baru) {
      const next = tugas.map((t) => (t.id === id ? { ...t, teks: baru } : t));
      setTugas(next);
      sinkronServer({ tugas: next });
      showToast("Tugas diperbarui.");
    }
    setEditId(null);
  }

  function hapusTugas(id) {
    const idx = tugas.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const item = tugas[idx];
    const next = tugas.filter((t) => t.id !== id);
    setTugas(next);
    sinkronServer({ tugas: next });
    showToast(`Tugas "${item.teks}" dihapus.`, () => {
      setTugas((curr) => {
        const restored = [...curr];
        restored.splice(idx, 0, item);
        sinkronServer({ tugas: restored });
        return restored;
      });
    });
  }

  // Aksi Transaksi
  function tambahTransaksi(e) {
    e?.preventDefault();
    const jml = Number(jumlahTx);
    if (!jml || jml <= 0) return;

    let item;
    if (tipeTx === "transfer") {
      if (dariKantong === keKantong) {
        showToast("Kantong asal dan tujuan tidak boleh sama.");
        return;
      }
      item = {
        id: Date.now(),
        tipe: "transfer",
        jumlah: jml,
        kategori: "Pindah Kantong",
        dari: dariKantong,
        ke: keKantong,
        catatan: catatanTx.trim() || `Pindah ke ${keKantong}`,
        tanggal: new Date().toLocaleDateString("id-ID"),
        bulan: kunciBulanSekarang(),
      };
    } else {
      item = {
        id: Date.now(),
        tipe: tipeTx,
        jumlah: jml,
        kategori: kategoriTx,
        kantong: kantongTx,
        catatan: catatanTx.trim(),
        tanggal: new Date().toLocaleDateString("id-ID"),
        bulan: kunciBulanSekarang(),
      };
    }

    const next = [...transaksi, item];
    const bonusXp = tipeTx === "transfer" ? 25 : 10;
    const nextStreak = hitungStreakBaru(streak, bonusXp);
    setTransaksi(next);
    setStreak(nextStreak);
    setJumlahTx("");
    setCatatanTx("");
    sinkronServer({ transaksi: next, streak: nextStreak });
    showToast(
      tipeTx === "transfer"
        ? "Pindah kantong berhasil dicatat! (+25 XP)"
        : "Transaksi disimpan! (+10 XP)"
    );
  }

  function hapusTransaksi(id) {
    const idx = transaksi.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const item = transaksi[idx];
    const next = transaksi.filter((t) => t.id !== id);
    setTransaksi(next);
    sinkronServer({ transaksi: next });
    showToast("Transaksi dihapus.", () => {
      setTransaksi((curr) => {
        const restored = [...curr];
        restored.splice(idx, 0, item);
        sinkronServer({ transaksi: restored });
        return restored;
      });
    });
  }

  function tambahTransaksiDariNadia(data) {
    const item =
      data.tipe === "transfer"
        ? {
            id: Date.now(),
            tipe: "transfer",
            jumlah: data.jumlah,
            kategori: "Pindah Kantong",
            dari: data.dari || "Harian",
            ke: data.ke || "Dana Darurat",
            catatan: data.catatan,
            tanggal: new Date().toLocaleDateString("id-ID"),
            bulan: kunciBulanSekarang(),
          }
        : {
            id: Date.now(),
            tipe: data.tipe,
            jumlah: data.jumlah,
            kategori: data.kategori,
            kantong: data.kantong || "Harian",
            catatan: data.catatan,
            tanggal: new Date().toLocaleDateString("id-ID"),
            bulan: kunciBulanSekarang(),
          };
    const next = [...transaksi, item];
    const bonusXp = data.tipe === "transfer" ? 25 : 10;
    const nextStreak = hitungStreakBaru(streak, bonusXp);
    setTransaksi(next);
    setStreak(nextStreak);
    sinkronServer({ transaksi: next, streak: nextStreak });
  }

  function simpanTargetBudget(e) {
    e.preventDefault();
    const nextP = {
      targetDarurat: Math.max(0, Number(inputTarget) || 0),
      budgetBulanan: Math.max(0, Number(inputBudget) || 0),
    };
    setPengaturan(nextP);
    sinkronServer({ pengaturan: nextP });
    showToast("Target Dana Darurat & Budget Bulanan disimpan.");
  }

  // Export & Backup
  function exportCSV() {
    const header = ["Tanggal", "Bulan", "Tipe", "Kantong/Dari", "Ke", "Kategori", "Jumlah", "Catatan"];
    const aman = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
    const rows = [header.join(",")];
    transaksi.forEach((t) => {
      const dari = t.tipe === "transfer" ? t.dari || "Harian" : t.kantong || "Harian";
      const ke = t.tipe === "transfer" ? t.ke || "Dana Darurat" : "";
      rows.push([aman(t.tanggal), aman(ambilKunciBulan(t)), aman(t.tipe), aman(dari), aman(ke), aman(t.kategori), t.jumlah, aman(t.catatan)].join(","));
    });
    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nadia-keuangan-${kunciBulanSekarang()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("File Excel (CSV) berhasil diunduh.");
  }

  function backupJSON() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            dieksportPada: new Date().toISOString(),
            tugas,
            transaksi,
            pengaturan,
            streak,
            quest,
            skills,
            jurnal,
            memori,
            refleksi,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nadia-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON lengkap berhasil diunduh.");
  }

  function handleRestore(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed.tugas) || !Array.isArray(parsed.transaksi)) {
          showToast("Format file backup tidak valid.");
          return;
        }
        const nextP = parsed.pengaturan || pengaturan;
        const nextS = parsed.streak || streak;
        const nextQ = parsed.quest !== undefined ? parsed.quest : quest;
        const nextSk = parsed.skills || skills;
        const nextJ = parsed.jurnal || jurnal;
        const nextM = parsed.memori || memori;
        const nextR = parsed.refleksi || refleksi;
        setTugas(parsed.tugas);
        setTransaksi(parsed.transaksi);
        setPengaturan(nextP);
        setStreak(nextS);
        setQuest(nextQ);
        setSkills(nextSk);
        setJurnal(nextJ);
        setMemori(nextM);
        setRefleksi(nextR);
        setInputTarget(nextP.targetDarurat ? String(nextP.targetDarurat) : "");
        setInputBudget(nextP.budgetBulanan ? String(nextP.budgetBulanan) : "");
        sinkronServer({
          tugas: parsed.tugas,
          transaksi: parsed.transaksi,
          pengaturan: nextP,
          streak: nextS,
          quest: nextQ,
          skills: nextSk,
          jurnal: nextJ,
          memori: nextM,
          refleksi: nextR,
        });
        showToast("Data berhasil dipulihkan dari backup!");
      } catch {
        showToast("Gagal membaca file backup.");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  // Progress
  const totalTugas = tugas.length;
  const selesaiTugas = tugas.filter((t) => t.selesai).length;
  const sisaTugas = totalTugas - selesaiTugas;
  const persenTugas = totalTugas === 0 ? 0 : Math.round((selesaiTugas / totalTugas) * 100);

  const targetDarurat = Number(pengaturan.targetDarurat) || 0;
  const persenDarurat = targetDarurat > 0 ? Math.min(100, Math.max(0, Math.round((ringkasan.saldo["Dana Darurat"] / targetDarurat) * 100))) : 0;

  const budgetBulanan = Number(pengaturan.budgetBulanan) || 0;
  const persenBudget = budgetBulanan > 0 ? Math.round((keluarBulan / budgetBulanan) * 100) : 0;

  const xpTotal = Number(streak?.xp) || 0;
  const levelSekarang = Math.floor(xpTotal / 100) + 1;
  const xpDalamLevel = xpTotal % 100;

  // Avatar & status Gen Z Nadia yang dinamis mengikuti kondisi real-time Aldo
  const nadiaState = useMemo(() => {
    const tidur = Number(kesehatan?.jam_tidur) || 0;
    if (totalTugas > 0 && sisaTugas === 0) {
      return {
        mood: "senang",
        judul: "Slay banget! Semua tugas hari ini udah beres 🏆",
        sub: "Valid banget buat istirahat atau healing tipis-tipis, kamu udah keren hari ini do!",
      };
    }
    if (tidur > 0 && tidur < 6) {
      return {
        mood: "peduli",
        judul: "Jaga ritme pelan-pelan ya, tidurmu baru " + tidur + " jam 🫂",
        sub: `Masih ada ${sisaTugas} tugas aktif — pilih 1 yang paling enteng dulu, jangan dipaksa burnout.`,
      };
    }
    if (budgetBulanan > 0 && persenBudget >= 90) {
      return {
        mood: "peduli",
        judul: "Mode hemat nyala! Budget bulan ini udah " + persenBudget + "% 🚨",
        sub: "Plis tahan dulu checkout impulsifnya ya do, biar kantong aman sampe akhir bulan!",
      };
    }
    if (sisaTugas >= 5) {
      return {
        mood: "mikir",
        judul: `Ada ${sisaTugas} tugas nunggu nih, gas satu-satu yuk! 🎯`,
        sub: "Coba nyalain Timer Fokus 15m di bawah biar langsung sat-set tanpa overthinking.",
      };
    }
    return {
      mood: "semangat",
      judul:
        totalTugas === 0
          ? "Hari baru masih bersih nih — mau gas target apa hari ini? ✨"
          : `Tinggal ${sisaTugas} tugas lagi buat kelar hari ini, gaskeun! 🔥`,
      sub: "Pantau 3 kantong keuangan, target, jadwal, & fokus RPG kamu dari satu layar.",
    };
  }, [kesehatan?.jam_tidur, totalTugas, sisaTugas, budgetBulanan, persenBudget]);

  function tambahTugasKilat(teks) {
    const itemBaru = { id: Date.now(), teks, selesai: false };
    const next = [...tugas, itemBaru];
    setTugas(next);
    sinkronServer({ tugas: next });
    showToast(`Tugas "${teks}" masuk daftar! 🎯`);
  }

  function tambahTransaksiKilat({ tipe, jumlah, kategori, catatan }) {
    const itemBaru = {
      id: Date.now(),
      tipe,
      jumlah,
      kantong: "Harian",
      kategori,
      catatan,
      tanggal: new Date().toLocaleDateString("id-ID"),
      bulan: kunciBulanSekarang(),
    };
    const next = [...transaksi, itemBaru];
    const nextStreak = hitungStreakBaru(streak, 10);
    setTransaksi(next);
    setStreak(nextStreak);
    sinkronServer({ transaksi: next, streak: nextStreak });
    rayakan("+10 XP • Tercatat! 💸");
    showToast(`${tipe === "masuk" ? "Pemasukan" : "Pengeluaran"} ${formatRupiah(jumlah)} tercatat! (+10 XP)`);
  }

  function selesaiSesiFokus({ mode, xp, tugas: fokusTugas }) {
    const nextStreak = hitungStreakBaru(streak, xp);
    setStreak(nextStreak);
    sinkronServer({ streak: nextStreak });
    rayakan(`+${xp} XP • ${mode} Clear! ⏱️`);
    showToast(
      fokusTugas
        ? `Mantap! Sesi ${mode} untuk "${fokusTugas}" selesai (+${xp} XP)!`
        : `Gokil! Sesi ${mode} selesai tanpa distraksi (+${xp} XP)!`
    );
  }

  function updateTujuanWeb(nextTujuan) {
    setTujuan(nextTujuan);
    sinkronServer({ tujuan: nextTujuan });
  }

  function updateJadwalWeb(nextJadwal) {
    setJadwal(nextJadwal);
    sinkronServer({ jadwal: nextJadwal });
  }

  function rayakanGoalSelesai(judulGoal) {
    const nextStreak = hitungStreakBaru(streak, 30);
    setStreak(nextStreak);
    sinkronServer({ streak: nextStreak });
    rayakan("+30 XP • Target Tercapai! 🎯");
    showToast(`Gokil banget Aldo! Target "${judulGoal}" tembus 100%! (+30 XP)`);
  }

  const daftarQuoteAktif =
    quotesMingguan?.daftar?.length > 0 ? quotesMingguan.daftar : DAFTAR_QUOTE;
  const quote = daftarQuoteAktif[indexQuote % daftarQuoteAktif.length];

  async function refreshQuotesAI() {
    if (refreshingQuotes) return;
    setRefreshingQuotes(true);
    try {
      const res = await fetch(`${API_BASE}/api/quotes/refresh`, {
        method: "POST",
        headers: { "X-Admin-Pin": adminPin },
      });
      if (!res.ok) {
        showToast("Gagal refresh quote sekarang, coba bentar lagi ya!");
        return;
      }
      const data = await res.json();
      if (data.quotes?.daftar?.length) {
        setQuotesMingguan(data.quotes);
        setIndexQuote(0);
        showToast(`✨ ${data.quotes.daftar.length} quote fresh edisi ${data.quotes.edisi} siap!`);
      }
    } catch {
      showToast("Koneksi lagi gangguan, belum bisa refresh quote.");
    } finally {
      setRefreshingQuotes(false);
    }
  }

  function tambahJurnalWeb(e) {
    e.preventDefault();
    const isi = inputJurnal.trim();
    if (!isi) return;
    const item = {
      id: Date.now(),
      tanggal: new Date().toLocaleDateString("id-ID"),
      mood: "semangat",
      ringkasan: isi,
    };
    const nextJ = [...jurnal, item].slice(-30);
    const nextStreak = hitungStreakBaru(streak, 10);
    setJurnal(nextJ);
    setStreak(nextStreak);
    setInputJurnal("");
    sinkronServer({ jurnal: nextJ, streak: nextStreak });
    showToast("Jurnal harian tersimpan! (+10 XP)");
  }

  function tambahMemoriWeb(e) {
    e.preventDefault();
    const fakta = inputMemori.trim();
    if (!fakta) return;
    const nextM = [...memori, fakta].slice(-30);
    setMemori(nextM);
    setInputMemori("");
    sinkronServer({ memori: nextM });
    showToast("Ingatan baru ditambahkan ke otak Nadia!");
  }

  function hapusMemoriWeb(idx) {
    const nextM = memori.filter((_, i) => i !== idx);
    setMemori(nextM);
    sinkronServer({ memori: nextM });
    showToast("Ingatan dihapus dari otak Nadia.");
  }

  const NAV_ITEMS = [
    { id: "overview", label: "Ringkasan", shortLabel: "Home", icon: LayoutDashboard },
    { id: "tugas", label: "Tugas", shortLabel: "Tugas", icon: CheckSquare },
    { id: "keuangan", label: "Keuangan", shortLabel: "Uang", icon: Wallet },
    { id: "jurnal", label: "Jurnal & Otak", shortLabel: "Jurnal", icon: BookOpen },
    { id: "nadia", label: "Chat Nadia", shortLabel: "Nadia", icon: Sparkles },
  ];

  const viewportSiap = isDesktop !== null;
  const lobbyAktif = isDesktop === true && modeTampilan === "lobby";
  const tabTampil = lobbyAktif ? lobbyPanel || "overview" : tabAktif;

  const showTugas = lobbyAktif ? tabTampil === "tugas" : tabTampil === "overview" || tabTampil === "tugas";
  const showKeuangan = lobbyAktif ? tabTampil === "keuangan" : tabTampil === "overview" || tabTampil === "keuangan";
  const showJurnal = tabTampil === "jurnal";
  const showNadia = lobbyAktif ? tabTampil === "nadia" : tabTampil === "overview" || tabTampil === "nadia";

  const kontenWorkspace = (
    <>
      {/* Quick Action & Command Bar (hanya tampil di Mode Klasik / Mobile) */}
      {!lobbyAktif && (
        <QuickCommandBar
          tema={tema}
          onToggleTema={toggleTema}
          onQuickTambahTugas={tambahTugasKilat}
          onQuickCatatUang={tambahTransaksiKilat}
          onPindahTab={setTabAktif}
          onRefreshQuote={refreshQuotesAI}
          refreshingQuotes={refreshingQuotes}
          jamSekarang={jamSekarang}
          avatarMood={nadiaState.mood}
          onKunci={() => {
            sessionStorage.removeItem("adminPin");
            setAdminPin("");
            setUnlocked(false);
          }}
        />
      )}

      {/* Header Hero RPG Dinamis + Live 2D VTuber Nadia + Quote Mingguan */}
      <section
        className={`${
          lobbyAktif
            ? tabTampil === "overview"
              ? "grid"
              : "hidden"
            : tabTampil === "overview" || tabTampil === "nadia"
            ? "grid"
            : "hidden lg:grid"
        } gap-4 xl:grid-cols-12 items-stretch`}
      >
        {/* Panggung Live 2D WebGL2 Full-Body Nadia (di Mode Lobby sudah tampil besar di kamar) */}
        {!lobbyAktif && viewportSiap && (
          <div className="min-w-0 xl:col-span-5 flex">
            <div className="w-full">
              <NadiaVtuberStage
                apiBase={API_BASE}
                adminPin={adminPin}
                mood={chatMoodOverride || nadiaState.mood}
                level={levelSekarang}
                sisaTugas={sisaTugas}
                totalTugas={totalTugas}
                jamTidur={Number(kesehatan?.jam_tidur) || 0}
                persenBudget={persenBudget}
                speechEvent={vtuberSpeech}
                onToast={showToast}
                pauseAutoYap={tabAktif === "nadia"}
              />
            </div>
          </div>
        )}

        {/* Kolom Status RPG + Quote Mingguan (Di HP disembunyikan saat di tab Chat Nadia agar fokus Live Avatar + Chat) */}
        <div
          className={`${
            !lobbyAktif && tabTampil === "nadia" ? "hidden lg:flex" : "flex"
          } min-w-0 ${lobbyAktif ? "xl:col-span-12" : "xl:col-span-7"} flex-col justify-between gap-4`}
        >
              <div className="min-w-0 rpg-card rpg-surface flex-1 flex flex-col justify-between rounded-3xl border-2 border-white/85 bg-white/85 p-4 sm:p-6 shadow-pop backdrop-blur-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-50 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-extrabold text-forest-800 border border-forest-200/80">
                      {salam}, Aldo {jamSekarang ? `• ${jamSekarang}` : ""}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-extrabold text-amber-900 border border-amber-200">
                      <Flame className="h-3.5 w-3.5 text-amber-500" />
                      {streak?.hari || 0} hari streak
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => (lobbyAktif ? setLobbyPanel("nadia") : setTabAktif("nadia"))}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-200/80 transition hover:bg-emerald-100"
                  >
                    <Sparkles className="h-3 w-3 text-emerald-600" />
                    Ngobrol Live
                  </button>
                </div>

                <div className="mt-3 sm:mt-3.5">
                  <h1 className="rpg-text-strong text-lg sm:text-2xl font-extrabold tracking-tight text-forest-950 leading-snug">
                    {nadiaState.judul}
                  </h1>
                  <p className="rpg-text-muted mt-1 text-xs sm:text-sm text-slate-500 leading-relaxed">
                    {nadiaState.sub}
                  </p>
                </div>

                {/* Animated RPG XP Level Bar */}
                <div className="rpg-surface-soft mt-3.5 sm:mt-4 rounded-2xl bg-slate-100/80 p-3 border border-slate-200/60">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-extrabold">
                    <span className="rpg-text-strong flex items-center gap-1.5 text-forest-900">
                      <Trophy className="h-3.5 w-3.5 text-amber-500" />
                      Lv.{levelSekarang} • {gelarLevel(levelSekarang)}
                    </span>
                    <span className="text-emerald-600 tabular-nums">
                      {xpDalamLevel}/100 XP
                    </span>
                  </div>
                  <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/90">
                    <div
                      className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-400 transition-all duration-700"
                      style={{ width: `${Math.max(4, xpDalamLevel)}%` }}
                    >
                      <div className="animate-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="min-w-0 rpg-card rpg-surface flex flex-col justify-between rounded-3xl border-2 border-amber-200/70 bg-gradient-to-br from-amber-50/90 via-white/90 to-emerald-50/80 p-4 sm:p-5 shadow-pop backdrop-blur-md">
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Quote className="h-4 w-4 text-forest-600/50" />
                      {quote.kategori && (
                        <span className="rounded-full bg-amber-100/80 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-200/70">
                          {quote.kategori}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {quotesMingguan.edisi
                        ? `Edisi ${quotesMingguan.edisi} • Auto mingguan`
                        : "Auto-update mingguan"}
                    </span>
                  </div>
                  <p className="rpg-text-strong text-sm font-medium italic leading-relaxed text-forest-950">
                    &ldquo;{quote.teks}&rdquo;
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="rpg-text-muted text-xs font-semibold text-slate-500">— {quote.penulis}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIndexQuote((i) => (i + 1) % daftarQuoteAktif.length)}
                      className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-forest-900 border border-slate-200/80 shadow-sm transition hover:bg-forest-50"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={refreshQuotesAI}
                      disabled={refreshingQuotes}
                      title="Generate 7 quote baru dari AI Nadia sekarang"
                      className="inline-flex items-center gap-1 rounded-full bg-forest-900 px-3 py-1 text-[11px] font-semibold text-white shadow-sm transition hover:bg-forest-800 disabled:opacity-60"
                    >
                      {refreshingQuotes ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-amber-300" />
                      )}
                      {refreshingQuotes ? "Racik..." : "Baru AI"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4 KPI Cards — Symmetrical Bento di HP (Full + 2-Col + Full) & 4-Col di Desktop */}
          <section
            className={`${
              lobbyAktif
                ? tabTampil === "overview" || tabTampil === "keuangan"
                  ? "grid"
                  : "hidden"
                : tabTampil === "overview" || tabTampil === "keuangan"
                ? "grid"
                : "hidden lg:grid"
            } grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4`}
          >
            {/* Kartu Saldo Harian (Fintech Metal Card) */}
            <div className="col-span-2 sm:col-span-1 min-w-0 relative overflow-hidden rounded-3xl bg-gradient-to-br from-forest-900 via-forest-800 to-emerald-950 p-4 sm:p-5 text-white shadow-glow transition hover:-translate-y-0.5">
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-400/20 blur-2xl" />
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-100/80">Saldo Harian</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 backdrop-blur-sm">
                  <Wallet className="h-4 w-4 text-emerald-200" />
                </div>
              </div>
              <p className="mt-2.5 sm:mt-3 text-2xl font-extrabold tracking-tight tabular-nums">
                {formatRupiah(ringkasan.saldo.Harian)}
              </p>
              <div className="mt-2.5 sm:mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-emerald-100 backdrop-blur-sm">
                Total Aset: <strong className="tabular-nums">{formatRupiah(ringkasan.totalAset)}</strong>
              </div>
            </div>

            {/* Kartu Dana Darurat */}
            <div className="min-w-0 rpg-card rpg-surface rounded-3xl border-2 border-white/80 bg-white/85 p-3.5 sm:p-5 shadow-pop backdrop-blur-sm">
              <div className="flex items-center justify-between gap-1">
                <span className="rpg-text-muted truncate text-[11px] sm:text-xs font-semibold text-slate-500">
                  Dana Darurat
                </span>
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <p className="mt-2.5 sm:mt-3 truncate text-base sm:text-xl font-extrabold tracking-tight text-emerald-600 tabular-nums">
                {formatRupiah(ringkasan.saldo["Dana Darurat"])}
              </p>
              <div className="mt-2.5 sm:mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-100/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 transition-all duration-500"
                  style={{ width: `${persenDarurat}%` }}
                />
              </div>
              <p className="mt-1.5 truncate text-[10px] sm:text-[11px] font-medium text-slate-400">
                {targetDarurat > 0
                  ? `${persenDarurat}% dari target`
                  : "Target belum diatur"}
              </p>
            </div>

            {/* Kartu Investasi */}
            <div className="min-w-0 rpg-card rpg-surface rounded-3xl border-2 border-white/80 bg-white/85 p-3.5 sm:p-5 shadow-pop backdrop-blur-sm">
              <div className="flex items-center justify-between gap-1">
                <span className="rpg-text-muted truncate text-[11px] sm:text-xs font-semibold text-slate-500">
                  Investasi
                </span>
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <p className="mt-2.5 sm:mt-3 truncate text-base sm:text-xl font-extrabold tracking-tight text-sky-600 tabular-nums">
                {formatRupiah(ringkasan.saldo.Investasi)}
              </p>
              <p className="mt-3 sm:mt-4 text-[10px] sm:text-[11px] font-medium text-slate-400 leading-snug">
                Pertumbuhan aset jangka panjang
              </p>
            </div>

            {/* Kartu Progres Tugas */}
            <div className="col-span-2 sm:col-span-1 min-w-0 rpg-card rpg-surface rounded-3xl border-2 border-white/80 bg-white/85 p-3.5 sm:p-5 shadow-pop backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="rpg-text-muted text-xs font-semibold text-slate-500">Progres Tugas</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-50 text-forest-900">
                  <CheckSquare className="h-4 w-4" />
                </div>
              </div>
              <p className="rpg-text-strong mt-2 sm:mt-3 text-xl font-extrabold tracking-tight text-forest-950 tabular-nums">
                {selesaiTugas} / {totalTugas}
              </p>
              <div className="mt-2.5 sm:mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-teal-500 to-amber-400 transition-all duration-500"
                  style={{ width: `${persenTugas}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-slate-400">
                {persenTugas}% selesai hari ini
              </p>
            </div>
          </section>

          {/* Ring Kesehatan — Redmi Watch 5 Lite */}
          {tabTampil === "overview" && <WatchTelemetry kesehatan={kesehatan} />}

          {/* Papan Tujuan & Jadwal Aktif (Sync Telegram /tujuan & /jadwal) */}
          {(tabTampil === "overview" || tabTampil === "tugas") && (
            <GoalsSchedulePanel
              tujuan={tujuan}
              jadwal={jadwal}
              onUpdateTujuan={updateTujuanWeb}
              onUpdateJadwal={updateJadwalWeb}
              onGoalSelesai={rayakanGoalSelesai}
            />
          )}

          {/* Mode Fokus Pomodoro RPG + Misi RPG & Skill Tree */}
          {(lobbyAktif ? tabTampil === "tugas" : tabTampil === "overview" || tabTampil === "tugas") && (
            <section className="grid gap-4 sm:gap-6 xl:grid-cols-12">
              <div className="min-w-0 xl:col-span-5">
                <FocusTimer
                  tugasAktif={tugas.filter((t) => !t.selesai)}
                  onSelesaiSesi={selesaiSesiFokus}
                />
              </div>

              <div className="min-w-0 rpg-card rpg-surface xl:col-span-7 rounded-3xl border-2 border-amber-200/70 bg-gradient-to-br from-white via-amber-50/40 to-emerald-50/50 p-4 sm:p-6 shadow-pop backdrop-blur-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                      <Swords className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold tracking-tight text-forest-950">
                        Misi RPG dari Nadia
                      </h2>
                      <p className="text-xs text-slate-500">
                        Disesuaikan dari todolist, curhatan, & kebiasaanmu.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={loadingQuest}
                    onClick={mintaQuestBaru}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-forest-900 shadow-sm transition hover:bg-forest-50 disabled:opacity-50"
                  >
                    {loadingQuest ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {quest ? "Ganti Misi" : "Minta Misi"}
                  </button>
                </div>

                {quest ? (
                  <div className="mt-4 rounded-2xl border border-white bg-white/85 p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-forest-950">{quest.judul}</h3>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[11px] font-bold text-forest-800 border border-forest-100">
                          Skill: {quest.skill}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          +{quest.xp} XP
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{quest.deskripsi}</p>
                    {quest.pesan_nadia && (
                      <p className="mt-2.5 text-xs italic text-emerald-800">
                        &ldquo;{quest.pesan_nadia}&rdquo; — Nadia
                      </p>
                    )}

                    <div className="mt-4">
                      {quest.selesai ? (
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-700">
                          <Check className="h-4 w-4" /> Misi Selesai! Minta misi baru kapan aja.
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={loadingQuest}
                          onClick={klaimQuest}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-forest-900 to-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                        >
                          <Trophy className="h-3.5 w-3.5" />
                          Klaim Misi (+{quest.xp} XP)
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-amber-200 bg-white/70 p-6 text-center text-xs text-slate-500">
                    Belum ada misi aktif hari ini. Klik <strong>Minta Misi</strong> atau ketik <strong>/quest</strong> di Telegram biar Nadia bikinin tantangan personal buat kamu!
                  </div>
                )}
              </div>

              {/* Skill Tree */}
              <div className="rpg-card rpg-surface xl:col-span-12 rounded-3xl border-2 border-white/80 bg-white/90 p-5 shadow-pop backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="rpg-text-strong text-base font-extrabold tracking-tight text-forest-950">
                      Skill Tree Aldo
                    </h2>
                    <p className="rpg-text-muted text-xs text-slate-500">
                      Otomatis tumbuh dari misi yang kamu selesaikan.
                    </p>
                  </div>
                  <Trophy className="h-5 w-5 text-amber-500" />
                </div>

                {Object.keys(skills).length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-400">
                    Selesaikan misi pertamamu dari Nadia untuk mulai membuka Skill Tree!
                  </div>
                ) : (
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {Object.entries(skills)
                      .sort((a, b) => b[1] - a[1])
                      .map(([namaSkill, xpSkill]) => {
                        const lvSkill = Math.floor(xpSkill / 100) + 1;
                        const sisa = xpSkill % 100;
                        return (
                          <li key={namaSkill} className="rpg-surface-soft rounded-2xl border border-slate-100 bg-slate-50/60 p-3 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="rpg-text-strong font-bold text-forest-950">
                                {namaSkill}{" "}
                                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                                  Lv.{lvSkill}
                                </span>
                              </span>
                              <span className="font-semibold text-slate-500 tabular-nums">
                                {sisa}/100 XP
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-teal-500 to-amber-400 transition-all duration-500"
                                style={{ width: `${sisa}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>
            </section>
          )}

          {/* Grid Tugas & Keuangan (Di HP: fokus tampil di tab Tugas/Keuangan agar Home tidak kepanjangan; Desktop tampil penuh!) */}
          {(showTugas || showKeuangan) && (
            <section
              className={`${
                tabTampil === "overview" ? "hidden lg:grid" : "grid"
              } gap-4 sm:gap-6 ${showTugas && showKeuangan ? "xl:grid-cols-12" : ""}`}
            >
              {/* Kartu Tugas */}
              {showTugas && (
                <div className={`min-w-0 rpg-surface ${showKeuangan ? "xl:col-span-5" : ""} rounded-3xl border-2 border-white/80 bg-white/90 p-4 sm:p-6 shadow-pop backdrop-blur-sm`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="rpg-text-strong text-base sm:text-lg font-extrabold tracking-tight text-forest-950">Tugasmu</h2>
                      <p className="rpg-text-muted text-xs text-slate-500">Fokus satu per satu, pelan-pelan pasti beres.</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-800">
                      {totalTugas} tugas
                    </span>
                  </div>

                  <form onSubmit={tambahTugas} className="mt-4 space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={inputTugas}
                        onChange={(e) => setInputTugas(e.target.value)}
                        placeholder="Tulis tugas baru lalu Enter..."
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-forest-900 focus:bg-white focus:ring-4 focus:ring-forest-900/10"
                      />
                      <button
                        type="submit"
                        className="rpg-press inline-flex shrink-0 items-center gap-1 rounded-xl bg-forest-900 px-3.5 sm:px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-800"
                      >
                        <Plus className="h-4 w-4" />
                        <span className="hidden sm:inline">Tambah</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="shrink-0 font-medium">Deadline (opsional):</span>
                      <input
                        type="date"
                        value={inputDeadline}
                        onChange={(e) => setInputDeadline(e.target.value)}
                        className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-forest-900 focus:bg-white"
                      />
                      {inputDeadline && (
                        <button
                          type="button"
                          onClick={() => setInputDeadline("")}
                          className="text-[11px] font-semibold text-slate-400 hover:text-rose-600"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </form>

                  <ul className="mt-4 space-y-2 max-h-96 overflow-y-auto pr-1">
                    {tugas.length === 0 ? (
                      <li className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-8 text-center text-xs text-slate-400">
                        Belum ada tugas. Mulai tulis 1 hal kecil di atas!
                      </li>
                    ) : (
                      tugas
                        .slice()
                        .sort((a, b) => {
                          if (a.selesai !== b.selesai) return a.selesai ? 1 : -1;
                          return (a.deadline || "9999-99-99").localeCompare(b.deadline || "9999-99-99");
                        })
                        .map((item) => {
                          const hariIniISO = tanggalLokalISO(0);
                          const besokISO = tanggalLokalISO(1);
                          let badgeDl = null;
                          if (item.deadline && !item.selesai) {
                            const [, mm, dd] = item.deadline.split("-");
                            if (item.deadline < hariIniISO) {
                              badgeDl = { text: `Telat ${dd}/${mm}`, cls: "bg-rose-100 text-rose-700 border-rose-200" };
                            } else if (item.deadline === hariIniISO) {
                              badgeDl = { text: "Hari ini!", cls: "bg-rose-500 text-white border-rose-500 animate-pulse" };
                            } else if (item.deadline === besokISO) {
                              badgeDl = { text: `Besok ${dd}/${mm}`, cls: "bg-amber-100 text-amber-800 border-amber-200" };
                            } else {
                              badgeDl = { text: `${dd}/${mm}`, cls: "bg-slate-100 text-slate-600 border-slate-200" };
                            }
                          }
                          return (
                        <li
                          key={item.id}
                          className="group flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 transition hover:border-forest-200 hover:bg-white hover:shadow-sm"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <input
                              type="checkbox"
                              checked={item.selesai}
                              onChange={() => toggleTugas(item.id)}
                              className="h-4 w-4 rounded accent-forest-900 cursor-pointer shrink-0"
                            />
                            {editId === item.id ? (
                              <input
                                type="text"
                                value={editTeks}
                                onChange={(e) => setEditTeks(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") simpanEditTugas(item.id);
                                  if (e.key === "Escape") setEditId(null);
                                }}
                                autoFocus
                                className="w-full rounded-lg border border-forest-900 bg-white px-2 py-1 text-sm outline-none"
                              />
                            ) : (
                              <div className="min-w-0 flex-1">
                                <span
                                  className={`text-sm break-words ${
                                    item.selesai ? "line-through text-slate-400" : "font-medium text-slate-700"
                                  }`}
                                >
                                  {item.teks}
                                </span>
                                {badgeDl && (
                                  <span
                                    className={`ml-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeDl.cls}`}
                                  >
                                    {badgeDl.text}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {editId === item.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => simpanEditTugas(item.id)}
                                  className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditId(null)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditId(item.id);
                                    setEditTeks(item.teks);
                                  }}
                                  className="rounded-lg p-1.5 text-slate-400 opacity-70 transition hover:bg-forest-50 hover:text-forest-900 group-hover:opacity-100"
                                  aria-label="Edit tugas"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => hapusTugas(item.id)}
                                  className="rounded-lg p-1.5 text-slate-400 opacity-70 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                                  aria-label="Hapus tugas"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </li>
                          );
                        })
                    )}
                  </ul>
                </div>
              )}

              {/* Kartu Keuangan */}
              {showKeuangan && (
                <div className={`min-w-0 rpg-surface ${showTugas ? "xl:col-span-7" : ""} rounded-3xl border-2 border-white/80 bg-white/90 p-4 sm:p-6 shadow-pop backdrop-blur-sm`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="rpg-text-strong text-base sm:text-lg font-extrabold tracking-tight text-forest-950">Keuangan</h2>
                      <p className="rpg-text-muted text-xs text-slate-500">3 kantong terpisah & histori bulanan otomatis.</p>
                    </div>
                    <select
                      value={filterBulan}
                      onChange={(e) => setFilterBulan(e.target.value)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-forest-900 outline-none focus:border-forest-900"
                    >
                      {daftarBulan.map((b) => (
                        <option key={b} value={b}>{formatNamaBulan(b)}</option>
                      ))}
                      <option value="Semua">Semua Bulan</option>
                    </select>
                  </div>

                  {/* Arus Kas & Budget */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="flex items-center justify-between rounded-2xl bg-emerald-50/70 border border-emerald-100 px-4 py-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                        <ArrowUpRight className="h-4 w-4" /> Masuk
                      </div>
                      <strong className="text-sm font-bold text-emerald-700 tabular-nums">
                        {formatRupiah(masukBulan)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-rose-50/70 border border-rose-100 px-4 py-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
                        <ArrowDownRight className="h-4 w-4" /> Keluar
                      </div>
                      <strong className="text-sm font-bold text-rose-700 tabular-nums">
                        {formatRupiah(keluarBulan)}
                      </strong>
                    </div>
                  </div>

                  {budgetBulanan > 0 && (
                    <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-500">Budget Pengeluaran Bulan Ini</span>
                        <span className="font-bold text-forest-950 tabular-nums">
                          {formatRupiah(keluarBulan)} / {formatRupiah(budgetBulanan)} ({persenBudget}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            persenBudget >= 100
                              ? "bg-rose-500"
                              : persenBudget >= 80
                                ? "bg-amber-500"
                                : "bg-emerald-600"
                          }`}
                          style={{ width: `${Math.min(100, persenBudget)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Form Transaksi */}
                  <form onSubmit={tambahTransaksi} className="mt-4 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={tipeTx}
                        onChange={(e) => setTipeTx(e.target.value)}
                        className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm font-medium outline-none focus:border-forest-900 focus:bg-white"
                      >
                        <option value="keluar">Pengeluaran</option>
                        <option value="masuk">Pemasukan</option>
                        <option value="transfer">Pindah Kantong</option>
                      </select>
                      <input
                        type="number"
                        value={jumlahTx}
                        onChange={(e) => setJumlahTx(e.target.value)}
                        placeholder="Jumlah (Rp)"
                        min="1"
                        className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm outline-none focus:border-forest-900 focus:bg-white"
                      />
                    </div>

                    {tipeTx === "transfer" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={dariKantong}
                          onChange={(e) => setDariKantong(e.target.value)}
                          className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm outline-none focus:border-forest-900"
                        >
                          <option value="Harian">Dari: Harian</option>
                          <option value="Dana Darurat">Dari: Dana Darurat</option>
                          <option value="Investasi">Dari: Investasi</option>
                        </select>
                        <select
                          value={keKantong}
                          onChange={(e) => setKeKantong(e.target.value)}
                          className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm outline-none focus:border-forest-900"
                        >
                          <option value="Dana Darurat">Ke: Dana Darurat</option>
                          <option value="Investasi">Ke: Investasi</option>
                          <option value="Harian">Ke: Harian</option>
                        </select>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={kantongTx}
                          onChange={(e) => setKantongTx(e.target.value)}
                          className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm outline-none focus:border-forest-900"
                        >
                          <option value="Harian">Kantong: Harian</option>
                          <option value="Dana Darurat">Kantong: Dana Darurat</option>
                          <option value="Investasi">Kantong: Investasi</option>
                        </select>
                        <select
                          value={kategoriTx}
                          onChange={(e) => setKategoriTx(e.target.value)}
                          className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm outline-none focus:border-forest-900"
                        >
                          {["Makan", "Transport", "Belanja", "Tagihan", "Gaji", "Lainnya"].map((k) => (
                            <option key={k} value={k}>{k}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={catatanTx}
                        onChange={(e) => setCatatanTx(e.target.value)}
                        placeholder="Catatan singkat..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-forest-900 focus:bg-white"
                      />
                      <button
                        type="submit"
                        className="shrink-0 rounded-xl bg-forest-900 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-800"
                      >
                        Simpan
                      </button>
                    </div>
                  </form>

                  {/* Filter Kantong */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {["Semua", "Harian", "Dana Darurat", "Investasi"].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFilterKantong(k)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          filterKantong === k
                            ? "bg-forest-900 text-white shadow-sm"
                            : "bg-slate-100 text-slate-600 hover:bg-forest-50 hover:text-forest-900"
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>

                  {/* Riwayat Transaksi */}
                  <ul className="mt-3 space-y-2 max-h-80 overflow-y-auto pr-1">
                    {daftarTransaksiTampil.length === 0 ? (
                      <li className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-8 text-center text-xs text-slate-400">
                        Belum ada transaksi di {formatNamaBulan(filterBulan)}.
                      </li>
                    ) : (
                      daftarTransaksiTampil.map((item) => (
                        <li
                          key={item.id}
                          className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 transition hover:border-forest-200 hover:bg-white hover:shadow-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
                                {item.tipe === "transfer" ? "Pindah Kantong" : item.kategori}
                              </span>
                              <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                {item.tipe === "transfer"
                                  ? `${item.dari || "Harian"} → ${item.ke || "Dana Darurat"}`
                                  : item.kantong || "Harian"}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-slate-700 truncate">
                              {item.catatan || item.kategori}
                            </p>
                            <p className="text-[11px] text-slate-400">{item.tanggal}</p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`text-sm font-bold tabular-nums ${
                                item.tipe === "masuk"
                                  ? "text-emerald-600"
                                  : item.tipe === "transfer"
                                    ? "text-sky-700"
                                    : "text-rose-600"
                              }`}
                            >
                              {item.tipe === "masuk" ? "+" : item.tipe === "keluar" ? "-" : "⇄ "}
                              {formatRupiah(item.jumlah)}
                            </span>
                            <button
                              type="button"
                              onClick={() => hapusTransaksi(item.id)}
                              className="rounded-lg p-1.5 text-slate-400 opacity-70 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                              aria-label="Hapus transaksi"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Analisis Donat + Target & Backup */}
          {showKeuangan && (
            <section
              className={`${
                tabTampil === "overview" ? "hidden lg:grid" : "grid"
              } gap-4 sm:gap-6 xl:grid-cols-12`}
            >
              <div className="min-w-0 rpg-surface xl:col-span-7 rounded-3xl border-2 border-white/80 bg-white/90 p-4 sm:p-6 shadow-pop backdrop-blur-sm">
                <h2 className="rpg-text-strong text-base sm:text-lg font-extrabold tracking-tight text-forest-950">
                  Pengeluaran per Kategori
                </h2>
                <p className="rpg-text-muted text-xs text-slate-500 mb-5">
                  Pantau ke mana uangmu paling banyak keluar bulan ini.
                </p>
                <DonutChart
                  transaksiBulan={transaksiBulan}
                  totalKeluar={keluarBulan}
                  labelBulan={formatNamaBulan(filterBulan)}
                  formatRupiah={formatRupiah}
                />
              </div>

              <div className="min-w-0 rpg-surface xl:col-span-5 rounded-3xl border-2 border-white/80 bg-white/90 p-4 sm:p-6 shadow-pop backdrop-blur-sm flex flex-col justify-between">
                <div>
                  <h2 className="rpg-text-strong text-base sm:text-lg font-extrabold tracking-tight text-forest-950">
                    Target & Backup Data
                  </h2>
                  <p className="text-xs text-slate-500">
                    Atur target Dana Darurat, batas budget, dan cadangan data.
                  </p>

                  <form onSubmit={simpanTargetBudget} className="mt-4 space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-500">
                        Target Dana Darurat (Rp)
                      </label>
                      <input
                        type="number"
                        value={inputTarget}
                        onChange={(e) => setInputTarget(e.target.value)}
                        placeholder="Contoh: 15000000"
                        min="0"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm outline-none focus:border-forest-900 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500">
                        Batas Budget Bulanan (Rp)
                      </label>
                      <input
                        type="number"
                        value={inputBudget}
                        onChange={(e) => setInputBudget(e.target.value)}
                        placeholder="Contoh: 3000000"
                        min="0"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm outline-none focus:border-forest-900 focus:bg-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-forest-900 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-800"
                    >
                      Simpan Target & Budget
                    </button>
                  </form>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={exportCSV}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-forest-900 transition hover:bg-forest-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    Excel (CSV)
                  </button>
                  <button
                    type="button"
                    onClick={backupJSON}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-forest-900 transition hover:bg-forest-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Backup
                  </button>
                  <button
                    type="button"
                    onClick={() => restoreInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-forest-900 transition hover:bg-forest-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Restore
                  </button>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleRestore}
                    className="hidden"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Jurnal Harian & Otak Nadia (Memori + Refleksi) */}
          {showJurnal && (
            <section className="grid gap-4 sm:gap-6 xl:grid-cols-12">
              <div className="min-w-0 rpg-surface xl:col-span-6 rounded-3xl border-2 border-white/80 bg-white/90 p-4 sm:p-6 shadow-pop backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-50 text-forest-900">
                      <BookOpen className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold tracking-tight text-forest-950">
                        Jurnal Harian Aldo
                      </h2>
                      <p className="text-xs text-slate-500">
                        Catat kejadian/perasaan hari ini — Nadia ingat lintas minggu!
                      </p>
                    </div>
                  </div>
                </div>

                <form onSubmit={tambahJurnalWeb} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={inputJurnal}
                    onChange={(e) => setInputJurnal(e.target.value)}
                    placeholder="Cerita singkat hari ini..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-forest-900 focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-forest-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-forest-800"
                  >
                    Simpan
                  </button>
                </form>

                <ul className="mt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
                  {jurnal.length === 0 ? (
                    <li className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-400">
                      Belum ada jurnal harian. Tulis di atas atau curhat ke Nadia di Telegram!
                    </li>
                  ) : (
                    jurnal
                      .slice()
                      .reverse()
                      .map((j) => (
                        <li
                          key={j.id}
                          className="rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                        >
                          <span className="text-[11px] font-semibold text-emerald-700">
                            {j.tanggal}
                          </span>
                          <p className="mt-0.5 text-sm text-slate-700">{j.ringkasan}</p>
                        </li>
                      ))
                  )}
                </ul>
              </div>

              <div className="min-w-0 rpg-surface xl:col-span-6 rounded-3xl border-2 border-white/80 bg-white/90 p-4 sm:p-6 shadow-pop backdrop-blur-sm space-y-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Brain className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="rpg-text-strong text-base font-extrabold tracking-tight text-forest-950">
                      Otak Nadia ({memori.length} Ingatan)
                    </h2>
                    <p className="rpg-text-muted text-xs text-slate-500">
                      Fakta tentang dirimu & hasil refleksi mingguan Nadia.
                    </p>
                  </div>
                </div>

                {refleksi.length > 0 && (
                  <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                      Refleksi Terbaru ({refleksi[refleksi.length - 1].tanggal})
                    </p>
                    <p className="mt-1 text-xs font-semibold text-forest-950">
                      {refleksi[refleksi.length - 1].insight}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {refleksi[refleksi.length - 1].saran}
                    </p>
                  </div>
                )}

                <form onSubmit={tambahMemoriWeb} className="flex gap-2">
                  <input
                    type="text"
                    value={inputMemori}
                    onChange={(e) => setInputMemori(e.target.value)}
                    placeholder="Tambah fakta agar diingat Nadia..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm outline-none focus:border-forest-900 focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-forest-900 px-4 py-2 text-xs font-semibold text-white hover:bg-forest-800"
                  >
                    Ingat
                  </button>
                </form>

                <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {memori.length === 0 ? (
                    <li className="text-xs text-slate-400 text-center py-4">
                      Belum ada memori tersimpan.
                    </li>
                  ) : (
                    memori.map((m, idx) => (
                      <li
                        key={idx}
                        className="group flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-700"
                      >
                        <span>{m}</span>
                        <button
                          type="button"
                          onClick={() => hapusMemoriWeb(idx)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Hapus memori"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </section>
          )}

          {/* Nadia Chat (Di HP: tampil penuh di tab Nadia agar Home tetap ringkas) */}
          {showNadia && (
            <div className={!lobbyAktif && tabTampil === "overview" ? "hidden lg:block" : "block"}>
              <NadiaChat
              apiBase={API_BASE}
              adminPin={adminPin}
              tugas={tugas}
              transaksi={transaksi}
              pengaturan={pengaturan}
              streak={streak}
              onTransaksiDitambah={tambahTransaksiDariNadia}
              onDataSync={(d) => {
                if (d.tugas) setTugas(d.tugas);
                if (d.transaksi) setTransaksi(d.transaksi);
                if (d.streak) setStreak(d.streak);
                if (d.quest !== undefined) setQuest(d.quest);
                if (d.skills) setSkills(d.skills);
                if (d.jurnal) setJurnal(d.jurnal);
                if (d.memori) setMemori(d.memori);
                if (d.refleksi) setRefleksi(d.refleksi);
                if (d.tujuan) setTujuan(d.tujuan);
                if (d.jadwal) setJadwal(d.jadwal);
                if (d.pengaturan) {
                  setPengaturan(d.pengaturan);
                  setInputTarget(d.pengaturan.targetDarurat ? String(d.pengaturan.targetDarurat) : "");
                  setInputBudget(d.pengaturan.budgetBulanan ? String(d.pengaturan.budgetBulanan) : "");
                }
              }}
              onToast={showToast}
              formatRupiah={formatRupiah}
              onMoodChange={triggerChatMood}
              onSpeak={(ev) => setVtuberSpeech({ id: Date.now(), ...ev })}
            />
            </div>
          )}
    </>
  );

  return (
    <div className={lobbyAktif ? "min-h-screen overflow-hidden" : "min-h-screen overflow-x-hidden pb-28 lg:pb-10"}>
      {!unlocked && (
        <LockScreen onUnlock={(p) => verifikasiPin(p, false)} error={pinError} loading={pinLoading} />
      )}
      <ConfettiBurst event={celebration} />

      {lobbyAktif ? (
        <NadiaLobby
          stage={
            <NadiaVtuberStage
              variant="lobby"
              apiBase={API_BASE}
              adminPin={adminPin}
              mood={chatMoodOverride || nadiaState.mood}
              level={levelSekarang}
              sisaTugas={sisaTugas}
              totalTugas={totalTugas}
              jamTidur={Number(kesehatan?.jam_tidur) || 0}
              persenBudget={persenBudget}
              speechEvent={vtuberSpeech}
              onToast={showToast}
              pauseAutoYap={lobbyPanel === "nadia"}
            />
          }
          panelAktif={lobbyPanel}
          panelContent={lobbyPanel ? kontenWorkspace : null}
          onBukaPanel={(id) => setLobbyPanel(id)}
          onTutupPanel={() => setLobbyPanel(null)}
          profil={{
            mood: chatMoodOverride || nadiaState.mood,
            level: levelSekarang,
            gelar: gelarLevel(levelSekarang),
            xpDalamLevel,
            streakHari: streak?.hari || 0,
            salam,
            jam: jamSekarang || "--:--",
          }}
          saldo={{
            harian: ringkasan.saldo.Harian,
            harianPenuh: formatRupiah(ringkasan.saldo.Harian),
            darurat: ringkasan.saldo["Dana Darurat"],
            daruratPenuh: formatRupiah(ringkasan.saldo["Dana Darurat"]),
            investasi: ringkasan.saldo.Investasi,
            investasiPenuh: formatRupiah(ringkasan.saldo.Investasi),
          }}
          tugas={tugas}
          onToggleTugas={toggleTugas}
          progresTugas={{ selesai: selesaiTugas, total: totalTugas, persen: persenTugas }}
          quest={quest}
          kesehatan={kesehatan}
          quote={quote}
          onNextQuote={() => setIndexQuote((i) => (i + 1) % daftarQuoteAktif.length)}
          statusNadia={nadiaState}
          tema={tema}
          onToggleTema={toggleTema}
          onSync={() => {
            muatData(adminPin);
            showToast("Data disinkronkan dari Cloud!");
          }}
          syncing={syncing}
          onModeKlasik={() => ubahModeTampilan("klasik")}
          onKunci={() => {
            sessionStorage.removeItem("adminPin");
            setAdminPin("");
            setUnlocked(false);
          }}
        />
      ) : (
        <>
          <div className="mx-auto flex max-w-7xl gap-6 px-3.5 pt-3.5 sm:px-6 sm:pt-5 lg:px-8">
            {/* Sidebar Desktop (Mode Klasik) */}
            <aside className="rpg-surface hidden lg:flex w-64 shrink-0 flex-col justify-between sticky top-5 h-[calc(100vh-2.5rem)] rounded-3xl border-2 border-white/80 bg-white/85 p-5 shadow-pop backdrop-blur-md">
              <div>
                <div className="flex items-center gap-3 px-2 pb-5 border-b border-slate-100">
                  <img
                    src={`/nadia/${nadiaState.mood}.jpg`}
                    alt="Nadia"
                    className="h-12 w-12 rounded-2xl object-cover border-2 border-emerald-300 shadow-sm transition-all duration-300"
                  />
                  <div>
                    <p className="rpg-text-strong text-base font-extrabold tracking-tight text-forest-950">Nadia</p>
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      Bestie & Chief of Staff
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => ubahModeTampilan("lobby")}
                  className="rpg-press mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 px-3.5 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:brightness-105"
                >
                  <Sparkles className="h-4 w-4" />
                  Buka Mode Lobby Nadia
                </button>

                <nav className="mt-4 space-y-1.5">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = tabAktif === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTabAktif(item.id)}
                        className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition ${
                          active
                            ? "bg-forest-900 text-white shadow-glow"
                            : "text-slate-600 hover:bg-forest-50 hover:text-forest-900"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    muatData(adminPin);
                    showToast("Data disinkronkan dari Cloud!");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-forest-900"
                >
                  <RefreshCw className={`h-4 w-4 text-forest-700 ${syncing ? "animate-spin" : ""}`} />
                  Sinkronkan Data
                </button>
                <button
                  type="button"
                  onClick={exportCSV}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-forest-900"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Export Excel (CSV)
                </button>
                <button
                  type="button"
                  onClick={backupJSON}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-forest-900"
                >
                  <Download className="h-4 w-4 text-slate-500" />
                  Backup JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sessionStorage.removeItem("adminPin");
                    setAdminPin("");
                    setUnlocked(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                >
                  <Lock className="h-4 w-4" />
                  Kunci Dashboard
                </button>
              </div>
            </aside>

            {/* Main Workspace */}
            <main className="min-w-0 flex-1 space-y-4 sm:space-y-5">
              {kontenWorkspace}
            </main>
          </div>

          {/* Bottom Floating Nav untuk Mobile (Full-Width 5-Col App Dock, aman di 320px-430px) */}
          <nav
            aria-label="Navigasi utama mobile"
            className="lg:hidden fixed inset-x-3 bottom-3 z-40 mx-auto grid max-w-md grid-cols-5 items-center gap-1 rounded-2xl border border-white/15 bg-forest-950/95 p-1.5 shadow-elevated backdrop-blur-md"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tabAktif === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTabAktif(item.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`rpg-press flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10px] font-bold transition ${
                    active
                      ? "bg-emerald-400 text-forest-950 shadow-sm"
                      : "text-emerald-100/75 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {/* Toast Notification + Undo */}
      {toast && (
        <div className="fixed inset-x-4 sm:inset-x-auto sm:right-5 bottom-24 lg:bottom-6 z-50 flex items-center justify-between gap-3 rounded-2xl bg-forest-950 px-4 py-3 text-xs font-semibold text-white shadow-elevated">
          <span>{toast.pesan}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.onUndo;
                setToast(null);
                fn();
              }}
              className="rounded-lg bg-white/15 px-2.5 py-1 text-emerald-300 transition hover:bg-white/25"
            >
              Urungkan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
