"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Maximize2,
  Minimize2,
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

const XP_CHEER_LINE = "Slay banget Aldo! XP kamu nambah lagi nih, semangat terus ya!";

// Pecah balasan panjang menjadi kalimat pertama yang pendek (biar mulai ngomong <0.7 detik!)
// diikuti kalimat selanjutnya yang di-prefetch paralel di belakang layar.
function pecahKalimatStreaming(rawText) {
  const bersih = String(rawText || "")
    .split(/\n+⚡\s*Aksi\b/i)[0]
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 340);
  if (!bersih) return [];
  if (bersih.length <= 80) return [bersih];

  const kalimat = bersih
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => /[a-zA-Z0-9]/.test(s));

  if (kalimat.length === 0) return [bersih];

  const chunks = [];
  // Pastikan chunk pertama pendek (<= 85 karakter) agar Time-To-First-Audio super cepat
  const first = kalimat[0];
  if (first.length <= 85) {
    chunks.push(first);
  } else {
    const komaIdx = first.indexOf(", ");
    if (komaIdx >= 15 && komaIdx <= 80) {
      chunks.push(first.slice(0, komaIdx + 1).trim());
      kalimat[0] = first.slice(komaIdx + 2).trim();
      kalimat.unshift(""); // placeholder untuk slice(1)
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
  speechEvent = null,
  onToast,
}) {
  const stageRef = useRef(null);
  const iframeRef = useRef(null);
  const sapaIdxRef = useRef(0);
  const ttsCacheRef = useRef(new Map());
  const ttsRunIdRef = useRef(0);
  const ttsAbortRef = useRef(null);
  const prewarmedRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [framing, setFraming] = useState("full");
  const [motionMode, setMotionMode] = useState("mouse");
  const [exprChoice, setExprChoice] = useState("auto");
  const [micOn, setMicOn] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [loadingVoice, setLoadingVoice] = useState(false);

  const voiceOnRef = useRef(voiceOn);
  const adminPinRef = useRef(adminPin);
  useEffect(() => {
    voiceOnRef.current = voiceOn;
  }, [voiceOn]);
  useEffect(() => {
    adminPinRef.current = adminPin;
  }, [adminPin]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("nadiaVoiceOut");
      if (saved === "0") setVoiceOn(false);
    } catch {}
  }, []);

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
    if (ttsCacheRef.current.size >= 30) {
      const oldest = ttsCacheRef.current.keys().next().value;
      ttsCacheRef.current.delete(oldest);
    }
    ttsCacheRef.current.set(potongan, buf);
    return buf;
  }

  // Pre-warm suara sapaan di latar belakang begitu PIN terbuka agar klik Sapa pertama 0ms instan!
  useEffect(() => {
    if (!ready || !adminPin || !voiceOn || prewarmedRef.current) return;
    prewarmedRef.current = true;
    const ctrl = new AbortController();
    const timers = [];
    const lines = [...SAPA_LINES, XP_CHEER_LINE];
    lines.forEach((line, idx) => {
      const chunks = pecahKalimatStreaming(line);
      const t = setTimeout(() => {
        chunks.forEach((ch) => {
          ambilBufferTts(ch, ctrl.signal).catch(() => {});
        });
      }, idx * 900);
      timers.push(t);
    });
    return () => {
      ctrl.abort();
      timers.forEach(clearTimeout);
    };
  }, [ready, adminPin, voiceOn]);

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

  async function ucapkanDenganSuara(teks) {
    const kalimat = String(teks || "").trim();
    if (!kalimat) return;

    if (!voiceOnRef.current || !adminPinRef.current) {
      callCtrl((c) => c.speak(kalimat));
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

    // Tembak SEMUA potongan kalimat secara paralel sehingga kalimat ke-2 siap saat kalimat ke-1 sedang diucapkan!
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
      }
    } catch (err) {
      if (err?.name === "AbortError" || ttsRunIdRef.current !== runId) return;
      setLoadingVoice(false);
      setSpeaking(false);
      callCtrl((c) => c.speak(kalimat));
    }
  }

  // Listen for iframe ready & tap events
  useEffect(() => {
    function onMsg(ev) {
      if (!ev?.data) return;
      if (ev.data.type === "nadia-vtuber-ready") {
        setReady(true);
      } else if (ev.data.type === "nadia-vtuber-tap") {
        const line = SAPA_LINES[sapaIdxRef.current % SAPA_LINES.length];
        sapaIdxRef.current += 1;
        ucapkanDenganSuara(line);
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

  // Pause WebGL render loop when scrolled off-screen to save GPU & mobile battery
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        callCtrl((c) => c.setPaused(!entry.isIntersecting));
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [ready]);

  // Sync expression with dashboard/chat mood when in "auto" expression mode
  useEffect(() => {
    if (!ready) return;
    if (exprChoice === "auto") {
      const targetExpr = MOOD_TO_EXPR[mood] || "通常";
      callCtrl((c) => c.setExpr(targetExpr));
    }
  }, [ready, mood, exprChoice]);

  // Trigger live voice + formant lip-sync + expression whenever Nadia replies in chat or celebrates XP
  useEffect(() => {
    if (!ready || !speechEvent?.id) return;
    callCtrl((c) => {
      if (speechEvent.mood && exprChoice === "auto") {
        c.setExpr(MOOD_TO_EXPR[speechEvent.mood] || "にこ");
      }
      if (speechEvent.nod) c.nod();
    });
    if (speechEvent.text) {
      ucapkanDenganSuara(speechEvent.text);
    }
  }, [ready, speechEvent]);

  function handleFramingToggle() {
    const next = framing === "full" ? "bust" : "full";
    setFraming(next);
    callCtrl((c) => c.setFraming(next));
  }

  function handleModeToggle() {
    const next = motionMode === "mouse" ? "demo" : "mouse";
    setMotionMode(next);
    callCtrl((c) => c.setMode(next));
    onToast?.(next === "demo" ? "Nadia mode gerak mandiri (Auto Live)" : "Nadia mengikuti arah kursormu");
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
      onToast?.("Suara Nadia di-mute (mode lip-sync hening).");
    } else {
      onToast?.("Suara Nadia aktif! Klik Sapa atau chat buat dengar suaranya.");
    }
  }

  function handleSapa() {
    const line = SAPA_LINES[sapaIdxRef.current % SAPA_LINES.length];
    sapaIdxRef.current += 1;
    callCtrl((c) => c.nod());
    ucapkanDenganSuara(line);
  }

  return (
    <div
      ref={stageRef}
      className="rpg-card rpg-surface relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-white/85 bg-gradient-to-b from-emerald-50/75 via-white/90 to-amber-50/60 p-3.5 sm:p-4 shadow-pop backdrop-blur-md min-h-[320px] sm:min-h-[360px]"
    >
      {/* Top Status & Camera Framing Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-forest-900 border border-emerald-200/80 shadow-sm rpg-surface-soft">
          <span
            className={`h-2 w-2 rounded-full ${
              speaking ? "bg-amber-500 animate-ping" : "bg-emerald-500 animate-pulse"
            }`}
          />
          <span>{speaking ? "Nadia Bicara..." : "Nadia 2D Live"}</span>
          <span className="rounded-full bg-forest-950 px-1.5 py-0.2 text-[10px] text-amber-300">
            Lv.{level}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleModeToggle}
            aria-pressed={motionMode === "demo"}
            title="Ganti mode mengikuti kursor atau gerak mandiri"
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold border transition ${
              motionMode === "demo"
                ? "bg-forest-900 text-white border-forest-900 shadow-sm"
                : "bg-white/90 text-slate-600 border-slate-200/80 hover:text-forest-900 rpg-surface-soft"
            }`}
          >
            {motionMode === "demo" ? "Auto" : "Kursor"}
          </button>
          <button
            type="button"
            onClick={handleSapa}
            disabled={loadingVoice}
            aria-label="Sapa Nadia dengan suara dan gerakan"
            title="Sapa Nadia (dengan Suara)"
            className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-forest-900 border border-slate-200/80 transition hover:bg-emerald-50 disabled:opacity-60 rpg-surface-soft"
          >
            {loadingVoice ? (
              <Loader2 className="h-3 w-3 animate-spin text-emerald-600" />
            ) : (
              <Sparkles className="h-3 w-3 text-emerald-600" />
            )}
            Sapa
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
      <div className="relative flex-1 min-h-[235px] sm:min-h-[270px] w-full flex items-center justify-center">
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
