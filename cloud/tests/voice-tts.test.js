import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  GEMINI_MODELS_TTS,
  bangunPromptTtsUntukModel,
  apakahModelTtsVerbatimMurni,
  hitungHashCacheSuara,
  bacaCacheSuaraD1,
  simpanCacheSuaraD1,
  siapkanTeksSuaraNadia,
  ekstrakPcm16Bersih,
  pcm16KeMp3,
  pcm16KeWav,
  resetCacheModelTts,
  sintesisSuaraNadia,
  kelolaPengaturanSuara,
  sisipkanTombolDengarSuara,
  kirimVoiceTelegram,
} from "../src/modules/voice-tts.js";

function buatPcmDummyBase64(durasiSample = 4800) {
  const buf = Buffer.alloc(durasiSample * 2);
  for (let i = 0; i < durasiSample; i++) {
    const val = Math.round(Math.sin(i * 0.12) * 10000);
    buf.writeInt16LE(val, i * 2);
  }
  return buf.toString("base64");
}

describe("voice-tts Nadia (Gemini Native TTS + MP3 + Telegram Voice Note)", () => {
  it("siapkanTeksSuaraNadia membersihkan markdown/emoji, mengubah Rupiah & slang Gen-Z menjadi kalimat ucap", () => {
    const raw =
      "wkwk keren bgt Aldo! 🔥 Transaksi **Rp 25.000** & 1.5jt udh aku catat ya. https://example.com\n\n⚡ Aksi Nadia:\n- Catat 25rb";
    const hasil = siapkanTeksSuaraNadia(raw);
    assert.match(hasil, /haha keren banget Aldo!/i);
    assert.match(hasil, /25 ribu rupiah/i);
    assert.match(hasil, /1 koma 5 juta/i);
    assert.doesNotMatch(hasil, /https:\/\/|⚡|Aksi Nadia|\*\*/i);
  });

  it("pcm16KeMp3 & pcm16KeWav mengonversi raw PCM16LE 24kHz menjadi MP3 dan WAV valid", () => {
    resetCacheModelTts();
    const pcm = new Uint8Array(Buffer.from(buatPcmDummyBase64(6000), "base64"));
    const mp3 = pcm16KeMp3(pcm, 24000, 64);
    assert.ok(mp3 instanceof Uint8Array);
    assert.ok(mp3.byteLength > 200, "Output MP3 harus berisi frame audio");
    assert.equal(mp3[0], 0xff, "Sync word byte pertama MP3 harus 0xFF");
    assert.equal(mp3[1] & 0xe0, 0xe0, "Sync word byte kedua MP3 harus memiliki bit 0xE0");

    const wav = pcm16KeWav(pcm, 24000);
    assert.equal(Buffer.from(wav.slice(0, 4)).toString("ascii"), "RIFF");
    assert.equal(Buffer.from(wav.slice(8, 12)).toString("ascii"), "WAVE");
    assert.equal(wav.byteLength, 44 + pcm.byteLength);
  });

  it("sintesisSuaraNadia memanggil Gemini Native TTS dengan voiceName Kore dan mengembalikan audio/mpeg", async () => {
    let capturedBody = null;
    let capturedUrl = "";
    const mockFetch = async (url, init) => {
      capturedUrl = String(url);
      capturedBody = JSON.parse(init.body);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "audio/L16;codec=pcm;rate=24000",
                      data: buatPcmDummyBase64(4800),
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const res = await sintesisSuaraNadia(
      { GEMINI_API_KEY: "test-gemini-key" },
      "Halo Aldo, udh siap gas hari ini?",
      {},
      mockFetch
    );

    assert.match(capturedUrl, /tts:generateContent/);
    assert.deepEqual(capturedBody.generationConfig.responseModalities, ["AUDIO"]);
    // Pastikan teks dikirim 100% murni tanpa awalan instruksi bahasa Inggris maupun Indonesia!
    assert.equal(
      capturedBody.contents[0].parts[0].text,
      "Halo Aldo, udah siap gas hari ini?"
    );
    assert.doesNotMatch(capturedBody.contents[0].parts[0].text, /Say the following|Baca santai|cewek/i);
    assert.equal(
      capturedBody.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,
      "Kore"
    );
    assert.equal(res.provider, "gemini-tts");
    assert.equal(res.mimeType, "audio/mpeg");
    assert.ok(res.audioBytes.byteLength > 100);
  });

  it("ekstrakPcm16Bersih membuang header WAV & metadata ekor (LIST/INFO) penyebab suara kresek HT di akhir kalimat", () => {
    const pcmMurni = new Uint8Array(400);
    for (let i = 0; i < 200; i++) {
      pcmMurni[i * 2] = 0x10;
      pcmMurni[i * 2 + 1] = 0x05;
    }
    const wavUtuh = pcm16KeWav(pcmMurni, 24000);
    // Tempelkan chunk metadata LIST/INFO palsu 120 byte di ekor WAV (persis perilaku Gemini 3.8 TTS)
    const metadataEkor = Buffer.alloc(120, 0x7f);
    metadataEkor.write("LIST", 0, "ascii");
    metadataEkor.writeUInt32LE(112, 4);
    const wavDenganEkor = new Uint8Array(wavUtuh.byteLength + metadataEkor.byteLength);
    wavDenganEkor.set(wavUtuh, 0);
    wavDenganEkor.set(metadataEkor, wavUtuh.byteLength);

    const { pcmBytes, sampleRate } = ekstrakPcm16Bersih(wavDenganEkor, "audio/wav");
    assert.equal(sampleRate, 24000);
    assert.equal(
      pcmBytes.byteLength,
      pcmMurni.byteLength,
      "Wajib hanya mengambil isi subchunk data (400 byte) dan membuang 44 byte header + 120 byte metadata ekor!"
    );
  });

  it("sintesisSuaraNadia otomatis fallback jika seluruh model Gemini TTS kena limit 429", async () => {
    const mockFetch = async (url) => {
      if (String(url).includes("googleapis.com")) {
        return new Response("Quota exceeded", { status: 429 });
      }
      return new Response(new Uint8Array([0xff, 0xf3, 0x84, 0xc4, 0x00, 0x01]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      });
    };

    const res = await sintesisSuaraNadia(
      { GEMINI_API_KEY: "test-gemini-key" },
      "Halo Aldo!",
      {},
      mockFetch
    );
    assert.equal(res.provider, "google-id-fallback");
    assert.equal(res.mimeType, "audio/mpeg");
    assert.ok(res.audioBytes.byteLength >= 4);
  });

  it("kelolaPengaturanSuara mengatur mode on/off, ganti voice, dan sisipkanTombolDengarSuara aman", () => {
    const data = {};
    const info = kelolaPengaturanSuara(data, "");
    assert.equal(data.pengaturan_suara.autoTelegram, false);
    assert.equal(data.pengaturan_suara.voiceName, "Kore");
    assert.match(info.pesan, /PENGATURAN SUARA NADIA/);

    const nyala = kelolaPengaturanSuara(data, "on");
    assert.equal(nyala.ubahPengaturan, true);
    assert.equal(data.pengaturan_suara.autoTelegram, true);

    const ganti = kelolaPengaturanSuara(data, "voice Aoede");
    assert.equal(ganti.ubahPengaturan, true);
    assert.equal(data.pengaturan_suara.voiceName, "Aoede");

    const markup = sisipkanTombolDengarSuara(null);
    assert.equal(markup.inline_keyboard[0][0].callback_data, "suara:terakhir");
  });

  it("bangunPromptTtsUntukModel menjaga model 3.x 100% murni dan membungkus gemini-2.5 dengan #### TRANSCRIPT", () => {
    // Urutan wajib: seluruh model 3.x verbatim murni di depan sebelum 2.5
    assert.deepEqual(GEMINI_MODELS_TTS.slice(0, 3), [
      "gemini-3.8-flash-lite-tts",
      "gemini-3.8-flash-tts",
      "gemini-3.1-flash-tts-preview",
    ]);
    assert.equal(GEMINI_MODELS_TTS[3], "gemini-2.5-flash-preview-tts");

    const kalimat = "Jangan diam aja dong do, aku berasa kayak manekin etalase toko nih.";
    assert.equal(bangunPromptTtsUntukModel("gemini-3.8-flash-lite-tts", kalimat), kalimat);
    assert.equal(bangunPromptTtsUntukModel("gemini-3.1-flash-tts-preview", kalimat), kalimat);
    assert.equal(apakahModelTtsVerbatimMurni("gemini-3.1-flash-tts-preview"), true);

    const prompt25 = bangunPromptTtsUntukModel("gemini-2.5-flash-preview-tts", kalimat);
    assert.match(prompt25, /#### TRANSCRIPT\n/);
    assert.ok(prompt25.endsWith(kalimat));
    assert.doesNotMatch(prompt25, /Say the following/i);
    assert.equal(apakahModelTtsVerbatimMurni("gemini-2.5-flash-preview-tts"), false);
  });

  it("simpanCacheSuaraD1 & bacaCacheSuaraD1 menyimpan permanen audio model 3.x verbatim dan menolak model 2.5", async () => {
    resetCacheModelTts();
    const rows = new Map();
    const mockDb = {
      prepare(sql) {
        return {
          args: [],
          bind(...a) {
            this.args = a;
            return this;
          },
          async run() {
            if (sql.startsWith("INSERT OR REPLACE INTO voice_cache")) {
              const [hash, mime, model, voice, audio_b64, created_at] = this.args;
              rows.set(hash, { mime, model, voice, audio_b64, created_at });
            }
            return { success: true };
          },
          async first() {
            if (sql.startsWith("SELECT mime")) {
              return rows.get(this.args[0]) || null;
            }
            return null;
          },
        };
      },
    };
    const env = { DB: mockDb };
    const pcm = new Uint8Array(Buffer.from(buatPcmDummyBase64(4800), "base64"));
    const hash = await hitungHashCacheSuara("Aoede", "Halo Aldo!");

    // Tolak penyimpanan permanen untuk gemini-2.5 (mencegah cache teracuni)
    const tolak25 = await simpanCacheSuaraD1(env, hash, {
      provider: "gemini-tts",
      verbatimMurni: false,
      model: "gemini-2.5-flash-preview-tts",
      voiceName: "Aoede",
      pcmBytes: pcm,
      sampleRate: 24000,
      mimeType: "audio/wav",
    });
    assert.equal(tolak25, false);
    assert.equal(await bacaCacheSuaraD1(env, hash), null);

    // Simpan permanen untuk gemini-3.x verbatim murni
    const simpan3 = await simpanCacheSuaraD1(env, hash, {
      provider: "gemini-tts",
      verbatimMurni: true,
      model: "gemini-3.8-flash-lite-tts",
      voiceName: "Aoede",
      pcmBytes: pcm,
      sampleRate: 24000,
      mimeType: "audio/wav",
    });
    assert.equal(simpan3, true);
    const hit = await bacaCacheSuaraD1(env, hash);
    assert.ok(hit);
    assert.equal(hit.voiceName, "Aoede");
    assert.equal(hit.mimeType, "audio/mpeg");
    assert.ok(hit.audioBytes.byteLength > 100);
  });

  it("kirimVoiceTelegram mengirim multipart sendVoice ke Bot API Telegram", async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url: String(url), body: init.body });
      return new Response(JSON.stringify({ ok: true, result: { message_id: 99 } }), {
        status: 200,
      });
    };

    const mp3 = new Uint8Array([0xff, 0xf3, 0x84, 0xc4]);
    const out = await kirimVoiceTelegram("TOKEN123", 777, mp3, "", mockFetch);
    assert.equal(out.ok, true);
    assert.ok(calls.some((c) => c.url.endsWith("/sendVoice") && c.body instanceof FormData));
  });
});
