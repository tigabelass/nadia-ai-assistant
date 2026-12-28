"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Mic, MicOff, Sparkles, Volume2 } from "lucide-react";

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

export default function NadiaVtuberStage({
  mood = "semangat",
  level = 1,
  speechEvent = null,
  onToast,
}) {
  const stageRef = useRef(null);
  const iframeRef = useRef(null);
  const sapaIdxRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [framing, setFraming] = useState("full");
  const [motionMode, setMotionMode] = useState("mouse");
  const [exprChoice, setExprChoice] = useState("auto");
  const [micOn, setMicOn] = useState(false);

  function callCtrl(fn) {
    const win = iframeRef.current?.contentWindow;
    if (win && win.__nadiaCtrl) {
      return fn(win.__nadiaCtrl);
    }
    return undefined;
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
        callCtrl((c) => c.speak(line));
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

  // Trigger live lip-sync + expression whenever Nadia replies in chat or celebrates XP
  useEffect(() => {
    if (!ready || !speechEvent?.id) return;
    callCtrl((c) => {
      if (speechEvent.mood && exprChoice === "auto") {
        c.setExpr(MOOD_TO_EXPR[speechEvent.mood] || "にこ");
      }
      if (speechEvent.nod) c.nod();
      if (speechEvent.text) c.speak(speechEvent.text);
    });
  }, [ready, speechEvent, exprChoice]);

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

  function handleSapa() {
    const line = SAPA_LINES[sapaIdxRef.current % SAPA_LINES.length];
    sapaIdxRef.current += 1;
    callCtrl((c) => {
      c.nod();
      c.speak(line);
    });
  }

  return (
    <div
      ref={stageRef}
      className="rpg-card rpg-surface relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-white/85 bg-gradient-to-b from-emerald-50/75 via-white/90 to-amber-50/60 p-3.5 sm:p-4 shadow-pop backdrop-blur-md min-h-[320px] sm:min-h-[360px]"
    >
      {/* Top Status & Camera Framing Bar */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-forest-900 border border-emerald-200/80 shadow-sm rpg-surface-soft">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Nadia 2D Live</span>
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
            aria-label="Sapa Nadia dengan gerakan dan lip-sync"
            title="Sapa Nadia"
            className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-forest-900 border border-slate-200/80 transition hover:bg-emerald-50 rpg-surface-soft"
          >
            <Volume2 className="h-3 w-3 text-emerald-600" />
            Sapa
          </button>
          <button
            type="button"
            onClick={handleMicToggle}
            aria-pressed={micOn}
            aria-label={micOn ? "Matikan mikrofon lip-sync" : "Nyalakan mikrofon lip-sync"}
            title="Lip-Sync Mikrofon"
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
        {/* Ground shadow under sneakers in Full-Body view */}
        {framing === "full" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-1/2 h-4 w-28 -translate-x-1/2 rounded-full bg-forest-950/15 blur-md"
          />
        )}

        {/* Fallback / Skeleton while WebGL2 textures stream in */}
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
          allow="microphone"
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
