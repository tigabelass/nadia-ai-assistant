"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Maximize2,
  Minimize2,
  MessageCircle,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";

const MOOD_TO_EXPR = {
  senang: "笑顔",
  semangat: "にこ",
  peduli: "困り",
  mikir: "ジト目",
};

const EXPR_PILLS = [
  { id: "auto", label: "Auto", expr: null },
  { id: "cool", label: "Cool", expr: "通常" },
  { id: "senyum", label: "Senyum", expr: "笑顔" },
  { id: "smirk", label: "Smirk", expr: "にやり" },
  { id: "wink", label: "Wink", expr: "ウインク" },
  { id: "peduli", label: "Peduli", expr: "困り" },
  { id: "roast", label: "Roast", expr: "蔑む" },
];

const SAPA_LINES = [
  "Halo Aldo! Semangat terus ya hari ini, aku jagain tugas sama kantongmu nih!",
  "Slay banget do! Jangan lupa minum air putih sama jaga ritme kerja ya!",
  "Hii bestie! Mau beresin tugas dulu atau cek saldo harian kita?",
];

// Koleksi yapping random Gen-Z Nadia biar berasa ditemenin VTuber hidup di kamar
const YAPPING_POOL = [
  {
    expr: "ぽかん",
    text: "Eh do, random banget sih, tapi menurutmu nasi padang dibungkus tuh beneran lebih banyak apa cuma sugesti kita doang ya?",
  },
  {
    expr: "にやり",
    text: "Enak juga ya berdiri di dalam layar gini, nggak kena macet, nggak kehujanan... paling pegel berdiri dikit doang sih.",
  },
  {
    expr: "ジト目",
    text: "Jangan diem aja dong do, aku berasa kayak manekin etalase toko nih kalo dicuekin terus dari tadi.",
  },
  {
    expr: "困り",
    text: "Tiba-tiba kepikiran seblak kuah pedes deh... eh tapi aku kan AI ya, mana bisa makan kerupuk basah.",
  },
  {
    expr: "ウインク",
    text: "Kamu lagi fokus beneran apa lagi bengong mikirin masa depan nih? Serius amat mukanya aku liatin.",
  },
  {
    expr: "にこ",
    text: "Jujur hoodie item tuh outfit paling aman sedunia nggak sih, mau dipake tiap hari juga tetep aja keliatan keren.",
  },
  {
    expr: "ジト目",
    text: "Eh tegakin punggung dulu bentar do, duduk bungkuk mulu depan layar nanti jompo dini lho.",
  },
  {
    expr: "にやり",
    text: "Kadang aku heran deh, duit tuh keluarnya cepet banget kayak belut, giliran masuknya pelan kayak siput.",
  },
  {
    expr: "笑顔",
    text: "Sepi amat nih ruangan, untung ada aku yang rajin yapping sendiri biar kamu nggak ngantuk!",
  },
  {
    expr: "蔑む",
    text: "Plis jangan tiba-tiba buka aplikasi belanja terus checkout barang aneh-aneh ya, aku pantau saldo harianmu nih.",
  },
  {
    expr: "にこ",
    text: "Minum air putih dulu gih seteguk dua teguk, jangan nunggu haus banget baru minum ya do.",
  },
  {
    expr: "てへ",
    text: "Eh tadi aku mau ngomong sesuatu yang penting banget... lah malah lupa sendiri kan jadinya, kebanyakan mikir sih.",
  },
  {
    expr: "ウインク",
    text: "Santai aja kali do, nggak harus sempurna semua hari ini, yang penting jalan selangkah demi selangkah.",
  },
  {
    expr: "ジト目",
    text: "Ngeliatin kursor kamu mondar-mandir dari tadi lumayan bikin leher sama mata aku olahraga juga nih.",
  },
  {
    expr: "笑顔",
    text: "Kira-kira kalo aku ikut sparing badminton malem-malem bakal jago smash apa malah nyangkut net mulu ya?",
  },
  {
    expr: "困り",
    text: "Kalo kepala udah mulai ngebul jangan dipaksa terus ya, istirahat lima menit juga nggak bikin dunia runtuh kok.",
  },
  {
    expr: "にやり",
    text: "Jangan lupa kedip do, natap layar serius amat sampe kayak lagi adu tatap sama monitor.",
  },
  {
    expr: "にこ",
    text: "Enak ya jadi manusia bisa ngopi sore sambil dengerin lagu... aku mah cemilannya listrik sama kuota internet doang.",
  },
];

