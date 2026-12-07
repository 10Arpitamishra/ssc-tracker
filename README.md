# SSC CGL Tier I Smart Preparation Tracker

A personal preparation management app for SSC CGL Tier I. Open it every morning and it tells you what to study, which topic comes next, how many questions and words are left, which revisions are due, when your job/class blocks are, whether today's mock is done, how many study hours remain, and whether you're on track overall.

Works on phone, tablet and desktop. Data is saved on your device automatically, with optional cloud sync.

---

## Features

**Permanent daily routine (saved as your default schedule)**
- Morning preparation 3:00 AM – 12:00 PM: 7h SSC study + 2h job/class/work
- Rest 12:00 PM – 4:00 PM: no study scheduled
- Evening preparation 4:00 PM – 11:00 PM: 5h SSC study + 2h job/class/work
- Sleep 11:00 PM – 3:00 AM, shown accurately with a short-sleep warning
- The two 2-hour work blocks can be moved anywhere inside their windows (Planner or Settings) without changing the 12-hour study allocation
- Only focused SSC preparation counts toward the 12-hour target; work, rest and paused time never do

**Daily targets (permanent defaults, editable)**

| Subject | Daily target |
|---|---|
| Mathematics | 1 topic + 100 questions |
| Reasoning | 1 topic + 50 questions |
| English | 25 vocabulary + 25 idioms + 25 phrasal verbs + 100 PYQs |
| General Studies | 1 topic + 100 questions |
| Static GK | 1 topic + 50 questions |
| **Practice questions** | **400** (tracked separately from the mock) |
| Full-length mock | **exactly 1 per day** (100 Q · 200 marks · 60 min · 25 per section · −0.50 per wrong answer) |

**Sections (13):** Dashboard · Daily Targets · Study Planner · Complete Syllabus · Question Tracker · Vocabulary · Static GK · Mock Tests · Revision · Notes · Analytics · Calendar · Settings

- **Today's Targets**: one card per subject with target, completed, remaining, %, progress bar, Start (opens the timer), Mark complete (records real progress: complete a topic, log questions or add words) and View details. Opening a topic never counts as completing it.
- **Study Planner**: spreads the day's targets across your study windows in priority order (topic completion → question targets → vocabulary/idioms/phrasal verbs → PYQs → mock → mock analysis → spaced revision). It never schedules study over work or rest. If tasks don't fit, it shows the overload instead of pretending they do. Missed tasks go to a pending list with a suggested new slot, and nothing moves until you approve it. Tomorrow's fixed targets are kept as they are, and missed mocks are acknowledged rather than doubled up.
- **Complete Syllabus**: all four Tier I subjects (Quantitative Aptitude, Reasoning, English, General Awareness): 65 chapters, 296 topics and 787 micro-topics. Official syllabus topics are labelled separately from additional preparation subdivisions. Each topic tracks concept, notes, beginner/intermediate/advanced questions, PYQs, revision and mock mistakes independently. Completion rolls up to chapter, subject and overall percentages.
- **General Awareness** is split into General Studies (History, Polity, Geography, Economics, Physics, Chemistry, Biology, Environment, Art and Culture, Science and Technology, Current Affairs) and a **separate Static GK tracker** (countries and capitals, currencies, national symbols, important days, books and authors, awards, sports and trophies, dances and festivals, musical instruments, organisations and headquarters, UNESCO sites, rivers/dams/lakes, personalities, other static facts).
- **Vocabulary**: four trackers: vocabulary (word, meaning, synonyms, antonyms, example, difficulty, status), idioms, phrasal verbs, and English PYQs (chapter, question, correct answer, your answer, accuracy, time). You can mark each item learned, difficult or needing revision, and add items in bulk by pasting "term - meaning" lines.
- **Question Tracker**: subject, chapter, topic, level, attempted/correct/incorrect, accuracy, time, difficult questions, mistakes and weak question types. Shows today's totals, what's remaining and a subject-wise breakdown. You choose whether mock questions count toward practice targets.
- **Mock Tests**: log section totals or tap through all 100 questions one by one. Scores are calculated automatically (correct × 2 − wrong × 0.5). You can tag each mistake with its topic and type (concept, calculation, silly, time, guess, not studied). The page shows score trend, accuracy trend, subject-wise performance, weak topics, repeated mistakes and the change from your previous mock. A second mock on the same day is blocked by default.
- **Spaced Revision**: every completed topic is scheduled for revision the same day and on days 1, 3, 7, 15 and 30. Outcomes are Revised / Needs more practice / Difficult / Remembered / Not remembered. Weak outcomes add an extra review sooner, so difficult topics come back more often.
- **Study Timer**: Start, Pause, Resume, Stop and Save, with subject, chapter, topic, activity type and difficulty. Paused time isn't counted. The timer keeps running through page refreshes and while the tab is closed. Separate session types for SSC preparation, job/class/work and rest.
- **Analytics**: daily 12-hour completion, weekly and monthly hours, subject-wise time, daily questions, total solved, accuracy, topic and syllabus completion, words/idioms/phrasal verbs learned, PYQs, Static GK, mock scores and accuracy, revision consistency, and your weakest and strongest chapters. Everything is calculated from your real logs; there is no sample data.
- **Calendar**: a monthly grid showing study hours, target completion, questions, mock score, topics, revisions and pending tasks for each day. Tap a date for its full record, including adding a forgotten session. Also has week and month history tables.
- **Lifestyle**: target vs actual wake-up and bedtime, sleep duration, rest, exercise, water and a daily consistency score, with a warning when sleep is very short.
- **History is never rewritten**: each day keeps a snapshot of the targets and schedule it had, so changing Settings only affects today (optional) and future days.

