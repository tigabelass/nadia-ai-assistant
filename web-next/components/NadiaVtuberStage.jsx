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

// Koleksi yapping random Gen-Z Nadia (kalimat pernyataan natural agar TTS 100% stabil & konsisten)
const YAPPING_POOL = [
  {
    expr: "ぽかん",
    text: "Eh do, kadang aku mikir nasi padang dibungkus tuh emang porsinya jauh lebih banyak daripada makan di tempat deh.",
  },
  {
    expr: "にやり",
    text: "Enak juga berdiri di dalam layar gini, nggak kena macet, nggak kehujanan, paling pegel berdiri dikit doang sih.",
  },
  {
    expr: "ジト目",
    text: "Jangan diem aja dong do, aku berasa kayak manekin etalase toko nih kalau dicuekin terus dari tadi.",
  },
  {
    expr: "困り",
    text: "Tiba-tiba kepikiran seblak kuah pedes deh, tapi aku kan asisten virtual ya, mana bisa makan kerupuk basah.",
  },
  {
    expr: "ウインク",
    text: "Muka kamu serius amat depan layar, semoga lagi fokus produktif beneran ya bukan lagi bengong.",
  },
  {
    expr: "にこ",
    text: "Jujur hoodie hitam tuh outfit paling aman sedunia sih, mau dipake tiap hari juga tetep aja keliatan keren.",
  },
  {
    expr: "ジト目",
    text: "Eh tegakin punggung dulu bentar do, duduk bungkuk terus depan layar nanti punggung kamu cepat pegel lho.",
  },
  {
    expr: "にやり",
    text: "Kadang aku heran deh, uang tuh keluarnya cepet banget kayak belut, giliran masuknya pelan kayak siput.",
  },
  {
    expr: "笑顔",
    text: "Sepi amat nih suasana, untung ada aku yang rajin ngoceh sendiri biar kamu nggak ngantuk!",
  },
  {
    expr: "蔑む",
    text: "Jangan tiba-tiba buka aplikasi belanja terus checkout barang aneh-aneh ya, aku pantau terus saldo harianmu nih.",
  },
  {
    expr: "にこ",
    text: "Minum air putih dulu gih seteguk dua teguk, jangan nunggu haus banget baru inget minum ya do.",
  },
  {
    expr: "てへ",
    text: "Eh tadi aku mau ngomong sesuatu yang penting banget, lah malah lupa sendiri kan jadinya.",
  },
  {
    expr: "ウインク",
    text: "Santai aja kali do, nggak harus sempurna semua hari ini, yang penting progres jalan terus dikit-dikit.",
  },
  {
    expr: "ジト目",
    text: "Ngeliatin kursor kamu mondar-mandir dari tadi lumayan bikin leher sama mata aku ikut olahraga juga nih.",
  },
  {
    expr: "笑顔",
    text: "Seru kali ya kalau suatu saat aku bisa ikut sparing badminton malam-malam bareng kamu.",
  },
  {
    expr: "困り",
    text: "Kalau kepala udah mulai penat jangan dipaksa terus ya, istirahat lima menit juga nggak bikin dunia runtuh kok.",
  },
  {
    expr: "にやり",
    text: "Jangan lupa kedip do, natap layar serius amat dari tadi kayak lagi lomba tatap-tatapan sama monitor.",
  },
  {
    expr: "にこ",
    text: "Enak banget ya jadi manusia bisa ngopi santai sambil dengerin lagu, kalau aku cemilannya cuma sinyal internet doang.",
  },
];