const XP_CHEER_LINE = "Slay banget Aldo! XP kamu nambah lagi nih, semangat terus ya!";

function pecahKalimatStreaming(rawText) {
  const bersih = String(rawText || "")
    .split(/\n+⚡\s*Aksi\b/i)[0]
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 340);
  if (!bersih) return [];
  if (bersih.length <= 85) return [bersih];

  const kalimat = bersih
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => /[a-zA-Z0-9]/.test(s));

  if (kalimat.length === 0) return [bersih];

  const chunks = [];
  const first = kalimat[0];
  if (first.length <= 85) {
    chunks.push(first);
  } else {
    const komaIdx = first.indexOf(", ");
    if (komaIdx >= 15 && komaIdx <= 80) {
      chunks.push(first.slice(0, komaIdx + 1).trim());
      kalimat[0] = first.slice(komaIdx + 2).trim();
      kalimat.unshift("");
    } else {
      const cut = first.lastIndexOf(" ", 78);
      chunks.push(first.slice(0, cut > 20 ? cut : 78).trim());
      kalimat[0] = first.slice(cut > 20 ? cut + 1 : 78).trim();
      kalimat.unshift("");
    }
  }

  let buf = "";
  for (const s of kalimat.slice(1)) {
    if (!s) continue;
    if (!buf) {
      buf = s;
    } else if ((buf + " " + s).length <= 165) {
      buf += " " + s;
    } else {
      chunks.push(buf);
      buf = s;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.slice(0, 3);
}

export default function NadiaVtuberStage({
  apiBase = "",
  adminPin = "",
  mood = "semangat",
  level = 1,
  sisaTugas = 0,
  totalTugas = 0,
  jamTidur = 0,
  persenBudget = 0,
  speechEvent = null,
  onToast,
}) {
  const stageRef = useRef(null);
  const iframeRef = useRef(null);
  const sapaIdxRef = useRef(0);
  const yapDeckRef = useRef([]);
  const ttsCacheRef = useRef(new Map());
  const ttsRunIdRef = useRef(0);
  const ttsAbortRef = useRef(null);
  const prewarmedRef = useRef(false);
  const visibleRef = useRef(true);
  const pendingGestureLineRef = useRef(null);
  const bubbleTimerRef = useRef(null);

  const [ready, setReady] = useState(false);
  const [framing, setFraming] = useState("full");
  const [motionMode, setMotionMode] = useState("mouse");
  const [exprChoice, setExprChoice] = useState("auto");
  const [micOn, setMicOn] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [yapOn, setYapOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [bubbleText, setBubbleText] = useState("");

  const voiceOnRef = useRef(voiceOn);
  const yapOnRef = useRef(yapOn);
  const speakingRef = useRef(speaking);
  const loadingVoiceRef = useRef(loadingVoice);
  const adminPinRef = useRef(adminPin);
  const exprChoiceRef = useRef(exprChoice);
  const contextRef = useRef({ sisaTugas, totalTugas, jamTidur, persenBudget, mood });

  useEffect(() => { voiceOnRef.current = voiceOn; }, [voiceOn]);
  useEffect(() => { yapOnRef.current = yapOn; }, [yapOn]);
  useEffect(() => { speakingRef.current = speaking; }, [speaking]);
  useEffect(() => { loadingVoiceRef.current = loadingVoice; }, [loadingVoice]);
  useEffect(() => { adminPinRef.current = adminPin; }, [adminPin]);
  useEffect(() => { exprChoiceRef.current = exprChoice; }, [exprChoice]);
  useEffect(() => {
    contextRef.current = { sisaTugas, totalTugas, jamTidur, persenBudget, mood };
  }, [sisaTugas, totalTugas, jamTidur, persenBudget, mood]);

  useEffect(() => {
    try {
      if (localStorage.getItem("nadiaVoiceOut") === "0") setVoiceOn(false);
      if (localStorage.getItem("nadiaYapAuto") === "0") setYapOn(false);
    } catch {}
  }, []);

  function showBubble(text, holdMs = 7000) {
    const clean = String(text || "").split(/\n+⚡\s*Aksi\b/i)[0].trim();
    setBubbleText(clean.length > 135 ? clean.slice(0, 132) + "..." : clean);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    if (holdMs > 0) {
      bubbleTimerRef.current = setTimeout(() => setBubbleText(""), holdMs);
    }
  }

  function callCtrl(fn) {
    const win = iframeRef.current?.contentWindow;
    if (win && win.__nadiaCtrl) {
      return fn(win.__nadiaCtrl);
    }
    return undefined;
  }

  async function ambilBufferTts(potongan, signal) {
    const cached = ttsCacheRef.current.get(potongan);
    if (cached) return cached;

    const res = await fetch(`${apiBase}/api/tts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Pin": adminPinRef.current,
      },
      body: JSON.stringify({ teks: potongan, voice: "Aoede", format: "wav", fast: true, v: 3 }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    if (ttsCacheRef.current.size >= 40) {
      const oldest = ttsCacheRef.current.keys().next().value;
      ttsCacheRef.current.delete(oldest);
    }
    ttsCacheRef.current.set(potongan, buf);
    return buf;
  }

  function ambilSatuYapping() {
    const ctx = contextRef.current;
    const jam = new Date().getHours();
    const kontekstual = [];
    if (jam >= 22 || jam < 4) {
      kontekstual.push({
        expr: "ジト目",
        text: "Eh udah larut malem nih do... habis ini tidur ya, jangan keasyikan scroll sampe subuh lagi lho.",
      });
    }
    if (ctx.sisaTugas > 0 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "ウインク",
        text: `Btw tugas kamu masih sisa ${ctx.sisaTugas} lagi tuh do, sikat satu yang paling gampang dulu yuk biar lega!`,
      });
    }
    if (ctx.totalTugas > 0 && ctx.sisaTugas === 0 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "笑顔",
        text: "Semua tugas hari ini udah ludes beres lho, bangga banget sih aku liatnya, selamat bersantai ria bestie!",
      });
    }
    if (ctx.jamTidur > 0 && ctx.jamTidur < 6 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "困り",
        text: `Tidurmu baru ${ctx.jamTidur} jam hari ini do, pelan-pelan aja kerjanya ya jangan kebanyakan kafein.`,
      });
    }
    if (ctx.persenBudget >= 85 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "蔑む",
        text: `Eits inget ya, budget bulan ini udah kepake ${ctx.persenBudget} persen nih, tahan dulu godaan jajannya!`,
      });
    }

    if (kontekstual.length > 0 && Math.random() < 0.35) {
      return kontekstual[Math.floor(Math.random() * kontekstual.length)];
    }

    if (yapDeckRef.current.length === 0) {
      const deck = [...YAPPING_POOL];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      yapDeckRef.current = deck;
    }
    return yapDeckRef.current.pop();
  }

  // Unlock Web Audio otomatis pada sentuhan / klik / ketikan pertama di mana pun pada halaman!
  useEffect(() => {
    if (!ready) return;
    function onFirstGesture() {
      callCtrl((c) => c.unlockAudio?.());
      if (pendingGestureLineRef.current && !speakingRef.current && voiceOnRef.current) {
        const pending = pendingGestureLineRef.current;
        pendingGestureLineRef.current = null;
        ucapkanDenganSuara(pending.text, pending.expr);
      }
    }
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    window.addEventListener("keydown", onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, [ready]);

  // Pre-warm suara sapaan + yapping pertama begitu dashboard terbuka
  useEffect(() => {
    if (!ready || !adminPin || !voiceOn || prewarmedRef.current) return;
    prewarmedRef.current = true;
    const ctrl = new AbortController();
    const timers = [];
    const lines = [SAPA_LINES[0], YAPPING_POOL[0].text, YAPPING_POOL[2].text, XP_CHEER_LINE];
    lines.forEach((line, idx) => {
      const chunks = pecahKalimatStreaming(line);
      const t = setTimeout(() => {
        chunks.forEach((ch) => {
          ambilBufferTts(ch, ctrl.signal).catch(() => {});
        });
      }, idx * 950);
      timers.push(t);
    });
    return () => {
      ctrl.abort();
      timers.forEach(clearTimeout);
    };
  }, [ready, adminPin, voiceOn]);

  // Mesin Auto-Yapping Nadia: spontan ngoceh santai tanpa harus diklik!
  useEffect(() => {
    if (!ready || !adminPin || !yapOn) return;
    let timerId = null;
    let cancelled = false;

    function jadwalkanYapBerikutnya(delayMs) {
      timerId = setTimeout(async () => {
        if (cancelled) return;
        const fokusInput =
          typeof document !== "undefined" &&
          ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "");

        if (
          !document.hidden &&
          visibleRef.current &&
          yapOnRef.current &&
          !speakingRef.current &&
          !loadingVoiceRef.current &&
          !fokusInput
        ) {
          const item = ambilSatuYapping();
          if (item) {
            callCtrl((c) => c.nod());
            await ucapkanDenganSuara(item.text, item.expr);
          }
        }
        if (!cancelled) {
          // Jeda natural acak 22 - 36 detik setelah selesai ngoceh agar terasa hidup & nggak robotik
          const nextDelay = 22000 + Math.floor(Math.random() * 14000);
          jadwalkanYapBerikutnya(nextDelay);
        }
      }, delayMs);
    }

    // Ocehan pertama langsung keluar 2.8 detik setelah panggung siap!
    jadwalkanYapBerikutnya(2800);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [ready, adminPin, yapOn]);

  function putarSatuChunk(audioBuf) {
    return new Promise((resolve, reject) => {
      const p = callCtrl((c) => c.playAudio(audioBuf, () => resolve()));
      if (!p) {
        resolve();
        return;
      }
      Promise.resolve(p).catch(reject);
    });
  }

  async function ucapkanDenganSuara(teks, tempExpr = null) {
    const kalimat = String(teks || "").trim();
    if (!kalimat) return;

    if (tempExpr && exprChoiceRef.current === "auto") {
      callCtrl((c) => c.setExpr(tempExpr));
    }
    showBubble(kalimat, 0);

    if (!voiceOnRef.current || !adminPinRef.current) {
      callCtrl((c) => c.speak(kalimat));
      showBubble(kalimat, 6500);
      return;
    }

    const runId = ++ttsRunIdRef.current;
    if (ttsAbortRef.current) ttsAbortRef.current.abort();
    const abortCtrl = new AbortController();
    ttsAbortRef.current = abortCtrl;
    callCtrl((c) => c.stopAudio());

    const chunks = pecahKalimatStreaming(kalimat);
    if (!chunks.length) return;

    const firstCached = ttsCacheRef.current.has(chunks[0]);
    if (!firstCached) setLoadingVoice(true);

    const chunkPromises = chunks.map((ch) => ambilBufferTts(ch, abortCtrl.signal));

    try {
      for (let i = 0; i < chunkPromises.length; i++) {
        const buf = await chunkPromises[i];
        if (abortCtrl.signal.aborted || ttsRunIdRef.current !== runId) return;
        setLoadingVoice(false);
        setSpeaking(true);
        await putarSatuChunk(buf);
        if (abortCtrl.signal.aborted || ttsRunIdRef.current !== runId) return;
      }
      if (ttsRunIdRef.current === runId) {
        setSpeaking(false);
        showBubble(kalimat, 3500);
        if (tempExpr && exprChoiceRef.current === "auto") {
          callCtrl((c) => c.setExpr(MOOD_TO_EXPR[contextRef.current.mood] || "にこ"));
        }
      }
    } catch (err) {
      if (err?.name === "AbortError" || ttsRunIdRef.current !== runId) return;
      setLoadingVoice(false);
      setSpeaking(false);
      // Jika browser menahan autoplay sebelum klik pertama, gerakkan mulut + simpan untuk langsung bunyi di sentuhan pertama!
      if (String(err?.message || "").includes("AUDIO_SUSPENDED")) {
        pendingGestureLineRef.current = { text: kalimat, expr: tempExpr };
      }
      callCtrl((c) => c.speak(kalimat));
      showBubble(kalimat, 6000);
    }
  }

  // Listen for iframe ready & tap events
  useEffect(() => {
    function onMsg(ev) {
      if (!ev?.data) return;
      if (ev.data.type === "nadia-vtuber-ready") {
        setReady(true);
      } else if (ev.data.type === "nadia-vtuber-tap") {
        pendingGestureLineRef.current = null;
        const item = ambilSatuYapping();
        ucapkanDenganSuara(item.text, item.expr);
      }
    }
    window.addEventListener("message", onMsg);
    const pollId = setInterval(() => {
      if (iframeRef.current?.contentWindow?.__nadiaCtrl?.ready) {
        setReady(true);
        clearInterval(pollId);
      }
    }, 250);
    return () => {
      window.removeEventListener("message", onMsg);
      clearInterval(pollId);
    };
  }, []);

  // Forward dashboard pointer coordinates so Nadia looks toward user's cursor anywhere on screen
  useEffect(() => {
    if (!ready || motionMode !== "mouse") return;
    let raf = 0;
    function onMove(e) {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = stageRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.36;
        const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / Math.max(window.innerWidth * 0.45, 220)));
        const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / Math.max(window.innerHeight * 0.45, 220)));
        callCtrl((c) => c.setMouse(nx, ny));
      });
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ready, motionMode]);

  // Pause WebGL render loop & yapping when scrolled off-screen
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        callCtrl((c) => c.setPaused(!entry.isIntersecting));
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [ready]);

  // Sync expression with dashboard/chat mood when in "auto" expression mode & not mid-yapping
  useEffect(() => {
    if (!ready || speaking) return;
    if (exprChoice === "auto") {
      const targetExpr = MOOD_TO_EXPR[mood] || "通常";
      callCtrl((c) => c.setExpr(targetExpr));
    }
  }, [ready, mood, exprChoice, speaking]);

  // Trigger live voice + formant lip-sync + expression whenever Nadia replies in chat or celebrates XP
  useEffect(() => {
    if (!ready || !speechEvent?.id) return;
    pendingGestureLineRef.current = null;
    if (speechEvent.nod) callCtrl((c) => c.nod());
    if (speechEvent.text) {
      ucapkanDenganSuara(speechEvent.text, MOOD_TO_EXPR[speechEvent.mood] || "にこ");
    }
  }, [ready, speechEvent]);

  function handleFramingToggle() {
    const next = framing === "full" ? "bust" : "full";
    setFraming(next);
    callCtrl((c) => c.setFraming(next));
  }

  function handleYapToggle() {
    const next = !yapOn;
    setYapOn(next);
    try {
      localStorage.setItem("nadiaYapAuto", next ? "1" : "0");
    } catch {}
    onToast?.(
      next
        ? "Mode Yapping Nadia aktif! Nadia bakal spontan ngoceh nemenin kamu."
        : "Mode Yapping otomatis dimatikan."
    );
  }

  function handleSelectExpr(pill) {
    setExprChoice(pill.id);
    if (pill.id === "auto") {
      callCtrl((c) => c.setExpr(MOOD_TO_EXPR[mood] || "通常"));
    } else if (pill.expr) {
      if (motionMode === "demo") {
        setMotionMode("mouse");
        callCtrl((c) => c.setMode("mouse"));
      }
      callCtrl((c) => c.setExpr(pill.expr));
    }
  }

  async function handleMicToggle() {
    const next = !micOn;
    const ok = await callCtrl((c) => c.setMic(next));
    setMicOn(Boolean(ok));
    if (next && !ok) {
      onToast?.("Izin mikrofon belum aktif di browser.");
    } else {
      onToast?.(ok ? "Mic Lip-Sync Nadia aktif!" : "Mic Lip-Sync dimatikan.");
    }
  }

  function handleVoiceToggle() {
    const next = !voiceOn;
    setVoiceOn(next);
    try {
      localStorage.setItem("nadiaVoiceOut", next ? "1" : "0");
    } catch {}
    if (!next) {
      ttsRunIdRef.current += 1;
      if (ttsAbortRef.current) ttsAbortRef.current.abort();
      callCtrl((c) => c.stopAudio());
      setSpeaking(false);
      setLoadingVoice(false);
      onToast?.("Suara Nadia di-mute (tetap yapping pakai teks bubble).");
    } else {
      callCtrl((c) => c.unlockAudio?.());
      onToast?.("Suara Nadia aktif!");
    }
  }

  function handleSapa() {
    pendingGestureLineRef.current = null;
    callCtrl((c) => {
      c.unlockAudio?.();
      c.nod();
    });
    const item = ambilSatuYapping();
    ucapkanDenganSuara(item.text, item.expr);
  }

  return (
    <div
      ref={stageRef}
      className="rpg-card rpg-surface relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-white/85 bg-gradient-to-b from-emerald-50/75 via-white/90 to-amber-50/60 p-3.5 sm:p-4 shadow-pop backdrop-blur-md min-h-[330px] sm:min-h-[370px]"
    >
      {/* Top Status & Controls */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-forest-900 border border-emerald-200/80 shadow-sm rpg-surface-soft">
          <span
            className={`h-2 w-2 rounded-full ${
              speaking ? "bg-amber-500 animate-ping" : "bg-emerald-500 animate-pulse"
            }`}
          />
          <span>{speaking ? "Nadia Yapping..." : "Nadia 2D Live"}</span>
          <span className="rounded-full bg-forest-950 px-1.5 py-0.2 text-[10px] text-amber-300">
            Lv.{level}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleYapToggle}
            aria-pressed={yapOn}
            title={yapOn ? "Auto-Yapping Aktif (Klik untuk tenang)" : "Auto-Yapping Mati (Klik untuk nyalakan)"}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border transition ${
              yapOn
                ? "bg-forest-900 text-white border-forest-900 shadow-sm"
                : "bg-white/90 text-slate-500 border-slate-200/80 hover:text-forest-900 rpg-surface-soft"
            }`}
          >
            <MessageCircle className="h-2.5 w-2.5" />
            {yapOn ? "Yap ON" : "Yap OFF"}
          </button>
          <button
            type="button"
            onClick={handleSapa}
            disabled={loadingVoice}
            aria-label="Pancing Nadia ngoceh lagi sekarang"
            title="Pancing Nadia Yapping Sekarang"
            className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-forest-900 border border-slate-200/80 transition hover:bg-emerald-50 disabled:opacity-60 rpg-surface-soft"
          >
            {loadingVoice ? (
              <Loader2 className="h-3 w-3 animate-spin text-emerald-600" />
            ) : (
              <Sparkles className="h-3 w-3 text-emerald-600" />
            )}
            Yap!
          </button>
          <button
            type="button"
            onClick={handleVoiceToggle}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? "Matikan suara Nadia" : "Nyalakan suara Nadia"}
            title={voiceOn ? "Suara Nadia: ON (Klik untuk Mute)" : "Suara Nadia: Mute (Klik untuk ON)"}
            className={`inline-flex items-center justify-center rounded-full p-1.5 border transition ${
              voiceOn
                ? "bg-emerald-50 text-emerald-800 border-emerald-300 shadow-sm"
                : "bg-white/90 text-slate-400 border-slate-200/80 hover:text-forest-900 rpg-surface-soft"
            }`}
          >
            {voiceOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={handleMicToggle}
            aria-pressed={micOn}
            aria-label={micOn ? "Matikan mikrofon lip-sync" : "Nyalakan mikrofon lip-sync"}
            title="Lip-Sync Mikrofon Kamu"
            className={`inline-flex items-center justify-center rounded-full p-1.5 border transition ${
              micOn
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white/90 text-slate-600 border-slate-200/80 hover:text-forest-900 rpg-surface-soft"
            }`}
          >
            {micOn ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={handleFramingToggle}
            aria-label={framing === "full" ? "Zoom ke setengah badan" : "Tampilkan seluruh badan"}
            title={framing === "full" ? "Zoom Close-Up" : "Full-Body"}
            className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-forest-900 border border-slate-200/80 transition hover:bg-amber-50 rpg-surface-soft"
          >
            {framing === "full" ? (
              <>
                <Maximize2 className="h-3 w-3 text-amber-600" />
                Close-Up
              </>
            ) : (
              <>
                <Minimize2 className="h-3 w-3 text-emerald-600" />
                Full Body
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Transparent WebGL2 Canvas Stage */}
      <div className="relative flex-1 min-h-[245px] sm:min-h-[280px] w-full flex items-center justify-center">
        {framing === "full" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-1/2 h-4 w-28 -translate-x-1/2 rounded-full bg-forest-950/15 blur-md"
          />
        )}

        {!ready && (
          <div
            role="status"
            aria-busy="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2"
          >
            <img
              src={`/nadia/${mood}.jpg`}
              alt="Memuat Nadia Live 2D"
              className="h-20 w-20 rounded-2xl object-cover border-2 border-emerald-300 shadow-sm animate-float"
            />
            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-forest-900 border border-emerald-200/70 shadow-sm">
              <Sparkles className="h-3 w-3 text-emerald-500 animate-spin" />
              Menyiapkan Nadia 2D Live...
            </span>
          </div>
        )}

        <iframe
          ref={iframeRef}
          title="Avatar Interaktif 2D Nadia"
          src="/vtuber/embed.html?model=nadia&ui=0&bg=transparent&mode=mouse&embed=1&framing=full"
          className={`absolute inset-0 h-full w-full border-0 bg-transparent transition-opacity duration-500 ${
            ready ? "opacity-100" : "opacity-0"
          }`}
          allow="microphone; autoplay"
        />

        {/* Floating VTuber Subtitle Bubble saat Nadia lagi yapping / ngomong */}
        {bubbleText && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-2.5 bottom-2 z-20 mx-auto max-w-sm rounded-2xl border border-emerald-200/90 bg-white/95 px-3 py-2 text-center text-[11px] font-semibold leading-snug text-forest-950 shadow-pop backdrop-blur-md animate-modal-in rpg-surface"
          >
            &ldquo;{bubbleText}&rdquo;
          </div>
        )}
      </div>

      {/* Bottom Expression Pills */}
      <div className="relative z-10 flex items-center gap-1 overflow-x-auto no-scrollbar pt-1">
        {EXPR_PILLS.map((pill) => {
          const active = exprChoice === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => handleSelectExpr(pill)}
              aria-pressed={active}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                active
                  ? "bg-forest-900 text-white shadow-sm"
                  : "bg-white/85 text-slate-600 border border-slate-200/80 hover:border-emerald-300 hover:text-forest-900 rpg-surface-soft"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
