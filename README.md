<div align="center">

<h1>
  HABITS<span style="background:#10b981;color:#0f172a;padding:2px 12px;border-radius:12px;margin-left:6px;">FORM</span>
</h1>

<p>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=nextdotjs"/>
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-BaaS-3ECF8E?style=flat-square&logo=supabase&logoColor=white"/>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white"/>
  <img alt="PWA" src="https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa"/>
</p>

<p>
  <a href="https://habits-form.vercel.app/"><strong>Live Demo →</strong></a>
</p>

<p>
  <a href="./README.md"><strong>English</strong></a> · <a href="./README.zh-CN.md"><strong>中文</strong></a>
</p>

</div>

---

## I. Background: A Problem I Kept Running Into

This is a personal experiment born from **self-observation**.

Using mainstream habit apps like Streaks or Habitica, I kept falling into the same loop: *build a streak for two weeks → miss one day because something came up → streak resets → guilt → quit entirely.*

This isn't a willpower problem. It's a design problem. **"Consecutive days" as the core metric has zero tolerance for real-life disruption.** A work trip, getting sick, a sudden deadline — none of these mean you've given up on the habit. But the app treats them all as failure.

There's a second problem I noticed: the moments I'm most likely to skip a habit are when I'm **scrolling social media or playing games**. My brain is in passive entertainment mode — it won't spontaneously think "wait, I have something important to do." I don't need a reminder that waits for me to open an app. I need something that **actively interrupts me while I'm distracted**.

---

## II. Core Design Decisions

These two observations led to two deliberate design choices:

### Decision 1: Maximum Interval Instead of Consecutive Streaks

> Don't ask "how many days in a row?" — ask "how long since you last did it?"

- Each habit has a configurable **maximum interval** (e.g., complete at least once every 3 days)
- Missing once within that window doesn't reset anything
- As you **approach or exceed the interval**, the system escalates its response

The underlying belief: **habits are fundamentally about frequency, not continuity**. A good product should accommodate the messiness of real life.

### Decision 2: Proactive Interruption (Bomber Mode)

> One notification that actually lands beats ten that get swiped away.

Most habit apps send a single push at a fixed time. If you ignore it — it's gone. But when people are deep in entertainment mode, **they instinctively dismiss isolated reminders**.

HabitsForm uses a two-tier notification system:

| Phase | Trigger | Frequency |
|---|---|---|
| **Standard Reminder** | Within max interval | Pushes at your chosen time(s) (e.g., 09:00, 21:00) |
| **Bomber Mode** | At or past max interval | **Once per hour**, 08:00 through midnight |

The reasoning: **You just need one notification to hit while you're already on your phone.** High frequency isn't about harassment — it's about maximizing the chance of landing at the right moment.

---

## III. Features

### Habit Management
- Custom name, total goal duration, max interval, and up to 3 reminder times per habit
- Dashboard auto-sorted by urgency: **Due Today / Due Tomorrow / On Track**
- Per-habit history page at `/habit/[id]`

### Check-In & Logging
- Text reflection + "what I learned" field
- Photo upload (camera or gallery) and in-browser voice memos
- Same-day duplicate prevention

### Push Notifications
- Web Push via VAPID — works on desktop and mobile browsers
- Bomber logic runs in a Supabase Edge Function (Deno serverless)
- pg_cron triggers the Bomber every hour at the database level
- Dead subscriptions auto-purged (410/404 handling)

### Auth & Security
- Username/password login; Row Level Security (RLS) enforces per-user data isolation
- Installable PWA — add to home screen on iOS and Android

---

## IV. Reflections

This is a small **experimental project** built to test a specific hypothesis. The scope is limited, but the underlying problem is real.

**What the experiment confirmed:**
- The "maximum interval" framing is psychologically more forgiving than streak counters — it reduced my personal tendency to quit after missing a day
- High-frequency notifications do outperform single daily reminders when the goal is to interrupt passive phone use — because *at some point, you will check*

**Open questions worth investigating:**
- Over time, could the Bomber's high frequency train users to ignore it, the same way people tune out email newsletters? Would need retention data to know
- The "right" max interval varies significantly by person and habit type — a future direction could be ML-based recommendations from past log patterns

---

## V. Tech Overview

> Stack chosen to minimize cost while validating the full product loop end-to-end.

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 (App Router) + React 19 + TypeScript |
| **Styling** | Tailwind CSS 4 + Framer Motion |
| **Backend / DB** | Supabase (PostgreSQL + RLS + Storage) |
| **Push Notifications** | Web Push API + VAPID + Supabase Edge Functions (Deno) |
| **Cron** | pg_cron + pg_net |
| **PWA** | Serwist (Next.js Service Worker) |
| **Deployment** | Vercel (frontend) + Supabase Cloud (backend) |

---

## VI. Getting Started

### Prerequisites
- Node.js 20+
- A Supabase project (free tier is sufficient)
- VAPID keys: `npx web-push generate-vapid-keys`

### Install & Run

```bash
git clone https://github.com/yourname/HabitsForm.git
cd HabitsForm
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_VAPID_PUBLIC_KEY=your_vapid_public_key
```

```bash
npm run dev
# Open http://localhost:3000
```

### Deploy the Bomber Function

```bash
supabase secrets set VAPID_PUBLIC_KEY="your_public_key"
supabase secrets set VAPID_PRIVATE_KEY="your_private_key"
supabase functions deploy bomber --project-ref your-project-ref
```

See [`docs/deployment.md`](./docs/deployment.md) for the full deployment guide.

---

<div align="center">
<sub>A product experiment about habit resilience.</sub>
</div>
