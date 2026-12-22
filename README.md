# Khelo League

Monorepo for the Khelo League platform.

- **frontend** — Next.js (App Router) + Tailwind CSS
- **backend** — Node.js + Express + MongoDB (Mongoose)

## Workspace layout

```text
khelo-league/
├─ package.json                 # npm workspaces + root scripts
├─ frontend/
│  ├─ next.config.mjs
│  ├─ jsconfig.json
│  └─ src/
│     ├─ app/                   # App Router pages and layouts
│     ├─ components/            # Reusable UI and feature components
│     ├─ context/               # React context providers
│     ├─ hooks/                 # Custom React hooks
│     ├─ services/              # API service modules (shared fetch wrapper)
│     └─ utils/                 # Frontend-only helpers
└─ backend/
   ├─ .env.example
   └─ src/
      ├─ server.js               # Entry point (DB + HTTP server)
      ├─ app.js                  # Express app, middleware, route mounting
      ├─ config/                 # Environment and database connection
      ├─ models/                 # Mongoose schemas
      ├─ controllers/            # Request/response handlers
      ├─ routes/                 # Express routers
      ├─ middleware/             # Auth, admin, validation, error handling
      ├─ services/               # Business logic
      ├─ jobs/                   # Scheduled jobs (e.g. auto-deletion)
      └─ utils/                  # Shared backend utilities (e.g. event status)
```

Folders not yet present are added only when a feature needs them.

## Setup

```bash
npm install
```

Copy the example env files and adjust values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Authentication notes:

- `backend/.env` must define a long random `JWT_SECRET`; the backend refuses to start without it.
- Auth tokens are sent in an httpOnly cookie named by `AUTH_COOKIE_NAME` (`kl_token` by default). Keep that value the same in `backend/.env` and `frontend/.env.local` so the Next.js proxy can detect signed-in sessions.
- Auth endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`.

## Scripts

Run from the repository root:

```bash
npm run dev            # frontend + backend together
npm run dev:frontend   # frontend only  (http://localhost:3000)
npm run dev:backend    # backend only   (http://localhost:5000)
npm run build          # build frontend
```

Health check: `GET http://localhost:5000/api/health`

## Conventions

- Frontend and backend stay separate; the frontend talks to the backend only through `frontend/src/services`.
- Backend flow: `routes` → `controllers` → `services` → `models`.
- Event status calculation lives in a single reusable backend utility; automatic deletion lives in a dedicated scheduled job.
- Event data never includes categories, event types, end time, or registration links.
