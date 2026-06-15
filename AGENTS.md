# SolutionDesign — Agent Guide

## Repo structure

- npm workspaces monorepo: `shared/` (`@solutiondesign/shared`) + `app/` (`@solutiondesign/app`)
- `shared/` contains Zod types only (no build needed — `main` points to `./src/index.ts`)
- `app/src/server/` — Express API (ESM, `"type": "module"`), run via `tsx` at runtime (no compilation step)
- `app/src/client/` — React SPA built by Vite, output to `dist/client/`
- `app/src/resources/prompts/stages.ts` — 6-stage pipeline prompt templates

## First-time setup

```bash
cp .env.example .env    # must set OPENAI_API_KEY, JWT_SECRET
npm install             # hoists deps at root (npm workspaces)
```

## Key commands (run from repo root)

| Command | What it does |
|---|---|
| `npm run dev` | Start server (`tsx`, port 4000) + Vite client (port 5173) concurrently via `concurrently` |
| `npm run build` | Vite build only (client-side, outputs to `dist/client/`) |
| `npm run start` | Production server only (assumes `dist/client/` already built) |
| `npm run production` | `build && start` |
| `npx tsc --noEmit` | Typecheck entire repo (project references in root tsconfig) |

There are **no tests, no linter, no formatter, no CI** in this repo.

## Architecture quirks

- **Server uses tsx directly** — no compilation step for server code. `node --import=tsx src/server/index.ts` loads `.ts` files at runtime. The `vite build` only builds the client.
- **Auth**: JWT-based. `GET /api/auth/status` + `POST /api/auth/setup` (first-visit admin creation) are the only unauthenticated routes. Everything else requires JWT via `authMiddleware`.
- **Storage**: SQLite via `better-sqlite3`, stored in `data/db/`. No migration tool — schema is created on first run in `storage/database.ts`.
- **No vector DB**: Knowledge base uses keyword search (chunk + keyword match).
- **Docker**: `docker build -t solutiondesign .` — multi-stage build, runs server via `node --import=tsx`, serves built client from `dist/client/`.
- **Config loading**: Server loads `.env` from repo root via `dotenv.config()` in `config.ts`. The `PORT` env var changes the server port; Vite dev server always uses port 5173 and proxies `/api` to `localhost:4000`.

## Conventions

- Imports use `.js` extensions in server code (required for ESM + tsx, e.g. `import { config } from './config.js'`)
- All API route modules export `Router` as named export (e.g. `authRouter`, `chatRouter`)
- Client uses React Router v6, Zustand for state, Tailwind for styles, no CSS-in-JS
- The `shared/` types are consumed directly from source (tsconfig paths / vite alias resolve `../shared/src`)
- No snapshot tests, no test runner configured anywhere

## You probably don't need to touch

- `data/` — runtime SQLite DB, uploads, project files (gitignored)
- `dist/` — Vite client build output (gitignored)
- `node_modules/` — npm hoisted workspace deps (gitignored)
- `.codegraph/` — codegraph index, not part of the app
