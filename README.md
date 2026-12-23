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

- `backend/.env` must define a long random `JWT_SECRET` of at least 32 characters; the backend refuses to start without it.
- Rate limits use the client IP. When the API runs behind a reverse proxy or load balancer, set `TRUST_PROXY` to the number of proxy hops (for example `1`) so limits apply per client. Keep it `false` for direct connections.
- Auth tokens are sent in an httpOnly cookie named by `AUTH_COOKIE_NAME` (`kl_token` by default). Keep that value the same in `backend/.env` and `frontend/.env.local` so the Next.js proxy can detect signed-in sessions.
- Registration requires an email address and creates a pending account. The signup form collects full name, email address, password, and password confirmation only. Email OTP is the only account verification method. Public registration always creates a `User` account.
- Auth endpoints: `POST /api/auth/register` (creates a pending account, sends an email OTP, and returns a short-lived verification token instead of the auth cookie), `POST /api/auth/send-otp`, `POST /api/auth/resend-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/verification-status` (verification endpoints require `Authorization: Bearer <verificationToken>`), `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`.
- Verification tokens expire after 30 minutes and are kept in browser `sessionStorage` for the current tab only. The `/verify` page handles code entry, resend cooldown, and redirects to `/login?verified=1` once the account is active. Pending and suspended accounts cannot log in or access protected routes.
- OTP codes are 6 digits, expire after `OTP_EXPIRY_MINUTES` (default 5), are stored as HMAC-SHA256 hashes keyed with `JWT_SECRET` in the `otpchallenges` collection, and allow `OTP_MAX_ATTEMPTS` attempts (default 5). Configure `OTP_EXPIRY_MINUTES`, `OTP_RESEND_SECONDS` (default 60), and `OTP_MAX_ATTEMPTS` in `backend/.env`.
- Email OTP delivery uses SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`).
- OTP values are never returned by API responses or logged in production. In local development (`NODE_ENV=development`) with `OTP_DEBUG=true`, codes are written to the backend server console when SMTP is not configured for testing.
- `email` and `phone` are optional in the User schema for backwards compatibility with legacy records, but new registrations require a valid email and never collect or store a phone number. Existing accounts can still add or update an optional phone number from the profile and use it to sign in. Startup migrates the `users` collection to partial unique indexes for `email` and `phone`, so legacy accounts may omit one contact while duplicates stay blocked. Existing active accounts remain valid.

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
