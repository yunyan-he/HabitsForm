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
  <a href="https://habits-form.vercel.app/"><strong>在线体验 →</strong></a>
</p>

<p>
  <a href="./README.md"><strong>English</strong></a> · <a href="./README.zh-CN.md"><strong>中文</strong></a>
</p>

</div>

---

## 一、项目背景：从自身痛点出发

这是一个源于**自我观察**的个人实验项目。

我在使用主流习惯类 App（如 Streaks、Habitica）时，发现自己反复陷入同一个循环：**坚持了十几天 → 某天因为突发事情没打卡 → 连击归零 → 产生挫败感 → 直接放弃**。

这不是意志力的问题。问题出在产品设计上——**"连续天数"作为核心指标，对真实生活里的波动零容忍**。现实中，出差、生病、临时加班都会打断节奏，但这不代表你放弃了这个习惯。

此外，我发现自己最容易忘记执行习惯的场景，是**刷手机或打游戏**的时候。这时候大脑处于被动娱乐状态，完全不会主动想起"我还有正事要做"。我需要的不是一个等我打开 App 才看到的提醒，而是一个**能主动打断我、在我沉迷时出现**的通知。

---

## 二、核心设计决策

基于以上观察，我在设计时做了两个关键取舍：

### 决策一：用"最大间隔"替代"连续天数"

> 不再问"你连续坚持了多少天"，而是问"你上次执行距今有多久了"。

- 允许用户为每个习惯设置一个**最大间隔天数**（如：每 3 天至少完成一次）
- 在此范围内偶尔错过，不会重置任何记录
- 但一旦**接近或超过最大间隔**，系统会自动升级提醒强度

这种设计的出发点是：**习惯的本质是频率，而不是连续性**。现实生活不是理想状态，好的产品应该能容纳真实的波动。

### 决策二：主动打断式通知（Bomber 模式）

> 一次有效的提醒，胜过十次被忽略的徽章。

传统 App 的提醒逻辑是被动的——它们在固定时间推一次，如果你忽略了，就没了。但人在沉迷娱乐时，**会本能地忽略单次提醒**。

HabitsForm 的通知分两档：

| 阶段 | 触发条件 | 通知频率 |
|---|---|---|
| **常规提醒** | 距最大间隔仍有余量 | 每天在你设定的时间点推送（如 09:00、21:00） |
| **Bomber 模式** | 已达最大间隔 | **每小时一次**，从早 8 点持续到午夜 |

Bomber 模式的设计逻辑：**只要有一次提醒在你看手机时出现，就足够了**。高频的目的不是骚扰，而是提高在"有效时机"命中你的概率。

---

## 三、主要功能

### 习惯管理
- 自定义习惯名称、目标总天数、最大间隔天数、最多 3 个提醒时间
- 看板按紧急程度自动分类：**今日截止 / 明日预告 / 平稳进行**
- 每个习惯独立的打卡历史页（`/habit/[id]`）

### 打卡记录
- 支持文字反思 + "今日所学"字段
- 支持照片上传（相机/相册）、浏览器内录音
- 同一自然日防重复打卡

### 推送通知
- Web Push（VAPID）协议，支持桌面与移动端浏览器
- Supabase Edge Function（Deno）驱动的 Bomber 无服务器函数
- pg_cron 数据库层定时任务，每小时自动触发
- 失效订阅自动清理（410/404 状态码处理）

### 认证与数据安全
- 用户名/密码登录，Row Level Security（RLS）保障数据隔离
- PWA 可安装至手机主屏幕，iOS/Android 均支持

---

## 四、产品反思

这是一个**验证假设的实验性项目**，规模不大，但核心问题是真实的。

**验证了的假设：**
- "最大间隔"逻辑在心理上确实比"连续天数"宽容，减少了放弃的冲动
- 高频通知在沉迷手机时确实更有效——因为你总会在某次刷新通知栏时看到它

**尚待验证的问题：**
- 长期使用中，Bomber 的高频通知会不会从"有效提醒"变成"习惯性忽略"？需要用户数据观察
- 最大间隔的"合理范围"因人而异，后续可以考虑基于历史记录的智能推荐

---

## 五、技术概览

> 技术选型服务于"快速验证"的目标——用尽量少的成本跑通完整的产品闭环。

| 层级 | 技术 |
|---|---|
| **前端** | Next.js 16 (App Router) + React 19 + TypeScript |
| **样式** | Tailwind CSS 4 + Framer Motion |
| **后端 / 数据库** | Supabase (PostgreSQL + RLS + Storage) |
| **推送通知** | Web Push API + VAPID + Supabase Edge Functions (Deno) |
| **定时任务** | pg_cron + pg_net |
| **PWA** | Serwist (Next.js Service Worker) |
| **部署** | Vercel（前端）+ Supabase Cloud（后端） |

---

## 六、快速开始

### 环境要求
- Node.js 20+
- Supabase 项目（免费额度足够）
- VAPID 密钥对：`npx web-push generate-vapid-keys`

### 安装与运行

```bash
git clone https://github.com/yourname/HabitsForm.git
cd HabitsForm
npm install
```

创建 `.env.local`：

```env
NEXT_PUBLIC_SUPABASE_URL=https://你的项目.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的_anon_key
NEXT_PUBLIC_VAPID_PUBLIC_KEY=你的_vapid_public_key
```

```bash
npm run dev
# 访问 http://localhost:3000
```

### 部署 Bomber 通知函数

```bash
supabase secrets set VAPID_PUBLIC_KEY="你的公钥"
supabase secrets set VAPID_PRIVATE_KEY="你的私钥"
supabase functions deploy bomber --project-ref 你的项目ref
```

详细部署说明见 [`docs/deployment.md`](./docs/deployment.md)。

---

<div align="center">
<sub>一个关于"习惯韧性"的产品实验。</sub>
</div>