---

## Getting started

Requirements: **Node.js 20+** and npm.

```bash
git clone https://github.com/10Arpitamishra/ssc-tracker.git
cd ssc-tracker
npm install
npm run dev          # http://localhost:5173
```

Other commands:

```bash
npm run build        # production build into dist/
npm run preview      # serve the production build locally
npm test             # unit tests (Vitest): scoring, planner, revision dates, targets, rollover…
npm run test:e2e     # browser acceptance tests (needs a build first and Chrome; set CHROME_PATH if needed)
```

## Environment variables

None are required. The app works fully offline with on-device storage.

To enable **optional cloud sync**, copy `.env.example` to `.env.local` and fill in:

| Variable | What it is |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase project's **anon/public** key |

`.env.local` is git-ignored. Never commit keys, and never put a Supabase *service-role* key in this app: it runs in the browser.

## Data storage and database setup

- **Primary: IndexedDB** (a database inside your browser). Every change is written immediately, so data survives refreshes and restarts, including a running timer.
- **Fallback: localStorage**, used automatically if IndexedDB is unavailable. If neither is available, the app warns you to export a backup.
- **Optional cloud: Supabase (Postgres)**. To set it up:
  1. Create a free project at [supabase.com](https://supabase.com).
  2. In the SQL editor, run [`supabase/schema.sql`](supabase/schema.sql). It creates one `ssc_records` table protected by row-level security, so each user can only read and write their own rows.
  3. Under *Authentication → URL configuration*, add your app's URL (e.g. `http://localhost:5173` and your deployed URL) to the redirect URLs.
  4. Set the two environment variables above and rebuild.
  5. In the app, go to **Settings → Cloud sync**, enter your email and click the sign-in link. Collections are merged both ways (the newer copy wins) and then kept in sync. If the cloud is unreachable, everything keeps saving on the device.

## Deploying

The app is a static site (`dist/`) and can go on any static host.

**GitHub Pages (set up already):** `.github/workflows/ci-deploy.yml` runs the unit and acceptance tests on every push and pull request, and deploys `main` to GitHub Pages.
1. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. (Optional) add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Settings → Secrets and variables → Actions** to enable cloud sync in the deployed app.
3. Push to `main`. The site appears at `https://10arpitamishra.github.io/ssc-tracker/`.

**Netlify / Vercel / Cloudflare Pages:** build command `npm run build`, output directory `dist`, and add the optional env variables in the host's dashboard. Routing uses URL hashes (`/#/planner`), so no rewrite rules are needed.

On a phone, open the site and use **Add to Home Screen** to use it like an app.

## Backing up your data

**Settings → Backup and export**:
- **Download full backup (JSON)**: everything, including settings, history, sessions, questions, vocabulary, mocks, revisions and notes. Do this regularly, especially if you're not using cloud sync. Data on one device or browser is not visible on another without sync or a backup.
- **Restore from backup**: replaces current data with a backup file. You can use it to move to a new device.
- **Sessions (CSV)** and **Questions (CSV)**: for spreadsheets.
- **Erase all data**: asks for confirmation twice.

## Project structure

```
src/
  data/syllabus.ts      Full Tier I syllabus (subjects → chapters → topics → micro-topics, official flags)
  lib/                  Pure logic, unit-tested: targets, planner, mock scoring, revision,
                        timer, missed-task rollover, lifestyle, analytics, dates
  store/                Storage adapters (IndexedDB → localStorage), Supabase sync, app store, actions
  components/           Layout and navigation, timer, target cards, charts, forms, modals
  pages/                The 13 sections
supabase/schema.sql     Optional cloud database schema with row-level security
e2e/acceptance.mjs      Browser acceptance tests for the 20 requirements
```

## Notes

- The mock scheme follows the current SSC CGL Tier I pattern. If SSC changes it, update it under Settings → Mock test scheme. Past mocks keep the scheme they were scored with.
- The default 4-hour sleep window matches the routine as specified, and the app flags it. You can change sleep and block times in Settings at any time.
