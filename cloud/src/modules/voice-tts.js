// Modul Suara Nadia (Gemini Native TTS + MP3 Encoder untuk Web VTuber Lip-Sync & Telegram Voice Note)
import { Mp3Encoder } from "@breezystack/lamejs";
import { bersihkanGeminiKey, pilihEndpointGemini } from "./ai-brain.js";

export const GEMINI_MODELS_TTS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
];

// Model Gemini 3.x TTS membaca field text 100% harfiah (verbatim) tanpa awalan apa pun.
// Khusus model lawas gemini-2.5-*-tts (berbasis LLM chat), wajib dibungkus delimiter resmi #### TRANSCRIPT
// agar model TIDAK menjawab kalimat Nadia seperti chatbot dan TIDAK ikut membacakan instruksi!
export function bangunPromptTtsUntukModel(model, teksBersih) {
  const m = String(model || "").toLowerCase();
  if (m.startsWith("gemini-2.5-")) {
    return (
      "Synthesize speech for the performance defined below. Do not read the instructions or headers aloud; " +
      "only read the Indonesian text inside the transcript block verbatim word-for-word. Do not reply or add any words.\n\n" +
      "[Delivery Style]: Natural, warm, relaxed young Indonesian woman.\n\n" +
      "#### TRANSCRIPT\n" +
      teksBersih
    );
  }
  return teksBersih;
}

export function apakahModelTtsVerbatimMurni(model) {
  const m = String(model || "").toLowerCase();
  return !m.startsWith("gemini-2.5-");
}

// Simpan model Gemini TTS yang terbukti aktif & tercepat di memori isolate Worker
// agar request berikutnya langsung tembak 1x tanpa antre coba model lain (hemat 1.5-3 detik!)
let modelGeminiTtsTercepat = null;
let tabelVoiceCacheSiap = false;
const MAX_D1_VOICE_CACHE = 220;

export function resetCacheModelTts() {
  modelGeminiTtsTercepat = null;
  tabelVoiceCacheSiap = false;
}

export const DAFTAR_VOICE_NADIA = {
  Kore: "Cewek santai, cool & kalem (Default Nadia)",
  Aoede: "Cewek lembut, chill & hangat",
  Zephyr: "Cewek cerah & ramah",
  Leda: "Cewek muda ekspresif",
};

export const VOICE_DEFAULT_NADIA = "Kore";

const SINGKATAN_UCAP = [
  [/\bwkwk+(?:wk)*\b/gi, "haha"],
  [/\bhahaha+\b/gi, "haha"],
  [/\bbgt\b/gi, "banget"],
  [/\byg\b/gi, "yang"],
  [/\budh\b/gi, "udah"],
  [/\bblm\b/gi, "belum"],
  [/\b(?:gak|ga|ngga)\b/gi, "nggak"],
  [/\bdgn\b/gi, "dengan"],
  [/\bkrn\b/gi, "karena"],
  [/\butk\b/gi, "untuk"],
  [/\btp\b/gi, "tapi"],
  [/\blg\b/gi, "lagi"],
  [/\bsm\b/gi, "sama"],
  [/\bdr\b/gi, "dari"],
  [/\b(?:kl|klo)\b/gi, "kalau"],
  [/\bjgn\b/gi, "jangan"],
  [/\bsdh\b/gi, "sudah"],
  [/\bbtw\b/gi, "by the way"],
  [/\bfyi\b/gi, "for your info"],
  [/\blv\.?\s*(\d+)/gi, "level $1"],
];

function formatAngkaRupiahUcap(angka) {
  const n = Math.round(Math.abs(Number(angka) || 0));
  if (n === 0) return "0";
  if (n >= 1_000_000 && n % 1_000_000 === 0) {
    return `${n / 1_000_000} juta`;
  }
  if (n >= 1_000_000) {
    const juta = Math.floor(n / 1_000_000);
    const sisaRibu = Math.round((n % 1_000_000) / 1_000);
    return sisaRibu > 0 ? `${juta} juta ${sisaRibu} ribu` : `${juta} juta`;
  }
  if (n >= 1_000 && n % 1_000 === 0) {
    return `${n / 1_000} ribu`;
  }
  return String(n);
}

