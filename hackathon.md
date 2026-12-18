# Hackathon log

- **Project:** WarRoom Voice
- **Event:** Build Break
- **What it does:** Realtime incident voice war-room that ingests Sentry alerts, transcribes responder voice updates via AssemblyAI, extracts action items, and links culprit files to Entire AI checkpoints on Convex.
- **Live app:** https://belalharlos357-bot.github.io/build-break-2026/
- **Repo:** https://github.com/belalharlos357-bot/build-break-2026
- **Frontend:** Other (GitHub Pages)
- **Convex deployment:** https://vivid-crow-624.convex.cloud
- **Components:** none
- **Partner stack:** convex, assemblyai, entire, sentry
- **Convex features:** schema, indexes, full-text search, queries, mutations, actions, HTTP actions, scheduled functions, file storage, realtime queries
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-18T09:57:00Z
- **Last updated:** 2026-12-18T10:08:00Z

## Partner evidence

- **Convex:** schema, indexes, search index, realtime queries, mutations, Node actions, HTTP router (`/health`, `/sentry-webhook`, `/entire-checkpoint`), scheduled presence pruning, and file storage (`convex/schema.ts`, `convex/incidents.ts`, `convex/voiceStorage.ts`, `convex/voice.ts`, `convex/http.ts`)
- **AssemblyAI:** Node action transcribing Convex-stored audio with `speaker_labels` and `auto_highlights`, verified live via `ASSEMBLYAI_API_KEY` on Convex (`convex/voice.ts`, `src/components/VoiceRecorderCard.tsx`)
- **Entire:** CLI enabled with Antigravity hooks and git-refs checkpoints, plus in-app GitHub `Entire-Checkpoint` trailer sync and rewind command attribution (`.entire/settings.json`, `convex/checkpoints.ts`, `src/components/PromptBlamePanel.tsx`)
- **Sentry:** `@sentry/react` ErrorBoundary and exception capture (live `VITE_SENTRY_DSN` configured in production build) plus Convex `/sentry-webhook` HTTP ingestion (`src/lib/sentry.ts`, `src/main.tsx`, `convex/http.ts`)

## Log

### 2026-12-18 - 21881fa
Built and deployed the initial WarRoom Voice backend and frontend for Build Break Week 1:
- Implemented Convex schema (`incidents`, `timelineEvents`, `actionItems`, `presence`, `entireCheckpoints`) with indexes, full-text search, scheduled presence cleanup, file storage upload URLs, and CORS-enabled HTTP endpoints (`/health`, `/sentry-webhook`, `/entire-checkpoint`).
- Implemented the AssemblyAI Node action (`convex/voice.ts`) with deterministic action-item extraction (`convex/lib/extract.ts`) and a built-in `public/sample-outage-brief.wav` fixture for one-click testing.
- Enabled Entire CLI (`0.14.1`) in the repository (`.entire/settings.json`) and built `PromptBlamePanel` to sync GitHub commits and `Entire-Checkpoint` trailers, with Atom feed + `raw.githubusercontent.com` fallback when `api.github.com` is rate-limited (`convex/checkpoints.ts`).
- Built the dark Mission Control UI (`src/App.tsx`, `src/components/*`) with `@sentry/react` ErrorBoundary, Vitest unit tests (`src/lib/extractActions.test.ts`), and deployed to GitHub Pages (`gh-pages`).
- Verified live `/health` (200 OK), `/sentry-webhook` (200 OK), `fetchGitHubEntireCheckpoints` (`hasEntireConfig: true` on `belalharlos357-bot/build-break-2026@21881fa`), `transcribeVoiceUpdate` (`mode: "assemblyai"` live API), and `generatePostmortem`.
