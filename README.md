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

</div>

---

<details open>
<summary><b>🇨🇳 中文</b>（点击展开 / 折叠）</summary>

## 解决的核心问题

传统的习惯打卡应用，只要你有一天没打卡，连击数就归零——这种心理惩罚机制往往让人一旦错过就彻底放弃。**HabitsForm** 基于行为心理学，采用了一种全然不同的设计哲学：

> 我们不追踪连续天数，而是设置一个**最大间隔时间**——两次打卡之间允许的最长天数。偶尔错过一次，你的"连击"不会中断。但一旦接近截止线，系统会逐步升级提醒力度。

这种机制让习惯养成变得更加**韧性十足、持续可行**，尤其适合生活节奏忙碌、不确定性高的人。

---

## 核心机制：双层通知系统

整个产品围绕一套**两级提醒策略**构建：

| 级别 | 名称 | 触发条件 | 行为 |
|---|---|---|---|
| 🔔 **第一级** | 常规提醒 | 距最大间隔仍有余量 | 在你预设的时间点轻推（如 09:00、21:00） |
| 🚨 **第二级** | 高频提醒 | 已到达或超过最大间隔 | **每小时**推送一次，08:00 至午夜不间断，提醒用户及时打卡 |

"Bomber 模式"是本项目的核心特性。当习惯接近设定的最大间隔时，系统会从温和提醒升级为高频通知推送，利用行为反馈机制帮助用户克服拖延。

---

## 功能特性

### 习惯管理
- **创建与编辑习惯** — 设置名称、目标天数、最大间隔天数，以及最多 3 个自定义提醒时间
- **习惯历史记录页** — 每个习惯拥有独立的记录历史页（`/habit/[id]`）
- **智能 Tab 看板** — 习惯按优先级自动分类展示：
  - 🔴 **今日截止** — 已达最大间隔，轰炸模式激活
  - 🟡 **明日预告** — 仅剩一天，建议提前行动
  - 🟢 **平稳进行** — 在间隔范围内，一切正常

### 打卡与记录
- **丰富的打卡内容** — 文字反思 + "今日所学"字段
- **照片上传** — 直接从设备相机或相册上传图片，存储于 Supabase Storage
- **语音备忘录** — 浏览器内录音（MediaRecorder API），自动上传至 Supabase Storage
- **防重复机制** — 同一自然日内不可重复打卡

### 推送通知（PWA）
- **Web Push + VAPID** — 支持桌面和移动端浏览器
- **Supabase Edge Function（Bomber）** — 基于 Deno 运行时的无服务器函数，负责通知推送逻辑
- **pg_cron 定时触发** — 数据库层面的定时任务，每小时自动触发 Bomber
- **自动清理无效订阅** — 遇到 410/404 状态码时自动删除失效推送订阅
- **强制测试模式** — 通过 `?force=true` 参数随时手动触发，不受时间限制

### 认证与安全
- **Supabase Auth** — 用户名/密码认证，虚拟邮箱映射绕过邮件配额限制
- **行级安全（RLS）** — 每张数据表在数据库层面强制实施用户数据隔离
- **可安装 PWA** — 通过 Serwist Service Worker 支持 iOS/Android 添加到主屏幕

---

## 技术栈

| 层级 | 技术 |
|---|---|
| **前端框架** | Next.js 16（App Router）+ React 19 |
| **开发语言** | TypeScript 5 |
| **样式方案** | Tailwind CSS 4 |
| **动画库** | Framer Motion 12 |
| **图标库** | Lucide React |
| **后端 / 数据库** | Supabase（PostgreSQL + RLS） |
| **用户认证** | Supabase Auth |
| **文件存储** | Supabase Storage（图片 + 音频） |
| **推送通知** | Web Push API + VAPID |
| **边缘函数** | Supabase Edge Functions（Deno 运行时） |
| **定时任务** | pg_cron + pg_net |
| **PWA 支持** | Serwist（Next.js Service Worker） |
| **日期处理** | date-fns 4 |
| **单元测试** | Vitest + React Testing Library |

---

## 系统架构

```
┌─────────────────────────────────────────┐
│           Next.js PWA（前端）            │
│  ┌──────────┐  ┌────────┐  ┌─────────┐  │
│  │ 习惯卡片 │  │ 打卡表单│  │ 认证弹窗 │  │
│  └──────────┘  └────────┘  └─────────┘  │
│         useHabits() 自定义 Hook          │
└─────────────┬───────────────────────────┘
              │ Supabase JS SDK
┌─────────────▼───────────────────────────┐
│             Supabase 云服务              │
│  ┌────────────┐   ┌───────────────────┐  │
│  │ PostgreSQL │   │    Edge Function  │  │
│  │  + RLS     │   │    "bomber"       │  │
│  │            │   │   (Deno 运行时)   │  │
│  │  habits    │   └────────┬──────────┘  │
│  │  logs      │            │ web-push    │
│  │  subscript.│   ┌────────▼──────────┐  │
│  └────────────┘   │  浏览器推送 API    │  │
│                   └───────────────────┘  │
│  ┌────────────┐                          │
│  │  pg_cron   │──── 每小时触发 ─────────▶│
│  └────────────┘                          │
└──────────────────────────────────────────┘
```