export function siapkanTeksSuaraNadia(rawText, maxChars = 680) {
  let s = String(rawText || "");
  // Potong blok log teknis / aksi otomatis di bawah balasan utama
  s = s.split(/\n+⚡\s*Aksi\b/i)[0];
  // Hapus code block, URL, dan simbol markdown
  s = s
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[*_~#>|•]+/g, " ");

  // Ubah format mata uang Rupiah jadi ucapan natural: Rp 25.000 -> 25 ribu rupiah
  s = s.replace(/\bRp\.?\s*(\d{1,3}(?:\.\d{3})+|\d+)\b/gi, (_, rawDigits) => {
    const val = Number(String(rawDigits).replace(/\./g, ""));
    return Number.isFinite(val) ? `${formatAngkaRupiahUcap(val)} rupiah` : rawDigits;
  });

  // Ubah nominal singkat seperti 25rb, 10k, 1.5jt
  s = s.replace(/\b(\d+)(?:[.,](\d+))?\s*(rb|ribu|k|jt|juta)\b/gi, (_, bulat, des, unit) => {
    const u = unit.toLowerCase();
    const satuan = u === "jt" || u === "juta" ? "juta" : "ribu";
    return des ? `${bulat} koma ${des} ${satuan}` : `${bulat} ${satuan}`;
  });

  // Hapus emoji & simbol non-bacaan (pertahankan huruf, angka, spasi, tanda baca kalimat)
  s = s.replace(/[^\p{L}\p{N}\s.,!?'"():;-]/gu, " ");

  for (const [pol, ganti] of SINGKATAN_UCAP) {
    s = s.replace(pol, ganti);
  }

  s = s.replace(/\s+/g, " ").trim();
  if (!s) return "";

  if (s.length <= maxChars) return s;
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

export function encodeBytesKeBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (typeof Buffer !== "undefined") {
    return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString("base64");
  }
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode(...u8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function decodeBase64KeBytes(b64) {
  const bersih = String(b64 || "").replace(/\s+/g, "");
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(bersih, "base64"));
  }
  const bin = atob(bersih);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Parse container RIFF/WAVE jika Gemini TTS (mis. gemini-3.8-flash-lite-tts) mengembalikan WAV lengkap
// beserta metadata chunk (LIST/INFO) di ekor file — jika metadata ekor dianggap PCM mentah, akan bunyi kresek HT!
export function ekstrakPcm16Bersih(rawBytes, rawMime = "") {
  const isRiffWave =
    rawBytes.byteLength >= 44 &&
    rawBytes[0] === 0x52 && // R
    rawBytes[1] === 0x49 && // I
    rawBytes[2] === 0x46 && // F
    rawBytes[3] === 0x46 && // F
    rawBytes[8] === 0x57 && // W
    rawBytes[9] === 0x41 && // A
    rawBytes[10] === 0x56 && // V
    rawBytes[11] === 0x45; // E

  let pcmSlice = rawBytes;
  let sampleRate = ekstrakSampleRateMime(rawMime);

  if (isRiffWave) {
    const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
    let offset = 12;
    let foundData = null;
    while (offset + 8 <= rawBytes.byteLength) {
      const id = String.fromCharCode(
        rawBytes[offset],
        rawBytes[offset + 1],
        rawBytes[offset + 2],
        rawBytes[offset + 3]
      );
      const chunkSize = view.getUint32(offset + 4, true);
      const dataStart = offset + 8;
      if (id === "fmt " && chunkSize >= 16 && dataStart + 16 <= rawBytes.byteLength) {
        const sr = view.getUint32(dataStart + 4, true);
        if (sr >= 8000 && sr <= 96000) sampleRate = sr;
      } else if (id === "data") {
        const dataEnd = Math.min(rawBytes.byteLength, dataStart + chunkSize);
        foundData = rawBytes.subarray(dataStart, dataEnd);
        break; // Abaikan seluruh chunk metadata (LIST/INFO/JUNK) setelah data audio!
      }
      // RIFF chunk dipadding ke kelipatan 2 byte
      offset = dataStart + chunkSize + (chunkSize % 2);
    }
    pcmSlice = foundData || rawBytes.subarray(44);
  }

  const evenLen = pcmSlice.byteLength - (pcmSlice.byteLength % 2);
  if (evenLen <= 0) throw new Error("Data audio PCM kosong.");

  // Salin & beri fade-in 8ms + fade-out lembut 28ms untuk menghilangkan bunyi klik/HT di ujung kalimat
  const cleanPcm = new Uint8Array(evenLen);
  cleanPcm.set(pcmSlice.subarray(0, evenLen));
  const dv = new DataView(cleanPcm.buffer);
  const totalSamples = evenLen / 2;
  const fadeInSamples = Math.min(Math.floor(sampleRate * 0.008), Math.floor(totalSamples / 4));
  const fadeOutSamples = Math.min(Math.floor(sampleRate * 0.028), Math.floor(totalSamples / 3));

  for (let i = 0; i < fadeInSamples; i++) {
    const gain = 0.5 * (1 - Math.cos((Math.PI * i) / fadeInSamples));
    dv.setInt16(i * 2, Math.round(dv.getInt16(i * 2, true) * gain), true);
  }
  for (let i = 0; i < fadeOutSamples; i++) {
    const idx = totalSamples - 1 - i;
    const gain = 0.5 * (1 - Math.cos((Math.PI * i) / fadeOutSamples));
    dv.setInt16(idx * 2, Math.round(dv.getInt16(idx * 2, true) * gain), true);
  }

  return { pcmBytes: cleanPcm, sampleRate };
}

export function pcm16KeWav(pcmBytes, sampleRate = 24000) {
  const dataLen = pcmBytes.byteLength - (pcmBytes.byteLength % 2);
  if (dataLen <= 0) throw new Error("Data PCM kosong.");
  const out = new Uint8Array(44 + dataLen);
  const v = new DataView(out.buffer);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) out[off + i] = s.charCodeAt(i);
  };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + dataLen, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true); // PCM chunk size
  v.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  v.setUint16(22, 1, true); // NumChannels = 1 (Mono)
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // ByteRate
  v.setUint16(32, 2, true); // BlockAlign
  v.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, "data");
  v.setUint32(40, dataLen, true);
  out.set(pcmBytes.subarray(0, dataLen), 44);
  return out;
}

