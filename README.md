# WarRoom Voice

Realtime incident voice war-room and AI prompt blame powered by **Convex**, **AssemblyAI**, **Entire**, and **Sentry** for the Convex [Build Break](https://buildbreak.sh/) hackathon.

- **Live App:** https://belalharlos357-bot.github.io/build-break-2026/
- **Convex Deployment:** https://vivid-crow-624.convex.cloud
- **HTTP Endpoints:** https://vivid-crow-624.convex.site/health

## Architecture

1. **Sentry** alerts & exceptions trigger a Convex war room via `POST /sentry-webhook` or `@sentry/react` client capture.
2. **Convex** syncs incident state, timeline events, action items, responder presence, and audio file storage in real time.
3. **AssemblyAI** transcribes mic recordings, uploaded audio, or the built-in sample outage brief with speaker diarization (`speaker_labels`) and highlights (`auto_highlights`), then extracts follow-up action items.
4. **Entire** links culprit files to GitHub commits and `Entire-Checkpoint` trailers (`.entire/settings.json`), giving responders a one-click `entire rewind` command.

## Local Development

```bash
npm install
cp .env.example .env.local
npx convex dev
npm run dev
```
