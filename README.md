# Stage Connect

Join a live interactive stage for polls, Q&A, quizzes, and more.

- **Main app (presenter):** `stage.uwuapps.org` → `main/`
- **Live view (audience):** `live.stage.uwuapps.org/:slug` → `live/`

---

## Repo Structure

```bash
stage-connect/
├── main/              → Vercel project 1: stage.uwuapps.org
│   ├── public/        → Static frontend (HTML, CSS, JS, PWA)
│   ├── api/           → Serverless functions
│   │   ├── auth/      → register, login, logout, me
│   │   ├── stages/    → create, list, publish, unpublish, delete, settings
│   │   └── interactions/ → poll, qa, quiz, survey, wordcloud, reaction, chat, comment
│   ├── lib/           → Shared helpers (supabase.js, auth.js, reactions.js)
│   ├── package.json
│   └── vercel.json
│
├── live/              → Vercel project 2: live.stage.uwuapps.org
│   ├── public/        → Audience-facing HTML/CSS/JS
│   ├── api/stage/     → Edge function: [slug].js
│   └── vercel.json
│
├── shared/
│   └── db-schema.sql  → All Supabase table definitions
│
├── tools/
│   ├── sync-shared.mjs     → Copies shared files main → live, writes lib/icon-names.js and the service workers' icon lists (--check to verify)
│   └── make-slug-words.mjs → Builds main/assets/slug-words.json from docs/wordlist.json
│
└── README.md
```

---

## Deployment

### 1. Supabase Setup

1. Create a Supabase project.
2. Run `shared/db-schema.sql` in the SQL editor.
3. Ensure you have existing `uwu_users` and `uwu_sessions` tables (shared with other uwuapps).
4. Copy your **Project URL** and **Service Role Key** (not the anon key).
5. Optionally enable Realtime for the tables listed at the bottom of the SQL file.

### 2. GitHub

Push this entire folder as a single public GitHub repo.

### 3. Vercel — Two Projects

**Project 1 (main presenter app):**

- Import the repo in Vercel
- Set Root Directory: `main`
- Add env vars:
  - `SUPABASE_URL` = your Supabase project URL
  - `SUPABASE_SERVICE_KEY` = your service role key
- Assign custom domain: `stage.uwuapps.org`

**Project 2 (live audience view):**

- Import the same repo in Vercel again
- Set Root Directory: `live`
- Add env vars:
  - `SUPABASE_URL` = same
  - `SUPABASE_SERVICE_KEY` = same
  - `MAIN_API_URL` = `https://stage.uwuapps.org`
- Assign custom domain: `live.stage.uwuapps.org`

### 4. Icons

Place your own `icon-192.png` and `icon-512.png` in:

- `main/public/icons/`
- `live/public/icons/` (or symlink — Vercel doesn't support symlinks; copy them)

---

## VPS

**Not required.** Everything runs on Vercel + Supabase. Your Debian VPS is not needed for this project.

---

## Features

| Feature | Presenter controls | Audience action |
| --- | --- | --- |
| Polls | Create, toggle active, view live bars | Vote once |
| Word Cloud | View, clear | Submit a word |
| Q&A | Pin, mark answered, hide | Submit question, vote |
| Quiz | Create questions, activate, view answers | Answer with countdown |
| Surveys | Create multi-question surveys | Submit once |
| Reactions | Pick the stage's set from thousands of icons, reorder, let the audience add their own | Tap or hold, add their own if allowed |
| Chat | View, clear all | Send message |
| Comments | View, hide, vote counts | Post, upvote/downvote |

Around them:

- **Languages:** English, 中文（新加坡）, Bahasa Melayu and தமிழ். Strings live in `main/assets/i18n/*.json`; check them with `node main/assets/i18n/check-keys.mjs --usage`.
- **Reaction icons:** the same libraries as the GFTV link tree (IconOven, Lucide, Tabler, Animals, Lucide Lab) in `js/icon-sets/`. The five originals map to IconOven's heart, fire, clap, shocked and laugh. The service workers keep the libraries in their own cache, so the picker works offline. Credits are at `/credits`.
- **Homepage:** a 3D stage drawn with three.js (`js/vendor/`, MIT) and live mock demos in `js/landing/`. three.js loads only on the homepage, only where WebGL works and motion is allowed; everyone else gets the animated DOM demo instead.
- **Phone remote:** the editor's **Phone remote** pairs a phone at `/remote` over WebRTC with STUN only (PeerJS); nothing passes through our servers. Both devices need to be on the same network.
- **Slug suggestions:** **Suggest a slug** in the Go Live dialog offers three friendly slugs (`sunny-otter-meadow`).
- **Page tours** on first visit to each page except the homepage, replayable from the compass button.
- **Edge tray** on the live page for switching features, language and theme.

A stage's reaction set and audience switch are stored in `uwustage_stages.settings` (`reactions`, `allowAudienceReactions`), so no migration is needed.

---

## How Slug/Go Live Works

1. Presenter clicks **Go Live**, enters a slug (e.g. `my-event`)
2. App calls `POST /api/stages/publish` → sets `is_live=true`, `slug=my-event`
3. Audience visits `live.stage.uwuapps.org/my-event`
4. Edge function `live/api/stage/[slug].js` fetches stage data from Supabase
5. `live.html` loads and calls the main API on `stage.uwuapps.org` for all interactions
6. When presenter clicks **End Session**, `POST /api/stages/unpublish` → sets `is_live=false`, `slug=null` (slug is released for anyone else to use)

## Liquid glass

The top bar, editor sidebar, remote bar, windows, edge tray and toasts are liquid glass on both sites; cards are plain. `js/glass.js` lists what is glass, and the full method is in `docs/liquid-glass-spec.md`. The Theme window has a Graphics setting: High is liquid glass, Low is frosted glass.

## Editing shared files

`css/theme.css`, `css/components.css`, most of `js/` and `assets/i18n/` are used by both sites. Edit them in `main/`, then run:

```bash
node tools/sync-shared.mjs
```

Bump `CACHE` in `main/sw.js` and `live/sw.js` on every deploy that changes what they serve, and `ICON_CACHE` only when the icon libraries change.
