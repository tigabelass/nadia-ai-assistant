import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("Nadia 2D WebGL2 VTuber dashboard integration", () => {
  it("menyertakan runtime Keshin2D MIT + hanya model nadia (tanpa karakter bawaan lain)", () => {
    const modelsDir = path.resolve("public/vtuber/models");
    assert.ok(fs.existsSync(modelsDir), "Folder public/vtuber/models harus ada");
    const entries = fs.readdirSync(modelsDir);
    assert.deepEqual(entries, ["nadia"], "Hanya model nadia yang boleh dipublikasikan");
    assert.ok(fs.existsSync(path.resolve("public/vtuber/LICENSE")), "MIT LICENSE wajib disertakan");
    assert.ok(fs.existsSync(path.resolve("public/vtuber/embed.html")), "embed.html wajib ada");
  });

  it("model.json Nadia valid lengkap dengan keyEye, keyMouth, legIK, dan seluruh file PNG layer", () => {
    const modelPath = path.resolve("public/vtuber/models/nadia/model.json");
    const model = JSON.parse(fs.readFileSync(modelPath, "utf8"));
    assert.ok(model.keyEye?.L?.open && model.keyEye?.R?.open, "keyEye L/R wajib tersedia");
    assert.ok(model.keyMouth?.keys?.a && model.keyMouth?.keys?.closed, "keyMouth wajib tersedia");
    assert.ok(model.legIK?.L && model.legIK?.R, "Full-body legIK L/R wajib tersedia");
    assert.ok(Array.isArray(model.layers) && model.layers.length >= 90, "Minimal 90 layer aktif");

    for (const layer of model.layers) {
      const partFile = path.resolve("public/vtuber/models/nadia/parts", layer.src);
      assert.ok(fs.existsSync(partFile), `File part ${layer.src} (${layer.name}) harus ada`);
      assert.ok(fs.statSync(partFile).size > 0, `File part ${layer.src} tidak boleh kosong`);
    }
  });

  it("NadiaVtuberStage terpasang di DashboardPage dan terhubung ke mood, TTS suara, & formant lip-sync", () => {
    const stageSrc = fs.readFileSync(path.resolve("components/NadiaVtuberStage.jsx"), "utf8");
    const lipsyncSrc = fs.readFileSync(path.resolve("public/vtuber/js/lipsync.js"), "utf8");
    const pageSrc = fs.readFileSync(path.resolve("app/page.jsx"), "utf8");
    assert.match(stageSrc, /\/vtuber\/embed\.html\?model=nadia/);
    assert.match(stageSrc, /\/api\/tts/);
    assert.match(stageSrc, /voice:\s*"Aoede"/);
    assert.match(lipsyncSrc, /createTtsLipSyncPlayer/);
    assert.match(pageSrc, /<NadiaVtuberStage/);
    assert.match(pageSrc, /speechEvent=\{vtuberSpeech\}/);
  });

  it("NadiaLobby desktop terpasang dengan latar kamar Gen Z, panel detail, dan toggle Mode Klasik", () => {
    const bgPath = path.resolve("public/lobby/kamar-nadia.jpg");
    assert.ok(fs.existsSync(bgPath), "Background kamar-nadia.jpg harus tersedia");
    assert.ok(fs.statSync(bgPath).size > 50_000, "Background kamar-nadia.jpg tidak boleh kosong");

    const lobbySrc = fs.readFileSync(path.resolve("components/NadiaLobby.jsx"), "utf8");
    const pageSrc = fs.readFileSync(path.resolve("app/page.jsx"), "utf8");
    assert.match(lobbySrc, /\/lobby\/kamar-nadia\.jpg/);
    assert.match(lobbySrc, /NGOBROL SAMA NADIA/);
    assert.match(lobbySrc, /onModeKlasik/);
    assert.match(pageSrc, /<NadiaLobby/);
    assert.match(pageSrc, /variant="lobby"/);
    assert.match(pageSrc, /Buka Mode Lobby Nadia/);
  });
});
