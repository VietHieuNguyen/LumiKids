# AI usage and account UX implementation plan

> **For agentic workers:** Use executing-plans to implement this plan task by task. The user has approved implementation in this session.

**Goal:** Report AI usage and estimated spend by model and day, show a sourced USD/VND reference, separate account security, and provide guardian password recovery.

**Architecture:** Extend the existing NestJS/Prisma report and Next.js components. Snapshot estimated prices and conversion on new usage records; leave unavailable historical costs unknown. Reuse SMTP and password/session infrastructure for one-time, expiring recovery codes stored separately from registration verification.

**Tech Stack:** NestJS 12, Prisma 7/PostgreSQL, Zod 4, Next.js 16, React 19, Vitest and Node test runner.

**Spec:** User approval and QA/PM proposal in this conversation, including model summaries, USD/VND estimates, daily trends and account recovery.

## Global constraints

Design read: operational dashboard and account forms for teachers, school administrators and guardians; existing LumiKids leaf/ink/paper identity, ENERGY 1 / RHYTHM 2 / MOTION 1. The spending chart is the visual focus; accessible forms reuse the existing illustrated authentication frame. No new visual assets.

- Preserve pre-existing uncommitted work; do not commit unrelated changes.
- Use the existing LumiKids typography, leaf/ink/paper tokens and components. No marketing effects in operational screens.
- Aggregates use the complete authorized date/model/account scope, independent of history pagination.
- Unknown usage/prices/conversion remain explicit; estimated costs are never labelled invoices.
- Historical snapshots do not change when current configuration or FX changes.
- Password recovery must not reveal whether an email is registered, allow code reuse, activate disabled accounts, or retain active sessions after reset.

## Review focus

- Missing model, usage or price must not become zero cost.
- Cached and thought tokens must follow provider accounting without double counting.
- Date boundaries, zero-activity days and incomplete usage must be distinguishable.
- Concurrent code consumption must allow only one password update.
- Guardian navigation and recovery must work with keyboard and narrow screens.

## Task 1: Install and apply UI skills

- [x] Install antislop, antislop-ui, antislop-human, antislop-layoutmobile, web-design-guidelines and react-best-practices.
- [x] Apply existing design tokens, readable forms, focus/error/loading states and responsive data presentation.

## Task 2: Account security and guardian recovery

Files: auth recovery schemas/service/repository/controller/mail, Prisma schema/migration, auth-api, login, account/security and shared account navigation.

- [x] Write recovery tests for generic responses, incorrect/expired/reused codes, active guardian restriction and session revocation; observe failure.
- [x] Implement dedicated recovery-code storage and transactional consumption; expose public throttled recovery endpoints.
- [x] Add the forgot-password form and login link, and move change-password to account/security with visible account tabs.
- [x] Verify targeted service tests, route types, and UI output.

## Task 3: Usage analytics and currency

Files: shared token-usage contract, token-usage module/service/controller, pricing/FX helpers, Prisma schema/migration, token-usage page and analytics components.

- [x] Write tests for model/day aggregation, incomplete data, price snapshots, precision, FX parsing and model filters; observe failure.
- [x] Add nullable cost/rate snapshots and validated price configuration; fetch/cache sourced FX with a bounded timeout and honest unavailable state.
- [x] Return model summaries and daily series from the whole filtered scope; retain existing history pagination.
- [x] Build accessible model table, metric/currency controls and daily line chart with a data-table alternative.
- [x] Verify targeted backend/UI tests and unknown-data states.

## Task 4: Verification and review

- [x] Run project tests, type checks, relevant lint/build checks; report environmental or pre-existing failures explicitly.
- [x] Run a fresh independent review of changed code and address important findings.
- [x] Run graphify update . and review final diff.

## Execution ledger

- Preflight: worktree already contains user edits, including token-usage files; implement in place and preserve them.
- Decision: use the approved implementation scope directly; additional plan/mode approval is unnecessary.
- Skills: six requested UI/UX skills installed successfully at user scope; available automatically on the next turn and readable now.
- Review: addressed all seven important findings with regression checks: SMTP-independent acceptance, atomic issuance, recoverable API problem code, live access-session revocation and login race protection, incomplete usage costs, FX failure isolation, and calendar-day consistency.
- User steering: compact two-column costs; explicit manual FX sync only; one shared account header/navigation with stable scrollbar gutter; matching login/forgot-password CSS and fonts; child-login-style OTP; concise copy and validation guidance only after violations; no underlined controls in touched surfaces.
- Ruling: preserve the pre-existing dirty worktree and avoid committing unrelated work — edits overlap user-owned features — risk if wrong: reviewer must distinguish existing edits when staging.
- Ruling: retain unknown legacy costs rather than backfill with today's prices — no reliable historical price snapshot exists — cost: historic usage remains unpriced until a separately approved reconciliation.
- Ruling: use the saved FX reference until explicit sync, per the user's correction — snapshot its timestamp on every new estimate — cost: conversion remains a reference estimate when the saved quote is old.
- Ruling: adult access JWTs without a family ID must refresh or sign in again — this closes reset/logout revocation gaps — cost: existing sessions may need one reauthentication during rollout.
- Ruling: use existing Nest throttler storage for account-scoped private limits — current deployment uses one API process — cost: multiple API instances need a shared throttler store.
- Final verification: fresh production build 4/4 tasks; API 667/667; HTTP auth 21/21; isolated PostgreSQL 6/6; API/web type checks pass; browser evidence and remaining unrelated suite failure are recorded in the QA report.
