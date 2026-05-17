<div align="center">

<h1>
  HABITS<span style="background:#10b981;color:#0f172a;padding:2px 12px;border-radius:12px;margin-left:6px;">FORM</span>
</h1>



<p>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=nextdotjs"/>
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black"/>
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-BaaS-3ECF8E?style=flat-square&logo=supabase&logoColor=white"/>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white"/>
  <img alt="PWA" src="https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa"/>
  <img alt="TailwindCSS" src="https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white"/>
</p>

<p>
  <a href="https://habits-form.vercel.app/"><strong>Live Demo →</strong></a>
</p>

<p>
  <a href="./README.md"><strong>English</strong></a> · <a href="./README.zh-CN.md"><strong>中文</strong></a>
</p>

</div>

---

## The Problem It Solves

Traditional habit trackers punish you for missing a single day — breaking your "streak" triggers guilt, and guilt triggers abandonment. **HabitsForm** takes a different philosophy rooted in behavioral psychology:

> Instead of tracking consecutive days, you set a **maximum interval** — the longest acceptable gap between completions. Miss once, the streak doesn't break. But if you approach the deadline, the system escalates.

This makes habit-building dramatically more **resilient and sustainable**, especially for busy people.

---

## Core Concept: The Two-Tier Notification System

The entire product is built around a **dual-layer notification strategy**:

| Tier | Name | Trigger | Behavior |
|---|---|---|---|
| 🔔 **Tier 1** | Scheduled Reminder | Within max interval | Gentle push at your pre-set time(s) (e.g., 09:00, 21:00) |
| 🚨 **Tier 2** | High-Frequency Reminder | At or past max interval | **Hourly** push notifications, every hour, 08:00–midnight — to help you stay on track |

The "Bomber Mode" is the core feature of this project. When a habit approaches its maximum interval, the system escalates from gentle reminders to high-frequency notifications, using behavioral feedback to help users overcome procrastination.

---

## Features

### Habit Management
- **Create & Edit Habits** — Name, goal duration (days), max interval (days), and up to 3 custom reminder times
- **Habit History Page** — Per-habit log history at `/habit/[id]`
- **Smart Tab Dashboard** — Habits auto-sorted into three priority lanes:
  - 🔴 **Due Today** — Max interval reached; Bomber active
  - 🟡 **Due Tomorrow** — One day left; early action encouraged
  - 🟢 **On Track** — Safely within interval

### Check-In & Logging
- **Rich Log Entries** — Text reflection + "what I learned today" field
- **Photo Attachments** — Upload images directly from device camera or gallery, stored in Supabase Storage
- **Voice Memos** — In-browser audio recording (MediaRecorder API), uploaded to Supabase Storage
- **Same-Day Guard** — Can't double-log on the same calendar day

### Push Notifications (PWA)
- **Web Push via VAPID** — Works on desktop and mobile browsers
- **Supabase Edge Function ("Bomber")** — Serverless Deno function running the notification logic
- **Hourly pg_cron Trigger** — Database-level cron job fires the Bomber every hour
- **Auto-Cleanup** — Dead subscriptions (410/404) are automatically purged
- **Force Mode** — `?force=true` flag for manual testing at any time

### Auth & Security
- **Supabase Auth** — Username/password flow with dummy-email mapping (bypasses email quota)
- **Row Level Security (RLS)** — Every table enforces per-user data isolation at the database level
- **PWA Installable** — Add to home screen on iOS/Android via Serwist service worker

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend Framework** | Next.js 16 (App Router) + React 19 |
| **Language** | TypeScript 5 |
| **Styling** | Tailwind CSS 4 |
| **Animation** | Framer Motion 12 |
| **Icons** | Lucide React |
| **Backend / DB** | Supabase (PostgreSQL + RLS) |
| **Auth** | Supabase Auth |
| **Storage** | Supabase Storage (images + audio) |
| **Push Notifications** | Web Push API + VAPID |
| **Edge Function** | Supabase Edge Functions (Deno) |
| **Cron** | pg_cron + pg_net |
| **PWA** | Serwist (Next.js Service Worker) |
| **Date Handling** | date-fns 4 |
| **Testing** | Vitest + React Testing Library |

---

## Architecture Overview

