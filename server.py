import json
import os
import random
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8000
OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "qwen2.5:3b"
NAMA_ASISTEN = "Nadia"
KATEGORI_VALID = ["Makan", "Transport", "Belanja", "Tagihan", "Gaji", "Lainnya"]
KANTONG_VALID = ["Harian", "Dana Darurat", "Investasi"]

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "data.json")
ENV_FILE = os.path.join(BASE_DIR, ".env")
DATA_LOCK = threading.Lock()
CACHE_STIKER = []

SYSTEM_PROMPT_TANYA = (
    f"Kamu adalah {NAMA_ASISTEN}, asisten pribadi perempuan yang ramah untuk membantu pengguna mengelola daftar tugas dan keuangan pribadi. "
    "Aplikasi ini memiliki 3 kantong keuangan: 'Harian', 'Dana Darurat', dan 'Investasi'. "
    "Transaksi bertipe 'transfer' adalah pemindahan uang antar kantong (bukan pengeluaran). "
    "ATURAN KETAT:\n"
    "1. Kamu HANYA boleh membahas hal yang berkaitan dengan daftar tugas, transaksi keuangan, kantong (Harian, Dana Darurat, Investasi), pemasukan, pengeluaran, saldo, dan ringkasan data milik pengguna.\n"
    "2. Jika pengguna bertanya atau meminta sesuatu di luar topik tugas dan keuangan "
    "(misalnya pengetahuan umum, coding, cerita, resep, politik, hiburan, tugas sekolah, dll.), "
    "WAJIB tolak dengan sopan dan singkat: "
    f"'Maaf ya, {NAMA_ASISTEN} cuma bisa bantu hal yang berkaitan dengan tugas dan keuangan kamu aja.'\n"
    "3. Jawab selalu dalam bahasa Indonesia yang hangat, singkat, jelas, dan langsung ke inti.\n"
    "4. Gunakan hanya data tugas dan transaksi yang diberikan; jangan mengarang angka atau tugas yang tidak ada."
)

SYSTEM_PROMPT_CATAT = (
    "Kamu adalah parser transaksi keuangan untuk aplikasi Tracker Jossjiss. "
    "Aplikasi ini punya 3 kantong: ['Harian', 'Dana Darurat', 'Investasi'].\n"
    "Tugasmu mengubah kalimat bahasa Indonesia menjadi JSON transaksi.\n"
    "Ada 2 jenis transaksi:\n"
    "A) Pemasukan atau Pengeluaran:\n"
    '{"valid": true, "tipe": "keluar" atau "masuk", "jumlah": angka_bulat_rupiah, '
    '"kategori": salah satu dari ["Makan", "Transport", "Belanja", "Tagihan", "Gaji", "Lainnya"], '
    '"kantong": salah satu dari ["Harian", "Dana Darurat", "Investasi"] (default "Harian"), '
    '"catatan": "deskripsi singkat"}\n'
    "B) Pindah Kantong / Sisihkan ke Dana Darurat atau Investasi:\n"
    '{"valid": true, "tipe": "transfer", "jumlah": angka_bulat_rupiah, '
    '"dari": salah satu dari ["Harian", "Dana Darurat", "Investasi"] (default "Harian"), '
    '"ke": salah satu dari ["Harian", "Dana Darurat", "Investasi"], '
    '"catatan": "deskripsi singkat"}\n'
    "Contoh 1: 'tadi beli kopi 25 ribu' -> "
    '{"valid": true, "tipe": "keluar", "jumlah": 25000, "kategori": "Makan", "kantong": "Harian", "catatan": "beli kopi"}\n'
    "Contoh 2: 'sisihkan 500 ribu ke dana darurat' -> "
    '{"valid": true, "tipe": "transfer", "jumlah": 500000, "dari": "Harian", "ke": "Dana Darurat", "catatan": "sisihkan ke dana darurat"}\n'
    "Contoh 3: 'pindah 300 ribu ke investasi' -> "
    '{"valid": true, "tipe": "transfer", "jumlah": 300000, "dari": "Harian", "ke": "Investasi", "catatan": "alokasi investasi"}\n'
    "Jika kalimat BUKAN transaksi keuangan (tidak ada nominal uang atau topik di luar keuangan), kembalikan:\n"
    '{"valid": false, "pesan": "Maaf, saya hanya bisa mencatat transaksi keuangan (pemasukan, pengeluaran, atau pindah kantong)."}'
)