---

## 数据库结构

```sql
-- 用户习惯表（含间隔设置）
CREATE TABLE habits (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  goal_days      INTEGER NOT NULL DEFAULT 21,       -- 目标总天数
  max_interval   INTEGER NOT NULL DEFAULT 3,        -- 核心字段：两次打卡最大间隔天数
  reminder_times JSONB NOT NULL DEFAULT '["09:00", "21:00"]',
  last_log_at    TIMESTAMPTZ DEFAULT now(),
  created_at     TIMESTAMPTZ DEFAULT now()
);

-- 丰富的打卡记录表
CREATE TABLE logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id    UUID REFERENCES habits(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  content     TEXT,                              -- 文字反思
  learnings   TEXT,                              -- 今日所学
  media_urls  JSONB DEFAULT '[]',               -- Supabase Storage 中的图片/音频路径
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- Web Push 订阅表（按设备区分）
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

## 快速开始

### 环境要求

- Node.js 20+
- 一个 [Supabase](https://supabase.com) 项目
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- VAPID 密钥对（使用 `npx web-push generate-vapid-keys` 生成）

### 1. 克隆并安装依赖

```bash
git clone https://github.com/yourname/HabitsForm.git
cd HabitsForm
npm install
```

### 2. 配置环境变量

创建 `.env.local`：

```env
NEXT_PUBLIC_SUPABASE_URL=https://你的项目.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的_anon_key
NEXT_PUBLIC_VAPID_PUBLIC_KEY=你的_vapid_public_key
```

### 3. 初始化数据库

将 `supabase/schema.sql` 的内容复制粘贴到 Supabase SQL 编辑器中执行。

### 4. 部署 Bomber 边缘函数

```bash
# 在 Supabase 中设置 VAPID 密钥
supabase secrets set VAPID_PUBLIC_KEY="你的公钥"
supabase secrets set VAPID_PRIVATE_KEY="你的私钥"

# 部署函数
supabase functions deploy bomber --project-ref 你的项目ref
```

### 5. 设置每小时定时任务

在 Supabase SQL 编辑器中执行：

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'habit-bomber-hourly',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://你的项目.supabase.co/functions/v1/bomber',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer 你的_SERVICE_ROLE_JWT"}'::jsonb
  )
  $$
);
```

### 6. 本地启动

```bash
npm run dev
# 访问 http://localhost:3000
```

---

## 项目结构

```
HabitsForm/
├── src/
│   ├── app/
│   │   ├── page.tsx              # 主看板页面（习惯列表 + Tab 分类）
│   │   ├── habit/[id]/page.tsx   # 单个习惯历史页
│   │   ├── layout.tsx            # 全局布局 + PWA metadata
│   │   └── sw.ts                 # Service Worker 入口（Serwist）
│   ├── components/
│   │   ├── HabitCard.tsx         # 习惯卡片（紧急/明日/正常 三态）
│   │   ├── CreateHabitModal.tsx  # 创建/编辑习惯弹窗
│   │   ├── LogForm.tsx           # 打卡记录表单（含图片/录音）
│   │   ├── NotificationBell.tsx  # Web Push 订阅管理组件
│   │   ├── AuthModal.tsx         # 登录/注册弹窗
│   │   └── LogoutConfirmModal.tsx
│   ├── hooks/
│   │   └── useHabits.ts          # 习惯数据 CRUD Hook
│   ├── lib/
│   │   ├── supabase.ts           # Supabase 客户端初始化
│   │   ├── push.ts               # Web Push 订阅/取消订阅逻辑
│   │   └── utils.ts              # 工具函数（cn）
│   └── types/
│       └── index.ts              # TypeScript 类型定义
├── supabase/
│   ├── functions/bomber/         # 轰炸通知边缘函数（Deno）
│   └── schema.sql                # 完整数据库结构
└── docs/
    └── deployment.md             # Bomber 部署详细指南
```

</details>

---

<details>
<summary><b>🇬🇧 English</b>（Click to expand / collapse）</summary>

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

</details>

---

<div align="center">
<sub>A full-stack project focused on behavioral consistency.</sub>
</div>
