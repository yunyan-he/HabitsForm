# MaxInterval

MaxInterval is a WeChat Mini Program for maintaining habits through flexible maximum intervals instead of fragile consecutive-day streaks.

The product asks a more forgiving question: **how long has it been since the habit was last completed?** Each habit has a maximum interval. As its deadline approaches, MaxInterval helps the user act without treating one missed day as total failure.

## Current product

- Native WeChat Mini Program in `miniprogram/`
- WeChat Cloud Functions in `cloudfunctions/`
- Product and interaction prototypes in `design/`
- Detailed product documentation in the separate `docs/` repository

The previous Next.js website and Supabase web implementation were retired on 2026-11-28. Their final state remains recoverable from the Git tag `legacy-web-final`.

## Main capabilities

- Create habits with a configurable maximum interval
- Sort habits by urgency and next deadline
- Record completion and calculate the next due date
- Offer “remind me later” choices without turning a delay into failure
- Request WeChat subscription-message permission at meaningful moments
- Synchronize habits and reminder state through cloud functions

## Development

Open this directory in WeChat DevTools using `project.config.json`. Configure the cloud environment in `miniprogram/config/cloud.js` and deploy the required functions from `cloudfunctions/`.

Run the Mini Program logic tests with:

```bash
npx vitest run miniprogram/tests
```

## Repository history

The repository was originally called HabitsForm and contained a web/PWA experiment. MaxInterval is the canonical successor. The old implementation is intentionally absent from the current working tree but remains in Git history.