export function pcm16KeMp3(pcmBytes, sampleRate = 24000, kbps = 64) {
  const byteLen = pcmBytes.byteLength - (pcmBytes.byteLength % 2);
  if (byteLen <= 0) throw new Error("Data PCM kosong.");
  const samples = new Int16Array(byteLen / 2);
  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, byteLen);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true);
  }

  const encoder = new Mp3Encoder(1, sampleRate, kbps);
  const chunks = [];
  const blockSize = 1152;
  for (let i = 0; i < samples.length; i += blockSize) {
    const slice = samples.subarray(i, i + blockSize);
    const buf = encoder.encodeBuffer(slice);
    if (buf.length > 0) chunks.push(new Uint8Array(buf));
  }
  const tail = encoder.flush();
  if (tail.length > 0) chunks.push(new Uint8Array(tail));

  const total = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged;
}

function ekstrakSampleRateMime(mimeType) {
  const m = String(mimeType || "").match(/rate\s*=\s*(\d+)/i);
  const r = m ? Number(m[1]) : 24000;
  return Number.isFinite(r) && r >= 8000 && r <= 96000 ? r : 24000;
}

function pecahPotonganPendek(teks, maxLen = 175) {
  const kalimat = String(teks || "")
    .split(/(?<=[.!?])\s+/)
    .map((k) => k.trim())
    .filter(Boolean);
  const chunks = [];
  let cur = "";
  for (const k of kalimat) {
    if (!cur) {
      cur = k;
    } else if ((cur + " " + k).length <= maxLen) {
      cur += " " + k;
    } else {
      chunks.push(cur);
      cur = k;
    }
  }
  if (cur) chunks.push(cur);
  const finalChunks = [];
  for (const c of chunks) {
    if (c.length <= maxLen) {
      finalChunks.push(c);
    } else {
      const words = c.split(" ");
      let buf = "";
      for (const w of words) {
        if ((buf + " " + w).trim().length <= maxLen) {
          buf = (buf + " " + w).trim();
        } else {
          if (buf) finalChunks.push(buf);
          buf = w.slice(0, maxLen);
        }
      }
      if (buf) finalChunks.push(buf);
    }
  }
  return finalChunks.slice(0, 3);
}

