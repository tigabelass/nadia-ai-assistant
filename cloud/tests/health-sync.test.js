import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalisasiPayloadKesehatan,
  apakahPayloadDiabaikan,
} from "../src/modules/health-sync.js";

describe("health-sync: Life Dashboard Companion (owen282000) real payload", () => {
  it("memilih entry hariIni dari array daily_totals dan membaca active_calories / total_calories tanpa suffix _kcal", () => {
    const payload = {
      source: "health_connect",
      daily_totals: [
        { date: "2026-12-03", steps: 2724, active_calories: 190.5, total_calories: 1650 },
        { date: "2026-12-05", steps: 4320, active_calories: 312.4, total_calories: 1890.2 },
        { date: "2026-12-04", steps: 384, active_calories: 40, total_calories: 1400 },
      ],
    };

    const out = normalisasiPayloadKesehatan(payload, "2026-12-05");
    assert.equal(out.langkah, 4320);
    assert.equal(out.kalori, 312.4);
  });

  it("membaca durasi tidur dari format sleep Life Dashboard (session_end_time + duration_seconds)", () => {
    const payload = {
      source: "health_connect",
      sleep: [
        {
          uuid: "old-sleep",
          session_end_time: "2026-12-04T00:10:00Z", // 07:10 WIB tanggal 4
          duration_seconds: 18000,
          stages: [],
        },
        {
          uuid: "night-sleep",
          session_end_time: "2026-12-04T23:30:00Z", // 06:30 WIB tanggal 5!
          duration_seconds: 25200, // 7 jam
          stages: [],
        },
        {
          uuid: "nap-sleep",
          session_end_time: "2026-12-05T07:00:00Z", // 14:00 WIB tanggal 5!
          duration_seconds: 1800, // 0.5 jam
          stages: [],
        },
      ],
    };

    const out = normalisasiPayloadKesehatan(payload, "2026-12-05");
    assert.equal(out.jam_tidur, 7.5);
  });

  it("membaca heart_rate baik format raw (unsorted) maupun bucketed (avg/min/max), serta fallback resting_heart_rate", () => {
    // 1. Raw unsorted (terbaru di index 0)
    const rawUnsorted = {
      heart_rate: [
        { bpm: 78, time: "2026-12-05T14:00:00Z" },
        { bpm: 64, time: "2026-12-05T08:00:00Z" },
      ],
    };
    assert.equal(normalisasiPayloadKesehatan(rawUnsorted, "2026-12-05").detak_jantung, 78);

    // 2. Bucketed aggregate (saat Data Resolution aktif)
    const bucketed = {
      heart_rate: [
        { bucket_start: "2026-12-05T12:00:00Z", bucket_end: "2026-12-05T13:00:00Z", sample_count: 12, avg: 82.4, min: 68, max: 96 },
        { bucket_start: "2026-12-05T13:00:00Z", bucket_end: "2026-12-05T14:00:00Z", sample_count: 10, avg: 74.6, min: 65, max: 88 },
      ],
    };
    assert.equal(normalisasiPayloadKesehatan(bucketed, "2026-12-05").detak_jantung, 74.6);

    // 3. Fallback resting_heart_rate jika heart_rate kosong
    const restingOnly = {
      resting_heart_rate: [
        { bpm: 59, time: "2026-12-05T06:00:00Z" },
      ],
    };
    assert.equal(normalisasiPayloadKesehatan(restingOnly, "2026-12-05").detak_jantung, 59);
  });

  it("menjumlahkan active_calories atau total_calories top-level hari ini jika daily_totals tidak mengirim kalori", () => {
    const payload = {
      daily_totals: [{ date: "2026-12-05", steps: 1601 }],
      active_calories: [
        { calories: 120.5, start_time: "2026-12-05T01:00:00Z", end_time: "2026-12-05T02:00:00Z" },
        { calories: 85.5, start_time: "2026-12-05T05:00:00Z", end_time: "2026-12-05T06:00:00Z" },
        { calories: 999, start_time: "2026-12-04T05:00:00Z", end_time: "2026-12-04T06:00:00Z" }, // kemarin, abaikan
      ],
    };
    const out = normalisasiPayloadKesehatan(payload, "2026-12-05");
    assert.equal(out.langkah, 1601);
    assert.equal(out.kalori, 206);
  });

  it("mendukung format bucketed steps dan legacy flat JSON maupun start_time/end_time sleep", () => {
    const bucketSteps = {
      steps: [
        { bucket_start: "2026-12-05T02:00:00Z", bucket_end: "2026-12-05T03:00:00Z", sample_count: 5, total: 900 },
        { bucket_start: "2026-12-05T04:00:00Z", bucket_end: "2026-12-05T05:00:00Z", sample_count: 4, total: 700 },
      ],
      sleep: [
        { start_time: "2026-12-04T16:00:00Z", end_time: "2026-12-04T22:30:00Z" }, // 23:00 - 05:30 WIB (6.5 jam)
      ],
    };
    const out = normalisasiPayloadKesehatan(bucketSteps, "2026-12-05");
    assert.equal(out.langkah, 1600);
    assert.equal(out.jam_tidur, 6.5);

    const flat = normalisasiPayloadKesehatan(
      { langkah: 5100, jam_tidur: 7.2, detak_jantung: 72, kalori: 420 },
      "2026-12-05"
    );
    assert.deepEqual(flat, { langkah: 5100, jam_tidur: 7.2, detak_jantung: 72, kalori: 420 });
  });

  it("mengenali test ping dan payload screen_time agar tidak menimpa data jam", () => {
    assert.equal(apakahPayloadDiabaikan({ test: true }), true);
    assert.equal(apakahPayloadDiabaikan({ source: "screen_time" }), true);
    assert.equal(apakahPayloadDiabaikan({ source: "health_connect", daily_totals: [] }), false);
  });
});
