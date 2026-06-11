# SolutionDesign

AI-powered proposal and solution document generator. Supports the full lifecycle from ideation, outline, content generation, image creation, to PPT/Word/Excel export.

## Features

- **6-Stage Pipeline**: Ideation → Outline → Content → Prompts → Images → Export
- **AI Chat**: Streaming chat with context-aware AI assistant
- **Document Generation**: Structured document with chapters, sections, tables, bullets, callouts, code blocks
- **Image Generation**: Auto-generate image prompts from content, batch generate via API
- **Knowledge Base**: Upload files or paste text → auto-chunk → keyword search (no vector DB needed)
- **Template System**: Upload PPTX/DOCX/XLSX templates → parse theme/fonts/layouts → grade (perfect/good/fair/basic)
- **Style Pack**: Extract colors, fonts, layout specs from templates → apply to exports
- **De-AI Humanizer**: Remove marketing buzzwords and AI-typical phrases (25 ZH + 18 EN forbidden phrases)
- **Multi-format Export**: PPTX (pptxgenjs), DOCX (docx), XLSX (exceljs) with consistent styling
- **Snapshot & Restore**: Save document state at each stage, restore when needed
- **Fragment Library**: 20 reusable writing fragments across 9 categories
- **Auth**: JWT-based, first-visit admin creation, single-user project isolation
- **Production**: Single Docker container, SQLite storage, no external dependencies

## Quick Start

```bash
# 1. Clone
git clone <repo> && cd solutiondesign

# 2. Configure
cp .env.example .env
# Edit .env: set OPENAI_API_KEY, OPENAI_BASE_URL, JWT_SECRET (optional)

# 3. Install & Build
npm install
npm run build

# 4. Run (production)
npm run start

# Or development mode:
cd app && npm run dev
```

Open http://localhost:4000 (or http://localhost:5173 in dev mode).

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `JWT_SECRET` | Yes | dev-only | JWT signing secret |
| `OPENAI_BASE_URL` | Yes | https://api.deepseek.com/v1 | OpenAI-compatible API base URL |
| `OPENAI_API_KEY` | Yes | - | API key |
| `CHAT_MODEL` | No | deepseek-v4-fast | Model for chat/completions |
| `IMAGE_MODEL` | No | gpt-image-2 | Model for image generation |
| `PORT` | No | 4000 | Server port |
| `DATA_DIR` | No | ./data | Data storage directory |

## Project Structure

```
solutiondesign/
├── shared/              # Shared TypeScript types (@solutiondesign/shared)
│   └── src/types/       # All core type definitions
├── app/
│   ├── src/
│   │   ├── client/      # React SPA (Vite)
│   │   │   ├── components/  # ChatPanel, DocumentTree, FragmentPanel, ...
│   │   │   ├── pages/       # Login, Setup, Dashboard, Editor
│   │   │   └── styles/      # Global CSS
│   │   └── server/      # Express API server
│   │       ├── routes/       # auth, chat, project, knowledge, image, render, template, humanize, fragment
│   │       ├── pipeline/     # Chat client, context builder
│   │       ├── renderers/    # PPT, Word, Excel renderers
│   │       ├── parser/       # Template parser, knowledge parser, chunker
│   │       ├── humanizer/    # AI-phrase removal engine
│   │       ├── template-grader/
│   │       ├── storage/      # SQLite database
│   │       └── middleware/   # Auth, error handler
│   └── resources/prompts/  # 6-stage prompt templates
├── dist/client/         # Built frontend (production)
├── data/                # Runtime data (SQLite, uploads, projects)
├── Dockerfile
└── .env
```

## API Endpoints

### Auth
- `GET /api/auth/status` — Check if setup is needed
- `POST /api/auth/setup` — Create first admin user
- `POST /api/auth/login` — Login
- `POST /api/auth/verify` — Verify JWT token

### Project
- `GET/POST /api/project` — List / Create projects
- `GET /api/project/:id` — Get project + document
- `PUT /api/project/:id/document` — Save document
- `DELETE /api/project/:id` — Delete project
- `POST /api/project/:id/update` — Update profile/stylePack/templateId
- `POST /api/project/:id/snapshot` — Create snapshot
- `GET /api/project/:id/snapshots` — List snapshots
- `POST /api/project/:id/snapshot/:sid/restore` — Restore snapshot

### Chat
- `POST /api/chat/stream` — SSE streaming chat
- `POST /api/chat/structured` — JSON-schema structured output
- `GET /api/chat/history/:projectId` — Chat history

### Knowledge
- `POST /api/knowledge/ingest` — Upload files or paste text
- `POST /api/knowledge/search` — Keyword search
- `GET /api/knowledge/:projectId` — List chunks
- `DELETE /api/knowledge/:chunkId` — Delete chunk

### Image
- `POST /api/image/generate` — Batch generate images
- `GET /api/image/batch/:batchId` — Poll progress
- `POST /api/image/direct` — Single image generate
- `POST /api/image/generate-prompts` — Auto-build prompts from document
- `GET /api/image/assets/:projectId` — List generated images
- `GET /api/image/file/:assetId` — Download image file

### Render
- `POST /api/render/export` — Export PPTX/DOCX/XLSX
- `GET /api/render/download/:projectId/:batchId/:filename` — Download file
- `GET /api/render/batch/:projectId/:batchId` — Batch status

### Template
- `POST /api/template/upload` — Upload + parse + grade
- `GET /api/template` — List templates
- `GET /api/template/:id` — Template detail

### Humanizer
- `GET /api/humanize/status` — Status + counts
- `POST /api/humanize/toggle` — Enable/disable
- `POST /api/humanize/preview` — Preview changes
- `POST /api/humanize/apply` — Apply to document

### Fragment
- `POST /api/fragment/seed` — Initialize 20 core fragments
- `GET /api/fragment` — List (with ?category= filter)
- `POST /api/fragment` — Add custom fragment
- `DELETE /api/fragment/:id` — Delete fragment

## Docker

```bash
# Build
docker build -t solutiondesign .

# Run
docker run -d \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -e JWT_SECRET=your-secret \
  -e OPENAI_BASE_URL=https://api.deepseek.com/v1 \
  -e OPENAI_API_KEY=sk-xxx \
  solutiondesign
```

## Development

```bash
# Start both server + client with hot-reload
cd app && npm run dev

# Server only (port 3000)
cd app && npm run dev:server

# Client only (port 5173, proxied to localhost:3000)
cd app && npm run dev:client
```

## Tech Stack

- **Frontend**: React 18, React Router 6, Vite 5, Axios
- **Backend**: Express 4, better-sqlite3, OpenAI SDK, tsx
- **Render**: pptxgenjs, docx, exceljs
- **Parse**: mammoth, pdf-parse, JSZip
- **Auth**: jsonwebtoken, bcryptjs
- **AI**: OpenAI-compatible Chat API + json_schema structured output

## License

MIT
