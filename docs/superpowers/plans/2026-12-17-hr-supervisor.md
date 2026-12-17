# HR Supervisor Modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox tracking.

**Goal:** Give the HR supervisor (lجنة HR, both branches) their own management area: KPIs, members management with an activity sheet, project management at Super-Admin level, courses, an HR file repository, all-branch feedback, committee invite codes, and shortcuts.

**Architecture:** New `hr.html` shell (same design system/sidebar as `admin.html`), shared modules where HR and Super Admin overlap. All rules in Postgres RLS + the profile guard trigger; the invite codes are validated inside `handle_new_user` (atomic row lock), never in the browser.

**Tech Stack:** existing stack only (HTML/CSS/ES modules, Supabase Postgres/Auth/Storage, Node 24 `node:test` + PGlite). No new dependencies (checked 2026-12: supabase-js 2.120.1 via CDN, pglite 0.6.3).

**Spec:** approved in conversation 2026-12-17 (HR scope, both branches, all committees for codes, global courses, HR-only uploads, both archive and hard delete).

## Global Constraints

- Arabic RTL, existing design system. Server-side permissions only.
- HR is branch-scoped for member management/files/sheets; feedback and projects are cross-branch like Super Admin.
- Invite codes: HR creates them for any committee (both branches), target role supervisor or member. Valid code -> account active immediately, assigned to the code's committee; usage incremented atomically. Invalid/expired/exhausted -> registration rejected with an Arabic message.
- Courses: readable by every authenticated user, writable only by HR supervisors.
- HR files: uploaded by HR members only; readable by HR supervisors (own branch) and Super Admin.
- No invented committee-internal permissions beyond this spec.

## Tasks

- [ ] T1 DB: migration `202612170012_hr_supervisor.sql` - `account_status 'suspended'`, helper `is_hr_supervisor()` (any branch) and `is_hr_member()`, tables `invite_codes`, `courses`, `hr_files`, `member_activity_sheet`; policy changes (feedback all branches for HR, projects for HR, profiles delete/update for HR, storage hr-files upload); `handle_new_user` code validation.
- [ ] T2 DB tests: `tests/db/hr.test.mjs` (code validation/expiry/uses/auto-assign/activation, feedback, projects, member freeze/delete scoping, courses, hr_files, sheet).
- [ ] T3 Data adapters + pure helpers (`data/codes.js`, `data/courses.js`, `data/hr-files.js`, `data/activity-sheet.js`, `lib/logger.js`) with unit tests for pure parts.
- [ ] T4 `hr.html` shell + sidebar + KPIs + shortcuts (بوابة أعضاء HR / المنصة الرئيسية).
- [ ] T5 Members management + activity sheet UI.
- [ ] T6 Projects for HR (mount the existing projects module).
- [ ] T7 Courses UI (HR manage + read-only view for all committees).
- [ ] T8 HR file repository UI + member upload form + filters.
- [ ] T9 Invite codes UI + supervisor registration form with code.
- [ ] T10 Responsive, browser checks, final review.