async function fallbackTranslateTtsId(teksBersih, fetchFn = globalThis.fetch) {
  const potongan = pecahPotonganPendek(teksBersih, 175);
  const buffers = [];
  for (const p of potongan) {
    const url =
      "https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=" +
      encodeURIComponent(p);
    const res = await fetchFn(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });
    if (!res.ok) {
      throw new Error(`Fallback TTS HTTP ${res.status}`);
    }
    const ab = await res.arrayBuffer();
    if (ab.byteLength > 0) buffers.push(new Uint8Array(ab));
  }
  if (!buffers.length) throw new Error("Fallback TTS kosong.");
  const total = buffers.reduce((a, b) => a + b.byteLength, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const b of buffers) {
    out.set(b, off);
    off += b.byteLength;
  }
  return {
    audioBytes: out,
    mimeType: "audio/mpeg",
    provider: "google-id-fallback",
    model: "translate-tts-id",
    voiceName: "id-female",
  };
}

export async function sintesisSuaraNadia(env, rawText, opsi = {}, fetchFn = globalThis.fetch) {
  const teksBersih = siapkanTeksSuaraNadia(rawText, opsi.maxChars || 680);
  if (!teksBersih) {
    throw new Error("Teks suara kosong.");
  }

  const requestedVoice = String(opsi.voiceName || env?.NADIA_VOICE_NAME || VOICE_DEFAULT_NADIA).trim();
  const voiceName = DAFTAR_VOICE_NADIA[requestedVoice] ? requestedVoice : VOICE_DEFAULT_NADIA;
  const outputFormat = opsi.format === "wav" ? "wav" : "mp3";
  const timeoutMs = Number(opsi.timeoutMs) > 0 ? Number(opsi.timeoutMs) : 9000;
  const daftarKey = [
    ...new Set(
      [bersihkanGeminiKey(env?.GEMINI_TTS_API_KEY), bersihkanGeminiKey(env?.GEMINI_API_KEY)].filter(Boolean)
    ),
  ];
  let lastError = null;

  if (daftarKey.length > 0) {
    const customModel = String(env?.GEMINI_TTS_MODEL || "").trim();
    const baseOrder = customModel ? [customModel, ...GEMINI_MODELS_TTS] : [...GEMINI_MODELS_TTS];
    const models = modelGeminiTtsTercepat
      ? [...new Set([modelGeminiTtsTercepat, ...baseOrder])]
      : [...new Set(baseOrder)];

    for (const apiKey of daftarKey) {
      for (const model of models) {
        const promptTeks = bangunPromptTtsUntukModel(model, teksBersih);
        const abortCtrl = new AbortController();
        const timer = setTimeout(() => abortCtrl.abort(), timeoutMs);
        try {
          const res = await fetchFn(pilihEndpointGemini(env, model), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            signal: abortCtrl.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptTeks }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName,
                    },
                  },
                },
              },
            }),
          });
          clearTimeout(timer);

          if (!res.ok) {
            const errTxt = await res.text().catch(() => "");
            if (modelGeminiTtsTercepat === model) modelGeminiTtsTercepat = null;
            lastError = new Error(`Gemini TTS (${model}) HTTP ${res.status}: ${errTxt.slice(0, 140)}`);
            continue;
          }

          const data = await res.json();
          const parts = data?.candidates?.[0]?.content?.parts || [];
          const audioPart = parts.find((p) => p?.inlineData?.data);
          if (!audioPart) {
            lastError = new Error(`Gemini TTS (${model}) tidak mengembalikan inlineData audio.`);
            continue;
          }

          modelGeminiTtsTercepat = model;
          const rawBytes = decodeBase64KeBytes(audioPart.inlineData.data);
          const rawMime = String(audioPart.inlineData.mimeType || "audio/L16;codec=pcm;rate=24000").toLowerCase();

          let audioBytes;
          let mimeType;
          let pcmData = null;
          let pcmRate = 24000;
          if (rawMime.includes("mpeg") || rawMime.includes("mp3")) {
            audioBytes = rawBytes;
            mimeType = "audio/mpeg";
          } else {
            // Ekstrak khusus subchunk 'data' PCM murni (buang header & metadata RIFF di ekor penyebab suara kresek HT!)
            const { pcmBytes, sampleRate } = ekstrakPcm16Bersih(rawBytes, rawMime);
            pcmData = pcmBytes;
            pcmRate = sampleRate;
            if (outputFormat === "wav") {
              audioBytes = pcm16KeWav(pcmBytes, sampleRate);
              mimeType = "audio/wav";
            } else {
              audioBytes = pcm16KeMp3(pcmBytes, sampleRate, 64);
              mimeType = "audio/mpeg";
            }
          }

          return {
            audioBytes,
            pcmBytes: pcmData,
            sampleRate: pcmRate,
            mimeType,
            provider: "gemini-tts",
            model,
            verbatimMurni: apakahModelTtsVerbatimMurni(model),
            voiceName,
            teksUcap: teksBersih,
          };
        } catch (err) {
          clearTimeout(timer);
          if (modelGeminiTtsTercepat === model) modelGeminiTtsTercepat = null;
          lastError = err;
        }
      }
    }
  }

  // Fallback otomatis agar suara Nadia tidak pernah mati walau kuota TTS harian limit
  if (opsi.allowFallback !== false) {
    try {
      const fb = await fallbackTranslateTtsId(teksBersih, fetchFn);
      return { ...fb, teksUcap: teksBersih };
    } catch (fbErr) {
      throw lastError || fbErr;
    }
  }

  throw lastError || new Error("Gagal membuat suara Nadia.");
}