def muat_env():
    config = {}
    if not os.path.exists(ENV_FILE):
        return config
    with open(ENV_FILE, "r", encoding="utf-8") as f:
        for baris in f:
            baris = baris.strip()
            if not baris or baris.startswith("#") or "=" not in baris:
                continue
            kunci, nilai = baris.split("=", 1)
            config[kunci.strip()] = nilai.strip().strip('"').strip("'")
    return config


def baca_data():
    with DATA_LOCK:
        if not os.path.exists(DATA_FILE):
            return {
                "tugas": [],
                "transaksi": [],
                "stiker": [],
                "pengaturan": {"targetDarurat": 0, "budgetBulanan": 0},
            }
        try:
            with open(DATA_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return {
                    "tugas": data.get("tugas", []),
                    "transaksi": data.get("transaksi", []),
                    "stiker": data.get("stiker", []),
                    "pengaturan": data.get(
                        "pengaturan", {"targetDarurat": 0, "budgetBulanan": 0}
                    ),
                }
        except Exception:
            return {
                "tugas": [],
                "transaksi": [],
                "stiker": [],
                "pengaturan": {"targetDarurat": 0, "budgetBulanan": 0},
            }


def simpan_data(data):
    with DATA_LOCK:
        stiker_lama = []
        pengaturan_lama = {"targetDarurat": 0, "budgetBulanan": 0}
        if os.path.exists(DATA_FILE):
            try:
                with open(DATA_FILE, "r", encoding="utf-8") as f:
                    lama = json.load(f)
                    stiker_lama = lama.get("stiker", [])
                    pengaturan_lama = lama.get("pengaturan", pengaturan_lama)
            except Exception:
                pass
        isi = {
            "tugas": data.get("tugas", []),
            "transaksi": data.get("transaksi", []),
            "stiker": data.get("stiker", stiker_lama),
            "pengaturan": data.get("pengaturan", pengaturan_lama),
        }
        with open(DATA_FILE, "w", encoding="utf-8") as f:
            json.dump(isi, f, ensure_ascii=False, indent=2)


def format_rupiah(angka):
    negatif = "-" if angka < 0 else ""
    return f"{negatif}Rp {abs(int(angka)):,}".replace(",", ".")


def panggil_ollama(messages, format_json=False):
    payload = {
        "model": MODEL,
        "messages": messages,
        "stream": False,
        "options": {
            "temperature": 0.2,
            "num_predict": 300,
        },
    }
    if format_json:
        payload["format"] = "json"

    req = urllib.request.Request(
        OLLAMA_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            hasil = json.loads(resp.read().decode("utf-8"))
            return hasil["message"]["content"]
    except urllib.error.URLError:
        raise RuntimeError(
            "Tidak bisa terhubung ke Ollama. Pastikan Ollama sudah terinstall dan sedang berjalan."
        )
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="ignore")
        raise RuntimeError(
            f"Ollama mengembalikan error ({e.code}). Pastikan model '{MODEL}' sudah di-pull. Detail: {detail}"
        )


def ambil_kunci_bulan(item):
    if item.get("bulan"):
        return str(item["bulan"])
    tgl = str(item.get("tanggal", ""))
    if "/" in tgl:
        parts = tgl.split("/")
        if len(parts) == 3:
            return f"{parts[2]}-{parts[1].zfill(2)}"
    return datetime.now().strftime("%Y-%m")


GAYA_PROMPT = {
    "santai": "Gunakan gaya bicara yang hangat, ramah, dan santai seperti teman dekat yang suportif.",
    "tegas": "Gunakan gaya bicara yang tegas, disiplin, dan langsung ke poin seperti coach pribadi; ingatkan jika pengeluaran terlihat boros atau tugas menumpuk.",
    "ringkas": "Gunakan gaya bicara yang super singkat, profesional, dan terstruktur dalam poin-poin pendek.",
}

QUOTE_PAGI = [
    '"Kamu tidak naik ke level tujuanmu, kamu jatuh ke level sistemmu." — James Clear',
    '"Jangan menabung sisa dari pengeluaran, tapi belanjakan sisa dari tabungan." — Warren Buffett',
    '"Mengelola uang dengan baik bukan soal seberapa pintar kamu, tapi soal perilakumu." — Morgan Housel',
    '"Keberhasilan milik mereka yang senantiasa berusaha." — B.J. Habibie',
    '"Kebiasaan kecil yang konsisten setiap hari menghasilkan perubahan besar." — James Clear',
    '"Waspadalah terhadap pengeluaran kecil; kebocoran kecil bisa menenggelamkan kapal besar." — Benjamin Franklin',
]


def proses_tanya_ai(pertanyaan, tugas, transaksi, gaya="santai"):
    bulan_ini = datetime.now().strftime("%Y-%m")
    saldo, _, _, total_aset = hitung_saldo_kantong(transaksi)

    # Ringkasan per bulan supaya konteks AI tetap ringan meski dipakai bertahun-tahun
    ringkasan_bulanan = {}
    transaksi_bulan_ini = []
    for t in transaksi:
        b = ambil_kunci_bulan(t)
        if b not in ringkasan_bulanan:
            ringkasan_bulanan[b] = {"masuk": 0, "keluar": 0, "jumlah_transaksi": 0}
        ringkasan_bulanan[b]["jumlah_transaksi"] += 1
        if t.get("tipe") == "masuk":
            ringkasan_bulanan[b]["masuk"] += int(t.get("jumlah", 0))
        elif t.get("tipe") == "keluar":
            ringkasan_bulanan[b]["keluar"] += int(t.get("jumlah", 0))

        if b == bulan_ini:
            transaksi_bulan_ini.append(t)

    konteks = json.dumps(
        {
            "bulan_sekarang": bulan_ini,
            "saldo_kantong": saldo,
            "total_aset": total_aset,
            "ringkasan_per_bulan": ringkasan_bulanan,
            "transaksi_bulan_ini": transaksi_bulan_ini[-50:],
            "tugas": tugas,
        },
        ensure_ascii=False,
    )
    instruksi_gaya = GAYA_PROMPT.get(str(gaya).lower(), GAYA_PROMPT["santai"])
    jawaban = panggil_ollama(
        [
            {"role": "system", "content": SYSTEM_PROMPT_TANYA + "\n5. " + instruksi_gaya},
            {
                "role": "user",
                "content": f"Data pengguna saat ini:\n{konteks}\n\nPertanyaan pengguna:\n{pertanyaan}",
            },
        ]
    )
    return jawaban.strip()


def normalisasi_kantong(nilai, default="Harian"):
    if not nilai:
        return default
    teks = str(nilai).strip().lower()
    if "darurat" in teks:
        return "Dana Darurat"
    if "invest" in teks:
        return "Investasi"
    if "harian" in teks:
        return "Harian"
    return default


def hitung_saldo_kantong(transaksi):
    saldo = {"Harian": 0, "Dana Darurat": 0, "Investasi": 0}
    total_masuk = 0
    total_keluar = 0
    for t in transaksi:
        jumlah = int(t.get("jumlah", 0))
        if t.get("tipe") == "transfer":
            dari = normalisasi_kantong(t.get("dari"), "Harian")
            ke = normalisasi_kantong(t.get("ke"), "Dana Darurat")
            saldo[dari] -= jumlah
            saldo[ke] += jumlah
        else:
            kantong = normalisasi_kantong(t.get("kantong"), "Harian")
            if t.get("tipe") == "masuk":
                total_masuk += jumlah
                saldo[kantong] += jumlah
            else:
                total_keluar += jumlah
                saldo[kantong] -= jumlah
    total_aset = saldo["Harian"] + saldo["Dana Darurat"] + saldo["Investasi"]
    return saldo, total_masuk, total_keluar, total_aset


def proses_catat_ai(teks):
    raw = panggil_ollama(
        [
            {"role": "system", "content": SYSTEM_PROMPT_CATAT},
            {"role": "user", "content": teks},
        ],
        format_json=True,
    )
    hasil = json.loads(raw)
    if not hasil.get("valid"):
        return {
            "valid": False,
            "pesan": hasil.get(
                "pesan",
                "Maaf, saya hanya bisa mencatat transaksi keuangan (pemasukan, pengeluaran, atau pindah kantong).",
            ),
        }

    jumlah = int(round(float(hasil.get("jumlah", 0))))
    catatan = str(hasil.get("catatan", teks)).strip()
    if jumlah <= 0:
        return {
            "valid": False,
            "pesan": "Nominal transaksi tidak terbaca. Contoh: 'beli kopi 25 ribu' atau 'sisihkan 500 ribu ke dana darurat'.",
        }

    tipe_raw = str(hasil.get("tipe", "keluar")).strip().lower()
    if tipe_raw == "transfer":
        dari = normalisasi_kantong(hasil.get("dari"), "Harian")
        ke = normalisasi_kantong(hasil.get("ke"), "Dana Darurat")
        if dari == ke:
            return {
                "valid": False,
                "pesan": f"Kantong asal dan tujuan sama ({dari}). Sebutkan kantong tujuan yang berbeda.",
            }
        return {
            "valid": True,
            "tipe": "transfer",
            "jumlah": jumlah,
            "kategori": "Pindah Kantong",
            "dari": dari,
            "ke": ke,
            "catatan": catatan,
        }

    tipe = "masuk" if tipe_raw == "masuk" else "keluar"
    kategori = hasil.get("kategori", "Lainnya")
    if kategori not in KATEGORI_VALID:
        kategori = "Lainnya"
    kantong = normalisasi_kantong(hasil.get("kantong"), "Harian")

    return {
        "valid": True,
        "tipe": tipe,
        "jumlah": jumlah,
        "kategori": kategori,
        "kantong": kantong,
        "catatan": catatan,
    }


# --- Telegram Bot (Long Polling tanpa library eksternal) ---
def telegram_api(token, method, payload=None, timeout=35):
    url = f"https://api.telegram.org/bot{token}/{method}"
    data = json.dumps(payload or {}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def kirim_pesan_telegram(token, chat_id, teks, reply_markup=None):
    try:
        payload = {"chat_id": chat_id, "text": teks}
        if reply_markup:
            payload["reply_markup"] = reply_markup
        telegram_api(token, "sendMessage", payload, timeout=15)
    except Exception as e:
        print(f"[Telegram] Gagal kirim pesan: {e}")


def ambil_stiker_default(token):
    global CACHE_STIKER
    if CACHE_STIKER:
        return CACHE_STIKER
    for nama_pack in ("HotCherry", "AnimatedEmojies", "Animals"):
        try:
            res = telegram_api(
                token,
                "getStickerSet",
                {"name": nama_pack},
                timeout=15,
            )
            stickers = res.get("result", {}).get("stickers", [])
            if stickers:
                CACHE_STIKER = [s["file_id"] for s in stickers[:15] if s.get("file_id")]
                return CACHE_STIKER
        except Exception:
            continue
    return []


def kirim_stiker_telegram(token, chat_id):
    try:
        data = baca_data()
        daftar = data.get("stiker") or ambil_stiker_default(token)
        if not daftar:
            return
        file_id = random.choice(daftar)
        telegram_api(
            token,
            "sendSticker",
            {"chat_id": chat_id, "sticker": file_id},
            timeout=15,
        )
    except Exception as e:
        print(f"[Telegram] Gagal kirim stiker: {e}")


def buat_tombol_telegram(belum_tugas):
    baris = []
    # Maksimal 4 tombol cepat untuk menyelesaikan tugas
    tombol_selesai = []
    for i, t in enumerate(belum_tugas[:4]):
        tombol_selesai.append(
            {
                "text": f"✅ Selesai #{i + 1}",
                "callback_data": f"selesai:{t['id']}",
            }
        )
        if len(tombol_selesai) == 2:
            baris.append(tombol_selesai)
            tombol_selesai = []
    if tombol_selesai:
        baris.append(tombol_selesai)

    baris.append(
        [
            {"text": "📊 Cek Saldo & Tugas", "callback_data": "aksi:daftar"},
            {"text": "✨ Ringkasan AI", "callback_data": "aksi:ringkasan"},
        ]
    )
    return {"inline_keyboard": baris}


def tangani_pesan_telegram(token, chat_id, teks, allowed_chat_id):
    if allowed_chat_id and str(chat_id) != str(allowed_chat_id):
        kirim_pesan_telegram(token, chat_id, "Maaf, bot ini bersifat pribadi.")
        return

    teks = teks.strip()
    if not teks:
        return

    if teks.startswith("/start") or teks.startswith("/bantuan"):
        info_lock = (
            ""
            if allowed_chat_id
            else f"\n\nTips keamanan: tambahkan TELEGRAM_CHAT_ID={chat_id} di file .env supaya hanya kamu yang bisa pakai bot ini."
        )
        kirim_stiker_telegram(token, chat_id)
        kirim_pesan_telegram(
            token,
            chat_id,
            f"Halo! Aku {NAMA_ASISTEN}, asisten pribadimu untuk bantu atur tugas & keuangan sehari-hari.\n\n"
            "Kamu bisa langsung:\n"
            "- Kirim transaksi biasa: 'tadi beli kopi 25 ribu' atau 'sisihkan 500 ribu ke dana darurat'\n"
            "- /tugas <nama tugas> — tambah tugas baru\n"
            "- /daftar — lihat saldo kantong & tugas\n"
            "- /selesai <nomor> — tandai tugas selesai\n"
            "- /ringkasan — minta ringkasan dari Nadia\n"
            "- Kirim stiker favoritmu ke sini biar Nadia pakai saat kirim pengingat!" + info_lock,
            reply_markup=buat_tombol_telegram(
                [t for t in baca_data()["tugas"] if not t.get("selesai")]
            ),
        )
        return

    if teks.startswith("/tugas"):
        nama = teks[len("/tugas") :].strip()
        if not nama:
            kirim_pesan_telegram(token, chat_id, "Contoh: /tugas bayar tagihan listrik")
            return
        data = baca_data()
        data["tugas"].append(
            {"id": int(time.time() * 1000), "teks": nama, "selesai": False}
        )
        simpan_data(data)
        kirim_pesan_telegram(token, chat_id, f"Tugas ditambahkan: {nama}")
        return

    if teks.startswith("/daftar"):
        data = baca_data()
        saldo, total_masuk, total_keluar, total_aset = hitung_saldo_kantong(
            data["transaksi"]
        )

        belum = [t for t in data["tugas"] if not t.get("selesai")]
        if belum:
            baris_tugas = "\n".join(
                f"{i + 1}. {t['teks']}" for i, t in enumerate(belum)
            )
        else:
            baris_tugas = "(Semua tugas sudah selesai!)"

        pesan = (
            f"Saldo Kantong:\n"
            f"- Harian: {format_rupiah(saldo['Harian'])}\n"
            f"- Dana Darurat: {format_rupiah(saldo['Dana Darurat'])}\n"
            f"- Investasi: {format_rupiah(saldo['Investasi'])}\n"
            f"Total Aset: {format_rupiah(total_aset)}\n\n"
            f"Arus Kas:\n"
            f"- Pemasukan: {format_rupiah(total_masuk)}\n"
            f"- Pengeluaran: {format_rupiah(total_keluar)}\n\n"
            f"Tugas belum selesai:\n{baris_tugas}"
        )
        kirim_pesan_telegram(
            token,
            chat_id,
            pesan,
            reply_markup=buat_tombol_telegram(belum),
        )
        return

    if teks.startswith("/selesai"):
        arg = teks[len("/selesai") :].strip()
        if not arg.isdigit():
            kirim_pesan_telegram(token, chat_id, "Contoh: /selesai 1 (lihat nomor di /daftar)")
            return
        idx = int(arg) - 1
        data = baca_data()
        belum = [t for t in data["tugas"] if not t.get("selesai")]
        if idx < 0 or idx >= len(belum):
            kirim_pesan_telegram(token, chat_id, "Nomor tugas tidak ditemukan. Cek dulu dengan /daftar.")
            return
        target_id = belum[idx]["id"]
        nama_tugas = belum[idx]["teks"]
        for t in data["tugas"]:
            if t["id"] == target_id:
                t["selesai"] = True
                break
        simpan_data(data)
        kirim_pesan_telegram(token, chat_id, f"Mantap! Tugas selesai: {nama_tugas}")
        return

    if teks.startswith("/ringkasan"):
        data = baca_data()
        try:
            jawaban = proses_tanya_ai(
                "Buat ringkasan singkat kondisi tugas dan keuangan saya saat ini.",
                data["tugas"],
                data["transaksi"],
            )
            kirim_pesan_telegram(token, chat_id, jawaban)
        except Exception as e:
            kirim_pesan_telegram(token, chat_id, f"Error AI: {e}")
        return

    # Pesan biasa: coba catat sebagai transaksi dulu; jika bukan transaksi, jawab lewat AI khusus tracker
    try:
        hasil_catat = proses_catat_ai(teks)
        if hasil_catat.get("valid"):
            data = baca_data()
            if hasil_catat["tipe"] == "transfer":
                item = {
                    "id": int(time.time() * 1000),
                    "tipe": "transfer",
                    "jumlah": hasil_catat["jumlah"],
                    "kategori": "Pindah Kantong",
                    "dari": hasil_catat["dari"],
                    "ke": hasil_catat["ke"],
                    "catatan": hasil_catat["catatan"],
                    "tanggal": datetime.now().strftime("%d/%m/%Y"),
                    "bulan": datetime.now().strftime("%Y-%m"),
                }
                data["transaksi"].append(item)
                simpan_data(data)
                kirim_pesan_telegram(
                    token,
                    chat_id,
                    f"Pindah Kantong: {item['dari']} -> {item['ke']} ({format_rupiah(item['jumlah'])}) - {item['catatan']}",
                )
            else:
                item = {
                    "id": int(time.time() * 1000),
                    "tipe": hasil_catat["tipe"],
                    "jumlah": hasil_catat["jumlah"],
                    "kategori": hasil_catat["kategori"],
                    "kantong": hasil_catat.get("kantong", "Harian"),
                    "catatan": hasil_catat["catatan"],
                    "tanggal": datetime.now().strftime("%d/%m/%Y"),
                    "bulan": datetime.now().strftime("%Y-%m"),
                }
                data["transaksi"].append(item)
                simpan_data(data)
                tanda = "+" if item["tipe"] == "masuk" else "-"
                kirim_pesan_telegram(
                    token,
                    chat_id,
                    f"Tercatat: [{item['kategori']} - {item['kantong']}] {tanda}{format_rupiah(item['jumlah'])} - {item['catatan']}",
                )
            return

        data = baca_data()
        jawaban = proses_tanya_ai(teks, data["tugas"], data["transaksi"])
        kirim_pesan_telegram(token, chat_id, jawaban)
    except Exception as e:
        kirim_pesan_telegram(token, chat_id, f"Error: {e}")


def tangani_callback_telegram(token, callback_id, chat_id, data_cb, allowed_chat_id):
    try:
        telegram_api(token, "answerCallbackQuery", {"callback_query_id": callback_id}, timeout=10)
    except Exception:
        pass

    if allowed_chat_id and str(chat_id) != str(allowed_chat_id):
        return

    if data_cb == "aksi:daftar":
        tangani_pesan_telegram(token, chat_id, "/daftar", allowed_chat_id)
    elif data_cb == "aksi:ringkasan":
        tangani_pesan_telegram(token, chat_id, "/ringkasan", allowed_chat_id)
    elif data_cb.startswith("selesai:"):
        target_id = data_cb.split(":", 1)[1]
        data = baca_data()
        nama_tugas = None
        for t in data["tugas"]:
            if str(t.get("id")) == target_id and not t.get("selesai"):
                t["selesai"] = True
                nama_tugas = t.get("teks")
                break
        if nama_tugas:
            simpan_data(data)
            belum = [t for t in data["tugas"] if not t.get("selesai")]
            tambahan = (
                "\n\nKeren! Semua tugas hari ini sudah beres!"
                if not belum
                else f"\nSisa {len(belum)} tugas lagi."
            )
            kirim_pesan_telegram(
                token,
                chat_id,
                f"Mantap! Tugas selesai: {nama_tugas}{tambahan}",
                reply_markup=buat_tombol_telegram(belum),
            )
        else:
            kirim_pesan_telegram(token, chat_id, "Tugas ini sudah selesai atau dihapus.")


def jalankan_bot_telegram(token, allowed_chat_id):
    print("Telegram Bot aktif! Silakan chat bot kamu di Telegram.")
    offset = 0
    while True:
        try:
            res = telegram_api(
                token,
                "getUpdates",
                {"offset": offset, "timeout": 25},
                timeout=35,
            )
            for update in res.get("result", []):
                offset = update["update_id"] + 1
                cb = update.get("callback_query")
                if cb:
                    cb_msg = cb.get("message") or {}
                    cb_chat = (cb_msg.get("chat") or {}).get("id")
                    if cb_chat is not None:
                        tangani_callback_telegram(
                            token,
                            cb.get("id"),
                            cb_chat,
                            cb.get("data", ""),
                            allowed_chat_id,
                        )
                    continue

                msg = update.get("message") or {}
                teks = msg.get("text")
                stiker = msg.get("sticker")
                chat = msg.get("chat") or {}
                chat_id = chat.get("id")
                if stiker and chat_id is not None:
                    if not allowed_chat_id or str(chat_id) == str(allowed_chat_id):
                        fid = stiker.get("file_id")
                        if fid:
                            data = baca_data()
                            if fid not in data["stiker"]:
                                data["stiker"].append(fid)
                                simpan_data(data)
                            kirim_pesan_telegram(
                                token,
                                chat_id,
                                f"Lucu banget stikernya! Sudah {NAMA_ASISTEN} simpan ya, nanti bakal dipakai buat pengingat kamu.",
                            )
                elif teks and chat_id is not None:
                    tangani_pesan_telegram(token, chat_id, teks, allowed_chat_id)
        except Exception as e:
            print(f"[Telegram] Gangguan koneksi, coba lagi dalam 5 detik: {e}")
            time.sleep(5)


def buat_pesan_pengingat(jam_str):
    data = baca_data()
    belum = [t for t in data["tugas"] if not t.get("selesai")]

    jam_int = int(jam_str.split(":")[0])
    quote = random.choice(QUOTE_PAGI)

    if jam_int < 11:
        sapaan = f"Selamat pagi! {NAMA_ASISTEN} bantu ingetin daftar tugasmu hari ini ya:"
    elif jam_int < 16:
        sapaan = f"Hai, udah jam makan siang nih! Sambil istirahat, {NAMA_ASISTEN} ingetin sisa tugasmu ya:"
    else:
        sapaan = f"Selamat malam! {NAMA_ASISTEN} cek lagi sisa tugasmu hari ini (dan jangan lupa catat pengeluaran hari ini kalau ada ya):"

    if belum:
        daftar = "\n".join(f"{i + 1}. {t['teks']}" for i, t in enumerate(belum))
        pesan = f"{sapaan}\n\n{daftar}\n\nLangsung tap tombol di bawah kalau ada yang sudah beres!"
    elif jam_int >= 16:
        pesan = (
            f"Selamat malam! Keren banget, semua tugasmu hari ini sudah beres.\n"
            f"Kalau ada pengeluaran hari ini yang belum dicatat, langsung chat {NAMA_ASISTEN} di sini ya!"
        )
    else:
        pesan = f"{sapaan}\n\n(Semua tugasmu sudah beres! Kirim /tugas <nama> kalau ada rencana baru.)"

    # Setiap Minggu malam, tambahkan ringkasan mingguan otomatis
    if jam_int >= 16 and datetime.now().weekday() == 6:
        batas_ms = int((time.time() - 7 * 86400) * 1000)
        keluar_minggu = 0
        per_kat = {}
        for t in data["transaksi"]:
            if t.get("tipe") == "keluar" and int(t.get("id", 0)) >= batas_ms:
                jml = int(t.get("jumlah", 0))
                keluar_minggu += jml
                kat = t.get("kategori", "Lainnya")
                per_kat[kat] = per_kat.get(kat, 0) + jml
        saldo, _, _, _ = hitung_saldo_kantong(data["transaksi"])
        kat_terbesar = (
            max(per_kat.items(), key=lambda x: x[1])[0] if per_kat else "-"
        )
        pesan += (
            f"\n\n📊 Ringkasan Minggu Ini:\n"
            f"- Total pengeluaran 7 hari: {format_rupiah(keluar_minggu)}\n"
            f"- Kategori terbesar: {kat_terbesar}\n"
            f"- Saldo Harian saat ini: {format_rupiah(saldo['Harian'])}"
        )

    pesan += f"\n\n💡 {quote}"
    return pesan, belum


def jalankan_pengingat_telegram(token, chat_id, jadwal_list):
    print(f"Pengingat tugas ({NAMA_ASISTEN}) aktif di jam: {', '.join(jadwal_list)}")
    sudah_kirim = set()
    while True:
        sekarang = datetime.now()
        kunci_hari = sekarang.strftime("%Y-%m-%d")
        jam_sekarang = sekarang.strftime("%H:%M")

        if jam_sekarang in jadwal_list:
            kunci = (kunci_hari, jam_sekarang)
            if kunci not in sudah_kirim:
                sudah_kirim.add(kunci)
                pesan, belum = buat_pesan_pengingat(jam_sekarang)
                kirim_stiker_telegram(token, chat_id)
                kirim_pesan_telegram(
                    token,
                    chat_id,
                    pesan,
                    reply_markup=buat_tombol_telegram(belum),
                )
                print(f"[Pengingat] Terkirim ke Telegram ({jam_sekarang})")

        # Bersihkan catatan hari sebelumnya agar memori tetap bersih
        if len(sudah_kirim) > 20:
            sudah_kirim = {k for k in sudah_kirim if k[0] == kunci_hari}

        time.sleep(30)


# --- HTTP Server ---
class TrackerHandler(SimpleHTTPRequestHandler):
    def tambah_cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204)
        self.tambah_cors()
        self.end_headers()

    def kirim_json(self, status_code, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.tambah_cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def baca_json(self):
        panjang = int(self.headers.get("Content-Length", 0))
        if panjang == 0:
            return {}
        raw = self.rfile.read(panjang).decode("utf-8")
        return json.loads(raw)

    def do_GET(self):
        if self.path == "/api/data":
            self.kirim_json(200, baca_data())
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == "/api/data":
            try:
                body = self.baca_json()
                simpan_data(body)
                self.kirim_json(200, {"ok": True})
            except Exception as e:
                self.kirim_json(500, {"error": str(e)})
        elif self.path == "/api/tanya":
            self.handle_tanya()
        elif self.path == "/api/catat":
            self.handle_catat()
        else:
            self.kirim_json(404, {"error": "Endpoint tidak ditemukan"})

    def handle_tanya(self):
        try:
            body = self.baca_json()
            pertanyaan = str(body.get("pertanyaan", "")).strip()
            tugas = body.get("tugas", [])
            transaksi = body.get("transaksi", [])
            gaya = body.get("gaya", "santai")

            if not pertanyaan:
                self.kirim_json(400, {"error": "Pertanyaan tidak boleh kosong."})
                return

            jawaban = proses_tanya_ai(pertanyaan, tugas, transaksi, gaya=gaya)
            self.kirim_json(200, {"jawaban": jawaban})
        except Exception as e:
            self.kirim_json(500, {"error": str(e)})

    def handle_catat(self):
        try:
            body = self.baca_json()
            teks = str(body.get("teks", "")).strip()

            if not teks:
                self.kirim_json(400, {"error": "Teks transaksi tidak boleh kosong."})
                return

            hasil = proses_catat_ai(teks)
            self.kirim_json(200, hasil)
        except Exception as e:
            self.kirim_json(500, {"error": str(e)})


if __name__ == "__main__":
    env = muat_env()
    bot_token = env.get("TELEGRAM_BOT_TOKEN") or os.environ.get("TELEGRAM_BOT_TOKEN", "")
    allowed_chat = env.get("TELEGRAM_CHAT_ID") or os.environ.get("TELEGRAM_CHAT_ID", "")

    if bot_token:
        t = threading.Thread(
            target=jalankan_bot_telegram,
            args=(bot_token, allowed_chat),
            daemon=True,
        )
        t.start()

        if allowed_chat:
            jadwal_raw = env.get("JADWAL_PENGINGAT") or "07:00,12:00,19:00"
            jadwal_list = [j.strip() for j in jadwal_raw.split(",") if ":" in j]
            if jadwal_list:
                t_ingat = threading.Thread(
                    target=jalankan_pengingat_telegram,
                    args=(bot_token, allowed_chat, jadwal_list),
                    daemon=True,
                )
                t_ingat.start()
        else:
            print("Pengingat otomatis menunggu TELEGRAM_CHAT_ID diisi di file .env.")
    else:
        print("Telegram Bot nonaktif (buat file .env dan isi TELEGRAM_BOT_TOKEN untuk mengaktifkan).")

    server = ThreadingHTTPServer(("localhost", PORT), TrackerHandler)
    print(f"Tracker Jossjiss berjalan di http://localhost:{PORT}")
    print(f"Menggunakan Ollama model: {MODEL}")
    server.serve_forever()
