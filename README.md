# Nadia — Personal AI Chief of Staff & Life Tracker

**Nadia** is a 24/7 personal AI assistant & Chief of Staff built for Telegram and Web PWA — combining task management, 3-pocket personal finance, RPG gamification, Redmi Watch health sync, proactive check-ins, and a hybrid Google Gemini + Cloudflare Workers AI brain.

## Highlights

- **Hybrid AI Brain (`Gemini 3.5 Flash` + `Cloudflare Workers AI`)**
  - Natural Indonesian Gen Z persona with 2-Step ReAct tool reflection, 20-turn memory, 14-day conversation digest, and automatic fallback to Cloudflare Workers AI.
  - Parallel free web search (`/cari`) synthesizing Bing News RSS, Google News RSS (ID), and Wikipedia (ID/EN).
  - 17 built-in AI tools for tasks, transactions, goals, schedules, decision analysis (`/putuskan`), receipt OCR, voice notes, and RPG quests.
- **Personal Chief of Staff Automation (Cloudflare Cron)**
  - 3x daily dynamic AI check-ins (`07:00`, `12:00`, `19:00` WIB) with Morning Planner to-do proposals and inline Telegram confirmation buttons.
  - 5-minute custom reminder runner (`*/5 * * * *`) with zero AI calls when idle, `+15m` snooze, and midnight rollover handling.
  - Weekly AI-generated fresh motivation quotes (auto-refreshes every ISO week, anti-duplicate, synced to Web & `/quote`).
- **3-Pocket Personal Finance & Smartwatch Telemetry**
  - Tracks **Harian**, **Dana Darurat**, and **Investasi** pockets with monthly history, category donut breakdown, emergency fund simulation, and CSV/JSON export.
  - Syncs steps, sleep duration, heart rate, and active calories from **Redmi Watch 5 Lite** via Health Connect (`Life Dashboard Companion`).
- **Gen Z Playful & RPG Web PWA (`Next.js 15` + `Tailwind CSS`)**
  - Matcha Pop (Light) & Midnight Arcade (Dark) theme switcher.
  - Dynamic Nadia mood avatar, animated XP level bar, confetti + `+XP` celebration bursts, Pomodoro RPG Focus Timer (`25m / 15m / 5m`), circular Watch progress rings, synced Goals & Schedules panel, and `Ctrl+K` Quick Command Palette.
  - Mobile-first native-style bottom dock and same-origin `/api/*` Vercel proxy.

## Project Structure

```text
├── cloud/                  # Cloudflare Workers backend, D1 persistence & Telegram Bot
│   ├── src/
│   │   ├── worker.js       # Main Worker entry (API, Telegram webhook, Cron triggers)
│   │   └── modules/        # ai-brain, memory-goals, reminders, proactive-planner,
│   │                       # decision-helper, health-sync, quotes
│   ├── tests/              # 65 automated unit & integration tests (node --test)
│   └── wrangler.toml
├── web-next/               # Next.js 15 + Tailwind CSS Web Dashboard PWA (Vercel)
│   ├── app/                # App Router pages & RPG theme styles
│   ├── components/         # NadiaChat, FocusTimer, WatchTelemetry, GoalsSchedulePanel,
│   │                       # QuickCommandBar, ConfettiBurst, DonutChart, LockScreen
│   └── tests/              # API proxy regression tests
├── docs/ & spec/ & tasks/  # Architecture notes, specs, and implementation plans
└── server.py / index.html  # Legacy local prototype (Ollama)
```

## Quick Start

### 1. Cloudflare Workers Backend (`cloud/`)
```bash
cd cloud
npm test
npx wrangler secret put ADMIN_PIN
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

### 2. Web Dashboard PWA (`web-next/`)
```bash
cd web-next
npm install
npm test
npm run dev
```

## Security Notes

- All runtime secrets (`ADMIN_PIN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`, `GEMINI_API_KEY`) are stored exclusively as Cloudflare Worker Secrets — never committed to source control.
- `.env`, `.env.*`, `.dev.vars`, and local personal `data.json` are excluded via `.gitignore`.
