import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  konversiPesanKeGemini,
  panggilGemini,
  cariWebGemini,
  panggilOtakHybrid,
  ringkasTransaksiUntukKonteks,
  bangunPromptRefleksiTool,
} from "../src/modules/ai-brain.js";

describe("ai-brain: konversiPesanKeGemini", () => {
  it("memisahkan pesan system ke systemInstruction dan menggabungkan pesan user berurutan", () => {
    const msgs = [
      { role: "system", content: "Aturan sistem 1" },
      { role: "user", content: "Konteks JSON" },
      { role: "user", content: "Halo Nadia" },
      { role: "assistant", content: "Hai Aldo!" },
      { role: "user", content: "Gimana hari ini?" },
    ];
    const { systemInstruction, contents } = konversiPesanKeGemini(msgs);
    assert.equal(systemInstruction.parts[0].text, "Aturan sistem 1");
    assert.equal(contents.length, 3);
    assert.equal(contents[0].role, "user");
    assert.match(contents[0].parts[0].text, /Konteks JSON/);
    assert.match(contents[0].parts[0].text, /Halo Nadia/);
    assert.equal(contents[1].role, "model");
    assert.equal(contents[2].role, "user");
  });
});

describe("ai-brain: panggilGemini & fallback chain", () => {
  it("mengirim x-goog-api-key di header (bukan URL), memakai responseMimeType JSON, dan fallback antar model jika 404/429", async () => {
    const calls = [];
    const fakeFetch = async (url, opts) => {
      calls.push({ url: String(url), headers: opts.headers, body: JSON.parse(opts.body) });
      if (calls.length === 1) {
        return new Response(JSON.stringify({ error: { code: 404, message: "not found" } }), { status: 404 });
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"mood":"senang","balasan":"Halo!"}' }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const res = await panggilGemini(
      { GEMINI_API_KEY: "AIza-SECRET-TEST", GEMINI_MODEL: "gemini-custom-test" },
      [
        { role: "system", content: "Kamu Nadia" },
        { role: "user", content: "Tes" },
      ],
      { mode: "chat", wantJson: true, maxTokens: 500 },
      fakeFetch
    );

    assert.equal(res.provider, "gemini");
    assert.match(res.text, /Halo/);
    assert.equal(calls.length, 2);
    // Pastikan API key TIDAK pernah masuk ke query URL
    assert.equal(calls[0].url.includes("AIza-SECRET-TEST"), false);
    assert.equal(calls[0].headers["x-goog-api-key"], "AIza-SECRET-TEST");
    assert.equal(calls[0].body.generationConfig.responseMimeType, "application/json");
  });

  it("mengarahkan key AI Studio (termasuk awalan AQ.) ke generativelanguage.googleapis.com dan membersihkan tanda kutip", async () => {
    let capturedUrl = "";
    let capturedKey = "";
    let capturedBody = null;
    const fakeFetch = async (url, opts) => {
      capturedUrl = String(url);
      capturedKey = opts.headers["x-goog-api-key"];
      capturedBody = JSON.parse(opts.body);
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: "OK" }] } }] }),
        { status: 200 }
      );
    };

    const res = await panggilGemini(
      { GEMINI_API_KEY: '"AQ.AIStudioKey123" ' },
      [{ role: "user", content: "Halo" }],
      { mode: "chat" },
      fakeFetch
    );
    assert.equal(res.provider, "gemini");
    assert.equal(res.modeEndpoint, "ai-studio");
    assert.match(capturedUrl, /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-3\.5-flash:generateContent$/);
    assert.equal(capturedKey, "AQ.AIStudioKey123");
    assert.deepEqual(capturedBody.generationConfig.thinkingConfig, { thinkingBudget: 0 });
  });
});

