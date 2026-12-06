// Modul Sinkronisasi Kesehatan (Life Dashboard Companion / HC Webhook / Health Connect / JSON Datar)

const WIB_OFFSET_MS = 7 * 3600 * 1000;

function tanggalWIBDariTimestamp(ts) {
  const ms = typeof ts === "number" ? ts : Date.parse(String(ts || ""));
  if (Number.isNaN(ms)) return "";
  const d = new Date(ms + WIB_OFFSET_MS);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function angkaPositif(val) {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function ambilTimestampMs(rec) {
  if (!rec || typeof rec !== "object") return NaN;
  const kandidat =
    rec.time ||
    rec.session_end_time ||
    rec.end_time ||
    rec.endTime ||
    rec.bucket_end ||
    rec.start_time ||
    rec.startTime ||
    rec.bucket_start;
  return Date.parse(String(kandidat || ""));
}

function ekstrakDailyTotal(dailyTotals, hariIni) {
  if (!dailyTotals) return null;

  // Format Life Dashboard Companion (array of { date, steps, active_calories, total_calories, ... })
  if (Array.isArray(dailyTotals)) {
    if (dailyTotals.length === 0) return null;
    const cocokHariIni = dailyTotals.find((d) => d && d.date === hariIni);
    if (cocokHariIni) return cocokHariIni;
    // Jangan salah ambil tanggal 2 hari lalu jika bukan hariIni; hanya fallback jika tidak ada field date
    const tanpaTanggal = dailyTotals.find((d) => d && !d.date);
    return tanpaTanggal || null;
  }

  // Format object map lama ({ "2026-12-05": { steps, ... } })
  if (typeof dailyTotals === "object") {
    if (hariIni && dailyTotals[hariIni]) return dailyTotals[hariIni];
    const keys = Object.keys(dailyTotals).sort();
    return keys.length ? dailyTotals[keys[keys.length - 1]] : null;
  }

  return null;
}

function ekstrakDurasiTidurJam(rec) {
  if (!rec || typeof rec !== "object") return 0;

  // 1. Format resmi Life Dashboard Companion: duration_seconds (+ session_end_time)
  const durSec = Number(rec.duration_seconds ?? rec.durationSeconds);
  if (Number.isFinite(durSec) && durSec > 0) {
    return durSec / 3600;
  }

  // 2. Format durasi menit / jam langsung
  const durMin = Number(rec.duration_minutes ?? rec.durationMinutes);
  if (Number.isFinite(durMin) && durMin > 0) {
    return durMin / 60;
  }

  // 3. Format start_time & end_time (HC Webhook / Health Connect raw)
  const start = Date.parse(rec.start_time || rec.startTime || "");
  const end = Date.parse(rec.end_time || rec.endTime || rec.session_end_time || "");
  if (!Number.isNaN(start) && !Number.isNaN(end) && end > start) {
    return (end - start) / 3600000;
  }

  // 4. Fallback dari array stages jika total tidak tersedia
  if (Array.isArray(rec.stages) && rec.stages.length > 0) {
    let totalSec = 0;
    for (const st of rec.stages) {
      if (st?.stage === "awake" || st?.stage === "out_of_bed") continue;
      const stDur = Number(st?.duration_seconds);
      if (Number.isFinite(stDur) && stDur > 0) {
        totalSec += stDur;
      } else {
        const s = Date.parse(st?.start_time || "");
        const e = Date.parse(st?.end_time || "");
        if (!Number.isNaN(s) && !Number.isNaN(e) && e > s) {
          totalSec += (e - s) / 1000;
        }
      }
    }
    if (totalSec > 0) return totalSec / 3600;
  }

  return 0;
}

function ekstrakBpmTerbaru(daftar) {
  if (!Array.isArray(daftar) || daftar.length === 0) return undefined;

  let terbaik = null;
  let tsTerbaik = -Infinity;

  for (let i = 0; i < daftar.length; i++) {
    const rec = daftar[i];
    if (!rec || typeof rec !== "object") continue;
    const bpm = Number(
      rec.bpm ??
        rec.avg ??
        rec.average ??
        rec.beatsPerMinute ??
        rec.beats_per_minute ??
        rec.value ??
        rec.max
    );
    if (!Number.isFinite(bpm) || bpm <= 0) continue;

    const ts = ambilTimestampMs(rec);
    const skorTs = Number.isNaN(ts) ? i : ts;
    if (skorTs >= tsTerbaik) {
      tsTerbaik = skorTs;
      terbaik = bpm;
    }
  }

  return terbaik !== null ? terbaik : undefined;
}

function jumlahkanSeriesHariIni(daftar, hariIni, ambilNilai) {
  if (!Array.isArray(daftar) || daftar.length === 0) return undefined;
  const seen = new Set();
  let totalHariIni = 0;
  let adaCocokHariIni = false;
  let totalTanpaTanggal = 0;
  let adaTanpaTanggal = false;

  for (const rec of daftar) {
    if (!rec || typeof rec !== "object") continue;
    const val = Number(ambilNilai(rec));
    if (!Number.isFinite(val) || val <= 0) continue;

    if (rec.uuid) {
      if (seen.has(rec.uuid)) continue;
      seen.add(rec.uuid);
    }

    const ts = ambilTimestampMs(rec);
    if (Number.isNaN(ts)) {
      totalTanpaTanggal += val;
      adaTanpaTanggal = true;
      continue;
    }

    const tglRec = tanggalWIBDariTimestamp(ts);
    if (!hariIni || tglRec === hariIni) {
      totalHariIni += val;
      adaCocokHariIni = true;
    }
  }

  if (adaCocokHariIni) return totalHariIni;
  if (adaTanpaTanggal) return totalTanpaTanggal;
  return undefined;
}

export function apakahPayloadDiabaikan(payload) {
  if (!payload || typeof payload !== "object") return true;
  if (payload.test === true) return true;
  if (String(payload.source || "").toLowerCase() === "screen_time") return true;
  return false;
}

export function normalisasiPayloadKesehatan(payload, hariIni = "") {
  const out = {};
  if (!payload || typeof payload !== "object") return out;

  // 1. Format Life Dashboard Companion / HC Webhook: daily_totals (array atau object)
  const dt = ekstrakDailyTotal(payload.daily_totals, hariIni);
  if (dt) {
    const stepsDt = angkaPositif(dt.steps);
    if (stepsDt !== undefined) out.langkah = stepsDt;

    const activeCal = angkaPositif(dt.active_calories ?? dt.active_calories_kcal);
    const totalCal = angkaPositif(dt.total_calories ?? dt.total_calories_kcal);
    if (activeCal !== undefined && activeCal > 0) out.kalori = activeCal;
    else if (totalCal !== undefined && totalCal > 0) out.kalori = totalCal;
  }

  // 2. Steps array (raw { count } atau bucketed { total }) bila daily_totals tidak mengirim steps
  if (Array.isArray(payload.steps) && out.langkah === undefined) {
    const totalSteps = jumlahkanSeriesHariIni(
      payload.steps,
      hariIni,
      (s) => s.count ?? s.total ?? s.steps ?? s.value
    );
    if (totalSteps !== undefined && totalSteps > 0) out.langkah = totalSteps;
  }

  // 3. Sleep array (session_end_time + duration_seconds, atau start_time/end_time, atau stages)
  const sleepList = Array.isArray(payload.sleep)
    ? payload.sleep
    : Array.isArray(payload.sleep_sessions)
      ? payload.sleep_sessions
      : null;

  if (sleepList && sleepList.length > 0) {
    const seen = new Set();
    let totalJamHariIni = 0;
    let terbaruJam = 0;
    let terbaruTs = -Infinity;

    for (const rec of sleepList) {
      if (!rec || typeof rec !== "object") continue;
      if (rec.uuid) {
        if (seen.has(rec.uuid)) continue;
        seen.add(rec.uuid);
      }
      const jam = ekstrakDurasiTidurJam(rec);
      if (jam <= 0) continue;

      const ts = ambilTimestampMs(rec);
      const tglEnd = Number.isNaN(ts) ? "" : tanggalWIBDariTimestamp(ts);

      if (!hariIni || !tglEnd || tglEnd === hariIni) {
        totalJamHariIni += jam;
      }
      const skor = Number.isNaN(ts) ? 0 : ts;
      if (skor >= terbaruTs) {
        terbaruTs = skor;
        terbaruJam = jam;
      }
    }

    if (totalJamHariIni > 0) {
      out.jam_tidur = totalJamHariIni;
    } else if (terbaruJam > 0 && !hariIni) {
      out.jam_tidur = terbaruJam;
    }
  }

  // 4. Heart rate array (raw { bpm, time } atau bucketed { avg, min, max, bucket_end }) + fallback resting_heart_rate
  if (Array.isArray(payload.heart_rate) && payload.heart_rate.length > 0) {
    const bpm = ekstrakBpmTerbaru(payload.heart_rate);
    if (bpm !== undefined) out.detak_jantung = bpm;
  }
  if (out.detak_jantung === undefined && Array.isArray(payload.resting_heart_rate)) {
    const rhr = ekstrakBpmTerbaru(payload.resting_heart_rate);
    if (rhr !== undefined) out.detak_jantung = rhr;
  }

  // 5. Kalori dari array active_calories / total_calories bila tidak ada di daily_totals
  if (out.kalori === undefined) {
    const activeArr = payload.active_calories ?? payload.active_calories_burned;
    const totalArr = payload.total_calories ?? payload.total_calories_burned;

    const sumActive = jumlahkanSeriesHariIni(
      activeArr,
      hariIni,
      (c) => c.calories ?? c.total ?? c.energy_kcal ?? c.kcal ?? c.value
    );
    if (sumActive !== undefined && sumActive > 0) {
      out.kalori = sumActive;
    } else {
      const sumTotal = jumlahkanSeriesHariIni(
        totalArr,
        hariIni,
        (c) => c.calories ?? c.total ?? c.energy_kcal ?? c.kcal ?? c.value
      );
      if (sumTotal !== undefined && sumTotal > 0) {
        out.kalori = sumTotal;
      }
    }
  }

  // 6. Format JSON datar sederhana (backward compatible)
  if (
    out.langkah === undefined &&
    (payload.langkah !== undefined || typeof payload.steps === "number" || typeof payload.steps === "string")
  ) {
    const val = angkaPositif(payload.langkah ?? payload.steps);
    if (val !== undefined) out.langkah = val;
  }
  if (out.jam_tidur === undefined) {
    if (payload.jam_tidur !== undefined || payload.sleep_hours !== undefined) {
      const val = angkaPositif(payload.jam_tidur ?? payload.sleep_hours);
      if (val !== undefined) out.jam_tidur = val;
    } else if (payload.sleep_minutes !== undefined) {
      const val = angkaPositif(payload.sleep_minutes);
      if (val !== undefined) out.jam_tidur = val / 60;
    }
  }
  if (
    out.detak_jantung === undefined &&
    (payload.detak_jantung !== undefined ||
      typeof payload.heart_rate === "number" ||
      payload.bpm !== undefined)
  ) {
    const val = angkaPositif(payload.detak_jantung ?? payload.heart_rate ?? payload.bpm);
    if (val !== undefined && val > 0) out.detak_jantung = val;
  }
  if (
    out.kalori === undefined &&
    (payload.kalori !== undefined || payload.calories !== undefined)
  ) {
    const val = angkaPositif(payload.kalori ?? payload.calories);
    if (val !== undefined) out.kalori = val;
  }

  return out;
}

export function ringkasKunciPayload(payload) {
  if (!payload || typeof payload !== "object") return [];
  const menarik = [
    "daily_totals",
    "steps",
    "sleep",
    "sleep_sessions",
    "heart_rate",
    "resting_heart_rate",
    "active_calories",
    "total_calories",
    "oxygen_saturation",
    "exercise",
  ];
  return menarik.filter((k) => {
    const v = payload[k];
    if (Array.isArray(v)) return v.length > 0;
    return Boolean(v && typeof v === "object" && Object.keys(v).length > 0);
  });
}