export async function hitungHashCacheSuara(voiceName, rawText, versi = "v6") {
  const v = DAFTAR_VOICE_NADIA[voiceName] ? voiceName : VOICE_DEFAULT_NADIA;
  const teksBersih = siapkanTeksSuaraNadia(rawText);
  if (!teksBersih) return "";
  const key = `${versi}|${v}|${teksBersih}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function pastikanTabelVoiceCache(env) {
  if (!env?.DB || tabelVoiceCacheSiap) return;
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS voice_cache (" +
      "hash TEXT PRIMARY KEY, " +
      "mime TEXT NOT NULL, " +
      "model TEXT NOT NULL, " +
      "voice TEXT NOT NULL, " +
      "audio_b64 TEXT NOT NULL, " +
      "created_at INTEGER NOT NULL" +
      ")"
  ).run();
  tabelVoiceCacheSiap = true;
}

export async function bacaCacheSuaraD1(env, cacheHash) {
  if (!env?.DB || !cacheHash) return null;
  try {
    await pastikanTabelVoiceCache(env);
    const row = await env.DB.prepare(
      "SELECT mime, model, voice, audio_b64 FROM voice_cache WHERE hash = ?"
    )
      .bind(cacheHash)
      .first();
    if (!row?.audio_b64) return null;
    return {
      audioBytes: decodeBase64KeBytes(row.audio_b64),
      mimeType: row.mime || "audio/mpeg",
      provider: "gemini-tts",
      model: row.model || "gemini-tts-d1",
      voiceName: row.voice || VOICE_DEFAULT_NADIA,
    };
  } catch {
    return null;
  }
}

export async function simpanCacheSuaraD1(env, cacheHash, hasilSuara) {
  if (!env?.DB || !cacheHash || !hasilSuara) return false;
  // Hanya simpan permanen ke D1 jika berasal dari model Gemini 3.x TTS verbatim murni
  if (hasilSuara.provider !== "gemini-tts" || !hasilSuara.verbatimMurni) return false;
  try {
    let mp3Bytes = null;
    if (hasilSuara.mimeType === "audio/mpeg") {
      mp3Bytes = hasilSuara.audioBytes;
    } else if (hasilSuara.pcmBytes && hasilSuara.pcmBytes.byteLength > 0) {
      mp3Bytes = pcm16KeMp3(hasilSuara.pcmBytes, hasilSuara.sampleRate || 24000, 64);
    }
    if (!mp3Bytes || mp3Bytes.byteLength === 0 || mp3Bytes.byteLength > 450_000) return false;

    await pastikanTabelVoiceCache(env);
    const b64 = encodeBytesKeBase64(mp3Bytes);
    await env.DB.prepare(
      "INSERT OR REPLACE INTO voice_cache (hash, mime, model, voice, audio_b64, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
      .bind(cacheHash, "audio/mpeg", hasilSuara.model, hasilSuara.voiceName, b64, Date.now())
      .run();

    await env.DB.prepare(
      `DELETE FROM voice_cache WHERE hash NOT IN (SELECT hash FROM voice_cache ORDER BY created_at DESC LIMIT ${MAX_D1_VOICE_CACHE})`
    ).run();
    return true;
  } catch {
    return false;
  }
}

export function normalisasiPengaturanSuara(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const v = DAFTAR_VOICE_NADIA[base.voiceName] ? base.voiceName : VOICE_DEFAULT_NADIA;
  return {
    autoTelegram: Boolean(base.autoTelegram),
    voiceName: v,
  };
}

export function kelolaPengaturanSuara(data, arg = "") {
  data.pengaturan_suara = normalisasiPengaturanSuara(data.pengaturan_suara);
  const bersih = String(arg || "").trim();
  const lower = bersih.toLowerCase();

  if (!bersih) {
    const status = data.pengaturan_suara.autoTelegram
      ? "ON (Nadia otomatis kirim Voice Note di setiap obrolan)"
      : "AUTO-HEMAT (Voice Note dikirim saat kamu kirim Voice Note, klik 🔊 Dengar Suara, atau pakai /suara <teks>)";
    const daftarV = Object.entries(DAFTAR_VOICE_NADIA)
      .map(([k, ket]) => `• ${k}${k === data.pengaturan_suara.voiceName ? " ✅" : ""} — ${ket}`)
      .join("\n");
    return {
      ubahPengaturan: false,
      ucapkanTeks: "",
      pesan:
        `🎙️ PENGATURAN SUARA NADIA:\n` +
        `- Mode Telegram: ${status}\n` +
        `- Karakter Suara: ${data.pengaturan_suara.voiceName} (${DAFTAR_VOICE_NADIA[data.pengaturan_suara.voiceName]})\n\n` +
        `Pilihan warna suara:\n${daftarV}\n\n` +
        `Perintah cepat:\n` +
        `• /suara on — aktifkan balasan Voice Note otomatis\n` +
        `• /suara off — mode hemat (pakai tombol 🔊 saat butuh aja)\n` +
        `• /suara voice Kore|Aoede|Zephyr|Leda — ganti warna suara\n` +
        `• /suara <kalimat> — minta Nadia ngomong kalimat itu sekarang`,
      tombol: buatTombolPengaturanSuara(data.pengaturan_suara),
    };
  }

  if (lower === "on" || lower === "aktif") {
    data.pengaturan_suara.autoTelegram = true;
    return {
      ubahPengaturan: true,
      ucapkanTeks: "Halo Aldo! Mulai sekarang aku bakal bales obrolan kamu sambil ngirim voice note juga ya.",
      pesan: "🔊 Mode Voice Note otomatis Nadia: AKTIF! Setiap ngobrol aku bakal sekalian kirim suara ya do.",
      tombol: buatTombolPengaturanSuara(data.pengaturan_suara),
    };
  }

  if (lower === "off" || lower === "mati") {
    data.pengaturan_suara.autoTelegram = false;
    return {
      ubahPengaturan: true,
      ucapkanTeks: "",
      pesan:
        "🔇 Mode Voice Note otomatis dimatikan (mode hemat). Aku tetap kirim suara kalau kamu kirim Voice Note atau klik tombol 🔊 Dengar Suara ya!",
      tombol: buatTombolPengaturanSuara(data.pengaturan_suara),
    };
  }

  const mVoice = bersih.match(/^(?:voice|warna|karakter)\s+([a-z]+)$/i);
  if (mVoice) {
    const kandidat =
      Object.keys(DAFTAR_VOICE_NADIA).find((k) => k.toLowerCase() === mVoice[1].toLowerCase()) || null;
    if (!kandidat) {
      return {
        ubahPengaturan: false,
        ucapkanTeks: "",
        pesan: `Pilihan suara belum cocok do. Pilih salah satu: ${Object.keys(DAFTAR_VOICE_NADIA).join(", ")}.`,
        tombol: buatTombolPengaturanSuara(data.pengaturan_suara),
      };
    }
    data.pengaturan_suara.voiceName = kandidat;
    return {
      ubahPengaturan: true,
      ucapkanTeks: `Halo Aldo, ini tes warna suara ${kandidat} dari Nadia. Menurutmu udah pas belum vibes-nya?`,
      pesan: `✨ Karakter suara Nadia diganti ke: ${kandidat} (${DAFTAR_VOICE_NADIA[kandidat]})!`,
      tombol: buatTombolPengaturanSuara(data.pengaturan_suara),
    };
  }

  return {
    ubahPengaturan: false,
    ucapkanTeks: bersih,
    pesan: "",
    tombol: null,
  };
}

export function buatTombolPengaturanSuara(pengaturanSuara) {
  const ps = normalisasiPengaturanSuara(pengaturanSuara);
  return {
    inline_keyboard: [
      [
        {
          text: ps.autoTelegram ? "🔇 Matikan Auto Voice" : "🔊 Nyalakan Auto Voice",
          callback_data: ps.autoTelegram ? "suara:off" : "suara:on",
        },
        { text: "🎧 Tes Suara Nadia", callback_data: "suara:tes" },
      ],
    ],
  };
}

export function sisipkanTombolDengarSuara(existingMarkup) {
  const btn = { text: "🔊 Dengar Suara Nadia", callback_data: "suara:terakhir" };
  if (!existingMarkup || !Array.isArray(existingMarkup.inline_keyboard)) {
    return { inline_keyboard: [[btn]] };
  }
  return {
    inline_keyboard: [...existingMarkup.inline_keyboard, [btn]],
  };
}

export async function kirimVoiceTelegram(token, chatId, audioBytes, caption = "", fetchFn = globalThis.fetch) {
  try {
    await fetchFn(`https://api.telegram.org/bot${token}/sendChatAction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, action: "record_voice" }),
    });
  } catch {
    // Abaikan jika gagal kirim indikator record_voice
  }

  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("voice", new Blob([audioBytes], { type: "audio/mpeg" }), "nadia.mp3");
  if (caption) form.append("caption", String(caption).slice(0, 900));

  const res = await fetchFn(`https://api.telegram.org/bot${token}/sendVoice`, {
    method: "POST",
    body: form,
  });
  const json = await res.json().catch(() => ({ ok: false }));
  if (json?.ok) return json;

  // Fallback ke sendAudio bila klien/server Telegram menolak container di sendVoice
  const formAudio = new FormData();
  formAudio.append("chat_id", String(chatId));
  formAudio.append("audio", new Blob([audioBytes], { type: "audio/mpeg" }), "nadia.mp3");
  formAudio.append("title", "Suara Nadia");
  formAudio.append("performer", "Nadia AI");
  if (caption) formAudio.append("caption", String(caption).slice(0, 900));

  const resAudio = await fetchFn(`https://api.telegram.org/bot${token}/sendAudio`, {
    method: "POST",
    body: formAudio,
  });
  return await resAudio.json().catch(() => ({ ok: false }));
}