describe("ai-brain: cariWebGemini (Google Search Grounding + free RSS fallback)", () => {
  it("memakai tools google_search tanpa responseMimeType dan mengekstrak sumber sitasi", async () => {
    let capturedBody = null;
    const fakeFetch = async (_url, opts) => {
      capturedBody = JSON.parse(opts.body);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: { parts: [{ text: "Cuaca Jakarta hari ini cerah berawan 31°C." }] },
              groundingMetadata: {
                groundingChunks: [
                  { web: { uri: "https://bmkg.go.id/cuaca", title: "BMKG Cuaca" } },
                  { web: { uri: "https://bmkg.go.id/cuaca", title: "BMKG Cuaca" } },
                  { web: { uri: "https://weather.com/id", title: "Weather.com" } },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );
    };

    const res = await cariWebGemini(
      { GEMINI_API_KEY: "AIza-KEY", GEMINI_ENABLE_SEARCH: "true" },
      "cuaca jakarta hari ini",
      "Aldo",
      fakeFetch
    );
    assert.equal(res.ok, true);
    assert.match(res.ringkasan, /31°C/);
    assert.equal(res.sumber.length, 2);
    assert.deepEqual(capturedBody.tools, [{ google_search: {} }]);
    assert.equal(capturedBody.generationConfig?.responseMimeType, undefined);
  });

  it("mengambil berita & Wikipedia paralel gratis lalu merangkumnya lewat Gemini (termasuk query 'apa itu vscode')", async () => {
    const fakeFetch = async (url) => {
      const u = String(url);
      if (u.includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Visual Studio Code adalah code editor gratis buatan Microsoft!" }] } }],
          }),
          { status: 200 }
        );
      }
      if (u.includes("id.wikipedia.org")) {
        assert.match(u, /srsearch=vscode/i);
        return new Response(
          JSON.stringify({
            query: { search: [{ title: "Visual Studio Code", snippet: "Editor kode sumber buatan Microsoft" }] },
          }),
          { status: 200 }
        );
      }
      return new Response("", { status: 404 });
    };

    const res = await cariWebGemini({ GEMINI_API_KEY: "AQ.FREE" }, "apa itu vscode", "Aldo", fakeFetch);
    assert.equal(res.ok, true);
    assert.match(res.ringkasan, /Visual Studio Code/);
    assert.equal(res.sumber.length, 1);
  });
});

describe("ai-brain: panggilOtakHybrid (Gemini -> Cloudflare Workers AI fallback)", () => {
  it("jatuh otomatis ke Cloudflare Workers AI jika Gemini gagal atau belum dikonfigurasi", async () => {
    const cfCalls = [];
    const env = {
      GEMINI_API_KEY: "AIza-FAIL",
      AI: {
        async run(model, payload) {
          cfCalls.push({ model, payload });
          return { response: '{"mood":"semangat","balasan":"Fallback CF sukses"}' };
        },
      },
    };
    const failingFetch = async () => new Response("rate limited", { status: 429 });

    const res = await panggilOtakHybrid(
      env,
      [{ role: "user", content: "Halo" }],
      { mode: "chat", wantJson: true },
      { fetchFn: failingFetch }
    );
    assert.equal(res.provider, "cloudflare");
    assert.match(res.text, /Fallback CF sukses/);
    assert.ok(cfCalls.length >= 1);
  });
});

describe("ai-brain: Context Compression & 2-Step ReAct Prompt", () => {
  it("meringkas transaksi bulanan per kategori dan hanya menyimpan 8 transaksi terbaru", () => {
    const tx = [];
    for (let i = 1; i <= 15; i++) {
      tx.push({
        id: i,
        tipe: i % 3 === 0 ? "masuk" : "keluar",
        jumlah: 10000 * i,
        kategori: i % 2 === 0 ? "Makan" : "Transport",
        kantong: "Harian",
        catatan: `Tx ${i}`,
        tanggal: "05/12/2026",
      });
    }
    const ringkas = ringkasTransaksiUntukKonteks(tx);
    assert.equal(ringkas.terbaru.length, 8);
    assert.equal(ringkas.terbaru[7].catatan, "Tx 15");
    assert.ok(ringkas.total_keluar > 0);
    assert.ok(ringkas.total_masuk > 0);
    assert.ok(ringkas.pengeluaran_per_kategori.Makan > 0);
  });

  it("membangun prompt refleksi ReAct langkah ke-2 berisi hasil tool nyata", () => {
    const msgs = bangunPromptRefleksiTool(
      "Harga BTC sekarang berapa ya?",
      ["₿ Bitcoin Spot (Binance): Rp 1.520.000.000 (24j: +2.4%)"],
      "santai"
    );
    assert.equal(msgs.length, 2);
    assert.match(msgs[1].content, /1\.520\.000\.000/);
  });
});