function bersihkanUntukUcapDanBubble(rawText, maxChars = 680) {
  const s = String(rawText || "")
    .split(/\n+⚡\s*Aksi\b/i)[0]
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[*_~#>|•]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || s.length <= maxChars) return s;
  const potong = s.slice(0, maxChars);
  const batasKalimat = Math.max(
    potong.lastIndexOf(". "),
    potong.lastIndexOf("! "),
    potong.lastIndexOf("? ")
  );
  if (batasKalimat >= Math.floor(maxChars * 0.45)) {
    return potong.slice(0, batasKalimat + 1).trim();
  }
  const spasiTerakhir = potong.lastIndexOf(" ");
  return (spasiTerakhir > 40 ? potong.slice(0, spasiTerakhir) : potong).trim();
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
  variant = "card",
  pauseAutoYap = false,
}) {
  const stageRef = useRef(null);
  const iframeRef = useRef(null);
  const yapDeckRef = useRef([]);
  const ttsCacheRef = useRef(new Map());
  const ttsRunIdRef = useRef(0);
  const ttsAbortRef = useRef(null);
  const visibleRef = useRef(true);
  const audioUnlockedRef = useRef(false);
  const bubbleTimerRef = useRef(null);
  const quotaCooldownUntilRef = useRef(0);
  const quotaToastShownRef = useRef(false);
  const lastSpeechIdRef = useRef(0);
  const sedangAutoYapRef = useRef(false);
  const lastSpeechActivityRef = useRef(0);
  const pauseAutoYapRef = useRef(pauseAutoYap);

  const [ready, setReady] = useState(false);
  const [framing, setFraming] = useState("full");
  const [exprChoice, setExprChoice] = useState("auto");
  const [micOn, setMicOn] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [yapOn, setYapOn] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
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
    pauseAutoYapRef.current = pauseAutoYap;
    // Begitu panel Chat Nadia dibuka, hentikan monolog auto-yap random yang sedang jalan
    // agar omongan Nadia 100% fokus & sinkron sama obrolan di panel Chat!
    if (pauseAutoYap && sedangAutoYapRef.current) {
      ttsRunIdRef.current += 1;
      if (ttsAbortRef.current) ttsAbortRef.current.abort();
      sedangAutoYapRef.current = false;
      speakingRef.current = false;
      loadingVoiceRef.current = false;
      setSpeaking(false);
      setLoadingVoice(false);
      showBubble("", 0);
      callCtrl((c) => c.stopAudio());
    }
  }, [pauseAutoYap]);
  useEffect(() => {
    contextRef.current = { sisaTugas, totalTugas, jamTidur, persenBudget, mood };
  }, [sisaTugas, totalTugas, jamTidur, persenBudget, mood]);

  useEffect(() => {
    try {
      if (localStorage.getItem("nadiaVoiceOut") === "0") setVoiceOn(false);
      if (localStorage.getItem("nadiaYapAuto") === "0") setYapOn(false);
    } catch {}
  }, []);

  function showBubble(text, holdMs = 0) {
    const clean = String(text || "").trim();
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    setBubbleText(clean);
    if (holdMs > 0 && clean) {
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

  // Satu kalimat utuh = satu request murni suara Aoede (strictVoice: true agar TIDAK PERNAH campur suara robot fallback!)
  async function ambilBufferTtsUtuh(kalimat, signal, dariAutoYap = false) {
    const cached = ttsCacheRef.current.get(kalimat);
    if (cached) return cached;

    if (dariAutoYap && Date.now() < quotaCooldownUntilRef.current) {
      const qErr = new Error("HTTP 429");
      qErr.isQuota = true;
      throw qErr;
    }

    const res = await fetch(`${apiBase}/api/tts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Pin": adminPinRef.current,
      },
      body: JSON.stringify({
        teks: kalimat,
        voice: "Aoede",
        format: "wav",
        strictVoice: true,
        v: 6,
      }),
      signal,
    });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      if (res.status === 429) {
        err.isQuota = true;
        quotaCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
      }
      throw err;
    }
    quotaCooldownUntilRef.current = 0;
    const buf = await res.arrayBuffer();
    if (ttsCacheRef.current.size >= 40) {
      const oldest = ttsCacheRef.current.keys().next().value;
      ttsCacheRef.current.delete(oldest);
    }
    ttsCacheRef.current.set(kalimat, buf);
    return buf;
  }

  function ambilSatuYapping() {
    const ctx = contextRef.current;
    const jam = new Date().getHours();
    const kontekstual = [];
    if (jam >= 22 || jam < 4) {
      kontekstual.push({
        expr: "ジト目",
        text: "Eh udah larut malam nih do, habis ini tidur ya, jangan keasyikan main HP sampai subuh lagi.",
      });
    }
    if (ctx.sisaTugas > 0 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "ウインク",
        text: `Ngomong-ngomong tugas kamu masih sisa ${ctx.sisaTugas} lagi tuh do, cicil satu yang paling ringan dulu yuk biar lega.`,
      });
    }
    if (ctx.totalTugas > 0 && ctx.sisaTugas === 0 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "笑顔",
        text: "Semua tugas hari ini udah beres semua lho, bangga banget aku liatnya, selamat istirahat santai ya!",
      });
    }
    if (ctx.jamTidur > 0 && ctx.jamTidur < 6 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "困り",
        text: `Tidur kamu baru ${ctx.jamTidur} jam hari ini do, pelan-pelan aja kerjanya ya jangan kebanyakan kopi.`,
      });
    }
    if (ctx.persenBudget >= 85 && Math.random() < 0.35) {
      kontekstual.push({
        expr: "蔑む",
        text: `Inget ya do, budget bulan ini udah kepake ${ctx.persenBudget} persen nih, tahan dulu godaan jajannya.`,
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

  // Unlock AudioContext HANYA membuka kunci Web Audio tanpa menembak speech ganda yang bertabrakan dengan tombol klik!
  useEffect(() => {
    if (!ready) return;
    let active = true;

    // Coba cek apakah AudioContext sudah running (mis. pengguna baru saja mengetik PIN di LockScreen!)
    Promise.resolve(callCtrl((c) => c.unlockAudio?.())).then((ok) => {
      if (active && ok) {
        audioUnlockedRef.current = true;
        setAudioUnlocked(true);
      }
    });

    function onUserGesture() {
      Promise.resolve(callCtrl((c) => c.unlockAudio?.())).then((ok) => {
        if (active && ok && !audioUnlockedRef.current) {
          audioUnlockedRef.current = true;
          setAudioUnlocked(true);
        }
      });
    }
    window.addEventListener("pointerdown", onUserGesture, { passive: true });
    window.addEventListener("keydown", onUserGesture, { passive: true });
    return () => {
      active = false;
      window.removeEventListener("pointerdown", onUserGesture);
      window.removeEventListener("keydown", onUserGesture);
    };
  }, [ready]);

  async function ucapkanDenganSuara(rawTeks, tempExpr = null, dariAutoYap = false) {
    const kalimat = bersihkanUntukUcapDanBubble(rawTeks);
    if (!kalimat) return;

    // Jika sedang bicara / baru saja selesai bicara atau panel Chat sedang dibuka, tahan auto-yap random!
    if (
      dariAutoYap &&
      (pauseAutoYapRef.current ||
        speakingRef.current ||
        loadingVoiceRef.current ||
        Date.now() - lastSpeechActivityRef.current < 38000)
    ) {
      return;
    }

    const runId = ++ttsRunIdRef.current;
    if (ttsAbortRef.current) ttsAbortRef.current.abort();
    const abortCtrl = new AbortController();
    ttsAbortRef.current = abortCtrl;
    sedangAutoYapRef.current = dariAutoYap;
    lastSpeechActivityRef.current = Date.now();
    callCtrl((c) => c.stopAudio());
    // Bersihkan bubble kalimat sebelumnya seketika agar TIDAK PERNAH tertinggal saat memuat suara kalimat baru!
    showBubble("", 0);
    speakingRef.current = false;
    setSpeaking(false);

    // Mode Mute: langsung tampilkan bubble & gerak kepala hening pada kalimat yang persis sama
    if (!voiceOnRef.current || !adminPinRef.current) {
      loadingVoiceRef.current = false;
      setLoadingVoice(false);
      if (tempExpr && exprChoiceRef.current === "auto") {
        callCtrl((c) => c.setExpr(tempExpr));
      }
      callCtrl((c) => c.nod());
      showBubble(kalimat, 6500);
      return;
    }

    const isCached = ttsCacheRef.current.has(kalimat);
    loadingVoiceRef.current = true;
    if (!isCached) setLoadingVoice(true);

    try {
      const buf = await ambilBufferTtsUtuh(kalimat, abortCtrl.signal, dariAutoYap);
      if (abortCtrl.signal.aborted || ttsRunIdRef.current !== runId) return;

      await new Promise((resolve, reject) => {
        const p = callCtrl((c) =>
          c.playAudio(
            buf,
            () => resolve(true),
            () => {
              // Tampilkan bubble TEPAT pada milidetik file audio kalimat ini mulai keluar dari speaker!
              if (ttsRunIdRef.current !== runId) return;
              loadingVoiceRef.current = false;
              speakingRef.current = true;
              lastSpeechActivityRef.current = Date.now();
              setLoadingVoice(false);
              setSpeaking(true);
              if (tempExpr && exprChoiceRef.current === "auto") {
                c.setExpr(tempExpr);
              }
              c.nod();
              showBubble(kalimat, 0);
            }
          )
        );
        Promise.resolve(p)
          .then((started) => {
            if (!started) resolve(false);
          })
          .catch(reject);
      });

      if (ttsRunIdRef.current === runId) {
        speakingRef.current = false;
        loadingVoiceRef.current = false;
        sedangAutoYapRef.current = false;
        lastSpeechActivityRef.current = Date.now();
        setSpeaking(false);
        setLoadingVoice(false);
        showBubble(kalimat, 3200);
        if (tempExpr && exprChoiceRef.current === "auto") {
          callCtrl((c) => c.setExpr(MOOD_TO_EXPR[contextRef.current.mood] || "にこ"));
        }
      }
    } catch (err) {
      if (err?.name === "AbortError" || ttsRunIdRef.current !== runId) return;
      loadingVoiceRef.current = false;
      speakingRef.current = false;
      sedangAutoYapRef.current = false;
      lastSpeechActivityRef.current = Date.now();
      setLoadingVoice(false);
      setSpeaking(false);
      if (err?.isQuota && !quotaToastShownRef.current) {
        quotaToastShownRef.current = true;
        onToast?.(
          "Kuota suara harian Gemini Aoede lagi limit (Free Tier) — Nadia lanjut yapping pakai teks dulu ya!"
        );
      }
      // Jika kuota Gemini sedang jeda atau autoplay masih tertahan, tampilkan bubble hening untuk kalimat yang sama (bukan suara lain!)
      if (!String(err?.message || "").includes("AUDIO_SUSPENDED")) {
        if (tempExpr && exprChoiceRef.current === "auto") {
          callCtrl((c) => c.setExpr(tempExpr));
        }
        callCtrl((c) => c.nod());
        showBubble(kalimat, 6000);
      }
    }
  }

  // Mesin Auto-Yapping Nadia: otomatis pause saat panel Chat dibuka agar tidak bertabrakan dengan teks Chat!
  useEffect(() => {
    if (!ready || !adminPin || !yapOn || pauseAutoYap) return;
    // Jika suara ON tapi browser belum mengizinkan AudioContext (mis. baru F5 tanpa klik apa pun),
    // tunggu sampai audioUnlocked=true agar tidak balapan saat klik pertama
    if (voiceOn && !audioUnlocked) return;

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
          !pauseAutoYapRef.current &&
          !speakingRef.current &&
          !loadingVoiceRef.current &&
          Date.now() - lastSpeechActivityRef.current >= 38000 &&
          !fokusInput
        ) {
          const item = ambilSatuYapping();
          if (item) {
            await ucapkanDenganSuara(item.text, item.expr, true);
          }
        }
        if (!cancelled) {
          const nextDelay = 52000 + Math.floor(Math.random() * 22000);
          jadwalkanYapBerikutnya(nextDelay);
        }
      }, delayMs);
    }

    // Beri jeda awal 3.5 detik setelah panggung siap; bila user sudah klik Yap!/Chat duluan, otomatis dilewati
    jadwalkanYapBerikutnya(3500);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [ready, adminPin, yapOn, voiceOn, audioUnlocked, pauseAutoYap]);

  // Bersihkan audio, abort fetch TTS, dan hapus timer seketika saat panggung unmount (mis. pindah Lobby <-> Klasik)
  useEffect(() => {
    return () => {
      ttsRunIdRef.current += 1;
      if (ttsAbortRef.current) ttsAbortRef.current.abort();
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      try {
        iframeRef.current?.contentWindow?.__nadiaCtrl?.stopAudio?.();
      } catch {}
    };
  }, []);

  // Listen for iframe ready & tap events
  useEffect(() => {
    function onMsg(ev) {
      if (!ev?.data) return;
      if (ev.source && iframeRef.current?.contentWindow && ev.source !== iframeRef.current.contentWindow) {
        return;
      }
      if (ev.data.type === "nadia-vtuber-ready") {
        setReady(true);
      } else if (ev.data.type === "nadia-vtuber-tap") {
        audioUnlockedRef.current = true;
        setAudioUnlocked(true);
        const item = ambilSatuYapping();
        ucapkanDenganSuara(item.text, item.expr, false);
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
    if (!ready) return;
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
  }, [ready]);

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
    if (!ready || !speechEvent?.id || speechEvent.id === lastSpeechIdRef.current) return;
    lastSpeechIdRef.current = speechEvent.id;
    if (speechEvent.text) {
      ucapkanDenganSuara(speechEvent.text, MOOD_TO_EXPR[speechEvent.mood] || "にこ", false);
    } else if (speechEvent.nod) {
      callCtrl((c) => c.nod());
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
      setBubbleText("");
      onToast?.("Suara Nadia di-mute (mode yapping teks hening).");
    } else {
      Promise.resolve(callCtrl((c) => c.unlockAudio?.())).then((ok) => {
        if (ok) {
          audioUnlockedRef.current = true;
          setAudioUnlocked(true);
        }
      });
      onToast?.("Suara Nadia aktif!");
    }
  }

  function handleSapa() {
    Promise.resolve(callCtrl((c) => c.unlockAudio?.())).then((ok) => {
      if (ok) {
        audioUnlockedRef.current = true;
        setAudioUnlocked(true);
      }
    });
    const item = ambilSatuYapping();
    ucapkanDenganSuara(item.text, item.expr, false);
  }

  if (variant === "lobby") {
    return (
      <div
        ref={stageRef}
        className="relative flex h-full w-full flex-col justify-end overflow-visible bg-transparent"
      >
        {/* Ground shadow under Nadia's feet on the bedroom rug */}
        {framing === "full" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-12 left-1/2 h-6 w-48 -translate-x-1/2 rounded-full bg-slate-950/35 blur-lg"
          />
        )}

        {!ready && (
          <div
            role="status"
            aria-busy="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5"
          >
            <img
              src={`/nadia/${mood}.jpg`}
              alt="Memuat Nadia Live 2D"
              className="h-24 w-24 rounded-3xl object-cover border-2 border-amber-300/80 shadow-xl animate-float"
            />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-3.5 py-1.5 text-xs font-semibold text-white border border-white/15 shadow-lg backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300 animate-spin" />
              Menyiapkan Nadia di Kamar...
            </span>
          </div>
        )}

        {/* Full-Height Transparent WebGL2 Nadia Canvas */}
        <iframe
          ref={iframeRef}
          title="Avatar Interaktif 2D Nadia"
          src="/vtuber/embed.html?model=nadia&ui=0&bg=transparent&mode=mouse&embed=1&framing=full"
          className={`absolute inset-0 h-full w-full border-0 bg-transparent transition-opacity duration-500 ${
            ready ? "opacity-100" : "opacity-0"
          }`}
          allow="microphone; autoplay"
        />

        {/* Floating VTuber Speech Bubble di dekat kepala/bahu Nadia (jelas terbaca & muncul tepat saat suara mulai keluar!) */}
        {bubbleText && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-4 top-[8%] z-30 mx-auto max-w-md rounded-2xl border border-amber-300/60 bg-slate-950/90 px-4 py-3 text-left text-xs font-semibold leading-relaxed text-white shadow-[0_14px_38px_rgba(0,0,0,0.55)] backdrop-blur-md animate-modal-in"
          >
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              <span className={`h-2 w-2 rounded-full ${speaking ? "bg-amber-400 animate-ping" : "bg-emerald-400"}`} />
              Nadia Ngomong
            </div>
            <p className="max-h-28 overflow-y-auto">&ldquo;{bubbleText}&rdquo;</p>
          </div>
        )}

        {/* Compact Floating Lobby Control Dock */}
        <div className="relative z-20 mx-auto mb-1.5 flex flex-wrap items-center justify-center gap-1 rounded-full border border-white/15 bg-slate-950/65 px-2.5 py-1.5 shadow-xl backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5 px-2 text-[10.5px] font-bold text-slate-200">
            <span
              className={`h-2 w-2 rounded-full ${
                speaking ? "bg-amber-400 animate-ping" : "bg-emerald-400 animate-pulse"
              }`}
            />
            {speaking ? "Yapping..." : loadingVoice ? "Tarik Napas..." : "Nadia Live"}
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <button
            type="button"
            onClick={handleYapToggle}
            aria-pressed={yapOn}
            title={yapOn ? "Auto-Yapping Aktif" : "Auto-Yapping Mati"}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
              yapOn
                ? "bg-amber-300 text-slate-950"
                : "bg-white/10 text-slate-300 hover:bg-white/20"
            }`}
          >
            <MessageCircle className="h-2.5 w-2.5" />
            {yapOn ? "Yap ON" : "Yap OFF"}
          </button>
          <button
            type="button"
            onClick={handleSapa}
            disabled={loadingVoice}
            title="Pancing Nadia ngoceh sekarang"
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-white/20 disabled:opacity-50"
          >
            {loadingVoice ? (
              <Loader2 className="h-2.5 w-2.5 animate-spin text-amber-300" />
            ) : (
              <Sparkles className="h-2.5 w-2.5 text-amber-300" />
            )}
            Yap!
          </button>
          <button
            type="button"
            onClick={handleVoiceToggle}
            aria-pressed={voiceOn}
            title={voiceOn ? "Suara ON" : "Suara Mute"}
            className={`inline-flex items-center justify-center rounded-full p-1 transition ${
              voiceOn ? "bg-emerald-400/20 text-emerald-300" : "bg-white/10 text-slate-400"
            }`}
          >
            {voiceOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={handleMicToggle}
            aria-pressed={micOn}
            title="Lip-Sync Mikrofon"
            className={`inline-flex items-center justify-center rounded-full p-1 transition ${
              micOn ? "bg-emerald-500 text-white" : "bg-white/10 text-slate-300 hover:bg-white/20"
            }`}
          >
            {micOn ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={handleFramingToggle}
            title={framing === "full" ? "Zoom Close-Up" : "Full Body"}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-100 transition hover:bg-white/20"
          >
            {framing === "full" ? <Maximize2 className="h-2.5 w-2.5 text-amber-300" /> : <Minimize2 className="h-2.5 w-2.5 text-emerald-300" />}
            {framing === "full" ? "Close-Up" : "Full"}
          </button>
          <span className="h-3.5 w-px bg-white/15" />
          <div className="flex items-center gap-0.5">
            {EXPR_PILLS.map((pill) => {
              const active = exprChoice === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handleSelectExpr(pill)}
                  aria-pressed={active}
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold transition ${
                    active
                      ? "bg-white text-slate-950"
                      : "text-slate-300 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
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
          <span>{speaking ? "Nadia Yapping..." : loadingVoice ? "Tarik Napas..." : "Nadia 2D Live"}</span>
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

        {/* Floating VTuber Subtitle Bubble — muncul TEPAT saat audio kalimat itu mulai berbunyi! */}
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