```
┌─────────────────────────────────────────┐
│               Next.js PWA               │
│  ┌──────────┐  ┌────────┐  ┌─────────┐  │
│  │HabitCard │  │LogForm │  │AuthModal│  │
│  └──────────┘  └────────┘  └─────────┘  │
│         useHabits() Hook                │
└─────────────┬───────────────────────────┘
              │ Supabase JS SDK
┌─────────────▼───────────────────────────┐
│             Supabase Cloud              │
│  ┌────────────┐   ┌───────────────────┐  │
│  │ PostgreSQL │   │   Edge Function   │  │
│  │  + RLS     │   │   "bomber"        │  │
│  │            │   │   (Deno runtime)  │  │
│  │  habits    │   └────────┬──────────┘  │
│  │  logs      │            │ web-push    │
│  │  subscript.│   ┌────────▼──────────┐  │
│  └────────────┘   │  Browser Push API │  │
│                   └───────────────────┘  │
│  ┌────────────┐                          │
│  │  pg_cron   │──── fires every hour ───▶│
│  └────────────┘                          │
└──────────────────────────────────────────┘
```

---

## Database Schema

```sql
-- User's habits with interval settings
CREATE TABLE habits (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  goal_days      INTEGER NOT NULL DEFAULT 21,
  max_interval   INTEGER NOT NULL DEFAULT 3,   -- key field: max days between logs
  reminder_times JSONB NOT NULL DEFAULT '["09:00", "21:00"]',
  last_log_at    TIMESTAMPTZ DEFAULT now(),
  created_at     TIMESTAMPTZ DEFAULT now()
);

-- Rich check-in records
CREATE TABLE logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id    UUID REFERENCES habits(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  content     TEXT,
  learnings   TEXT,
  media_urls  JSONB DEFAULT '[]',  -- image + audio paths in Supabase Storage
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- Web Push subscriptions (per device)
CREATE TABLE subscriptions (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint  TEXT NOT NULL,
  p256dh    TEXT NOT NULL,
  auth      TEXT NOT NULL,
  UNIQUE(user_id, endpoint)
);
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com) project
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- VAPID keys (generate with `npx web-push generate-vapid-keys`)

### 1. Clone & Install

```bash
git clone https://github.com/yourname/HabitsForm.git
cd HabitsForm
npm install
```

### 2. Configure Environment

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_VAPID_PUBLIC_KEY=your_vapid_public_key
```

### 3. Initialize Database

Run the schema SQL in your Supabase SQL Editor:

```bash
# Copy and paste supabase/schema.sql into Supabase SQL Editor
```

### 4. Deploy the Bomber Edge Function

```bash
# Set VAPID secrets in Supabase
supabase secrets set VAPID_PUBLIC_KEY="your_public_key"
supabase secrets set VAPID_PRIVATE_KEY="your_private_key"

# Deploy
supabase functions deploy bomber --project-ref your-project-ref
```

### 5. Set Up Hourly Cron

In Supabase SQL Editor:

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'habit-bomber-hourly',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://your-project.supabase.co/functions/v1/bomber',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer YOUR_SERVICE_ROLE_JWT"}'::jsonb
  )
  $$
);
```

### 6. Run Locally

```bash
npm run dev
# Open http://localhost:3000
```

---

## Testing

```bash
# Run unit tests
npx vitest run

# Manual Bomber test (fires regardless of time)
curl -X POST https://your-project.supabase.co/functions/v1/bomber?force=true \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

---

## Project Structure

```
HabitsForm/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Main dashboard (habit list + tab sorting)
│   │   ├── habit/[id]/page.tsx   # Individual habit history page
│   │   ├── layout.tsx            # Global layout + PWA metadata
│   │   └── sw.ts                 # Service Worker entry (Serwist)
│   ├── components/
│   │   ├── HabitCard.tsx         # Habit card (urgent / tomorrow / on-track states)
│   │   ├── CreateHabitModal.tsx  # Create / edit habit modal
│   │   ├── LogForm.tsx           # Check-in form (with photo + audio)
│   │   ├── NotificationBell.tsx  # Web Push subscription manager
│   │   ├── AuthModal.tsx         # Login / register modal
│   │   └── LogoutConfirmModal.tsx
│   ├── hooks/
│   │   └── useHabits.ts          # Habit data CRUD hook
│   ├── lib/
│   │   ├── supabase.ts           # Supabase client initialization
│   │   ├── push.ts               # Web Push subscribe / unsubscribe logic
│   │   └── utils.ts              # Utility functions (cn)
│   └── types/
│       └── index.ts              # TypeScript type definitions
├── supabase/
│   ├── functions/bomber/         # Bomber notification Edge Function (Deno)
│   └── schema.sql                # Full database schema
└── docs/
    └── deployment.md             # Bomber deployment guide
```

---

<div align="center">
<sub>A full-stack project focused on behavioral consistency.</sub>
</div>
