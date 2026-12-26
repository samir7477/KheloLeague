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
- Auth endpoints: `POST /api/auth/register` (creates a pending account, sends an email OTP, and returns a short-lived verification token instead of the auth cookie), `POST /api/auth/send-otp`, `POST /api/auth/resend-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/verification-status` (verification endpoints require `Authorization: Bearer <verificationToken>`), `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`, `POST /api/auth/me/profile-image`, `DELETE /api/auth/me/profile-image`.
- Verification tokens expire after 30 minutes and are kept in browser `sessionStorage` for the current tab only. The `/verify` page handles code entry, resend cooldown, and redirects to `/login?verified=1` once the account is active. Pending and suspended accounts cannot log in or access protected routes.
- OTP codes are 6 digits, expire after `OTP_EXPIRY_MINUTES` (default 5), are stored as HMAC-SHA256 hashes keyed with `JWT_SECRET` in the `otpchallenges` collection, and allow `OTP_MAX_ATTEMPTS` attempts (default 5). Configure `OTP_EXPIRY_MINUTES`, `OTP_RESEND_SECONDS` (default 60), and `OTP_MAX_ATTEMPTS` in `backend/.env`.
- Email OTP delivery uses SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`).
- OTP values are never returned by API responses or logged in production. In local development (`NODE_ENV=development`) with `OTP_DEBUG=true`, codes are written to the backend server console when SMTP is not configured for testing.
- Optional first-admin bootstrap: set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` and restart the backend. On startup it creates an active, email-verified `Admin` if the email does not exist, or promotes/syncs the existing account with that email. The password must be 8-72 characters and include at least one letter and one number. Leave both blank to disable. The admin account can then sign in normally and open `/admin`.
- `email` and `phone` are optional in the User schema for backwards compatibility with legacy records, but new registrations require a valid email and never collect or store a phone number. Existing accounts can still add or update an optional phone number from the profile and use it to sign in. Startup migrates the `users` collection to partial unique indexes for `email` and `phone`, so legacy accounts may omit one contact while duplicates stay blocked. Existing active accounts remain valid.

Event API notes:

- `POST /api/events` (authenticated) creates an event owned by the signed-in user and publishes it immediately with `publishingStatus: "published"`. Events no longer require admin approval before appearing publicly, and clients cannot set `publishingStatus` or the legacy `approvalStatus` field. Required fields are `title`, `description`, `eventDate`, `venueName`, `villageTownCity`, `district`, `state`, `organiserName`, and `contactNumber`. Optional fields are `posterUrl`, `startTime`, `mapLocation`, and `entryFee`. User-supplied text is trimmed, stripped of unsafe control characters, and validated for length on the backend. Event creation is rate limited to 10 requests per hour per client IP.
- `POST /api/events/poster` (authenticated) accepts a raw image body (`image/jpeg`, `image/jpg`, or `image/png`, max 2 MB), validates the real magic bytes and MIME type, uploads it to Cloudinary folder `khelo-league` with automatic quality optimization (format preserved), and returns `url` (`secure_url`) plus `publicId` to save with the event. Invalid files (WebP, GIF, SVG, PDF, renamed non-images, mismatched types, or files over 2 MB) receive a `400` response with a clear error. Poster uploads are rate limited to 30 requests per hour per client IP.
- `GET /api/events` lists published events that have not passed their lifecycle window. Hidden events, unpublished records, and events moderated before the publishing-status change do not appear publicly. Legacy records without `publishingStatus` are treated as published when `approvalStatus` is `pending` or `approved`, and hidden when it is `rejected`. Optional query filters: `state`, `district`, `villageTownCity`, and `search` (full-text search across title, description, venue name, and location fields).
- `GET /api/events/:id` returns published active events publicly. The event owner and admins can also view a hidden event; other visitors receive `404`. Events past their Ended period return `404` for everyone.
- `GET /api/events/my-events` (authenticated; `/api/events/mine` is an alias) returns all active events owned by the current user, including admin-hidden events. Optional `publishingStatus` filter accepts `published` or `hidden`.
- `PATCH /api/events/:id` and `PUT /api/events/:id` (authenticated owner) update editable event fields. Owners cannot change `publishingStatus` or lifecycle status through these endpoints. `DELETE /api/events/:id` (authenticated owner) removes the event. Non-owners receive `403`.
- Event fields are `title`, `description`, `eventDate`, `startTime` (`HH:mm`, 24-hour), `venueName`, `villageTownCity`, `district`, `state`, `posterUrl`, `posterPublicId`, `mapLocation`, `entryFee`, `organiserName`, and `contactNumber`. `posterPublicId` is stored internally for safe Cloudinary cleanup and is returned only by the upload endpoint. Event data never includes `eventType`, `category`, `endTime`, or `registrationLink`.
- Replacing or removing an event poster deletes the previous Cloudinary image only after the database update succeeds and only when no event or user still references it. Deleting an event (owner, admin, or automatic cleanup) follows the same safe cleanup rule. Legacy local poster URLs under `/uploads/events/` remain served for existing records and are safely unlinked when unreferenced; missing files are tolerated.
- Event responses include `publishingStatus` (`published` or `hidden`) and a derived `lifecycleStatus` based on the event date (not `createdAt`) and the configured `EVENT_TIMEZONE`: `upcoming` (before the event date), `event_day` (on the event date), or `ended` (the next 3 complete calendar days after the event date). On the 4th calendar day after the event date the event is past its lifecycle window, hidden from the public site and dashboard APIs, and eligible for automatic deletion. Publishing/visibility status is independent of `lifecycleStatus`. The legacy `approvalStatus` field is retained only for migration and is no longer returned by the API.
- Automatic event deletion runs in `backend/src/jobs/event-cleanup.job.js`: a catch-up cleanup runs on backend startup, then daily at `EVENT_CLEANUP_HOUR` (default `0`, midnight) in `EVENT_TIMEZONE` (default `Asia/Kolkata`). Expired event documents (published or hidden) are deleted atomically in batches, associated posters are cleaned up only when unreferenced, missing poster files are handled safely, poster cleanup failures are counted and logged, and overlapping cleanup runs are prevented.
- Frontend event pages: `/` lists published events from the API with search; `/events/[id]` shows complete event, venue, organiser, and contact details plus a Report Event form for signed-in non-owners on published events; `/events/new` (protected) posts an event with optional poster upload, publishes it immediately, shows a published success message, and links to the live event; `/dashboard` (protected) is the user dashboard with publishing/timeline overviews, published/hidden status filters, My Posted Events with posters and Edit/Delete actions; `/profile` (protected) edits profile settings and profile picture inside the dashboard shell; `/events/[id]/edit` (protected owner) edits an event; owners can delete events from the dashboard or details page.
- Event indexes cover publishing status + date, publishing status + state + district, owner + creation time, owner + event date, event date for cleanup, poster public id, and a text index for search. The event collection indexes are created on backend startup after the MongoDB connection is established.
- Legacy event migration: on startup `backend/src/services/event-migration.service.js` backfills `publishingStatus` for records that do not have it. Legacy `pending` and `approved` events become `published` so legitimate existing events stay visible; legacy `rejected` events become `hidden`. The migration is idempotent and keeps the existing `approvalStatus` field untouched, so no legacy event data is deleted. Query helpers also resolve legacy records safely before migration has run.
- Profile pictures use `POST /api/auth/me/profile-image` (authenticated raw JPG/JPEG/PNG upload, max 2 MB) and `DELETE /api/auth/me/profile-image` (authenticated removal). `GET /api/auth/me` and profile updates return `profileImageUrl`; the Cloudinary `publicId` is stored privately for safe replacement/removal. Cloudinary credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) are read only from `backend/.env` and are never returned to clients or logged.

Reporting, admin, and moderation notes:

- `POST /api/events/:id/report` (authenticated) submits a report with required `reason` (3-200 characters) and optional `details` (up to 1000 characters), both sanitized and validated on the backend. Only published active events can be reported; hidden, removed, expired, or otherwise unavailable events return `404`. Duplicate open reports from the same user for the same event return `409` (race-safe with a partial unique index where it can be created). Reports start with `status: "open"` and are stored in the `reports` collection with indexes created on backend startup; if legacy duplicate open reports prevent the unique index from being created, startup logs a warning and preserves the existing report data. Report submission is rate limited to 20 requests per hour per client IP.
- Admin API routes live under `/api/admin` and are protected by `protect` + `authorize("Admin")`, so anonymous requests receive `401` and non-admin users receive `403`. Admin reads and writes are also rate limited (300 requests per 15 minutes per client IP, with a lower 120-request limit for write actions).
  - `GET /api/admin/stats` returns event (`total`, `published`, `hidden`), user, and report counts.
  - `GET /api/admin/events` lists all events, including published and hidden ones; optional `publishingStatus` (`published` or `hidden`) and `search` filters.
  - `PATCH /api/admin/events/:id/publishing-status` sets an event to `published` (unhide) or `hidden` (remove from public listings). No approval step is required to post.
  - `DELETE /api/admin/events/:id` permanently deletes an event and marks its open reports as `reviewed` by the acting admin.
  - `GET /api/admin/users` lists users with optional `role`, `accountStatus`, and `search` filters; password hashes are never returned.
  - `PATCH /api/admin/users/:id` updates `role` (`User`/`Admin`) and/or `accountStatus` (`active`/`suspended`). Admins cannot change their own role or suspend themselves (`403`), and cannot activate an unverified account (`409`). Pending accounts awaiting email verification are not shown with an activation action in the UI.
  - `GET /api/admin/reports` lists reports with optional `status` (`open`/`reviewed`/`dismissed`) and joins safe event/reporter/reviewer details.
  - `PATCH /api/admin/reports/:id` updates a report to `reviewed` or `dismissed` and records `reviewedBy` and `reviewedAt`.
- Frontend dashboard and admin routes: `/dashboard` (user dashboard), `/profile`, `/events/new`, and `/admin` pages for Dashboard overview (`/admin`), All Events (`/admin/events`), Published Events (`/admin/events/published`), Hidden Events (`/admin/events/hidden`), Manage Users (`/admin/users`), and Reported Events (`/admin/reports`). `/admin` and `/admin/:path*` are protected by `frontend/src/proxy.js` for authentication and by a client-side `AdminRoute` guard plus backend role checks. The header exposes an Admin link only to admins.
- Security is enforced on the backend, not only in the UI: regular users can edit or delete only their own events, all admin endpoints require the Admin role, and non-admin browser navigation to `/admin` redirects to `/dashboard`.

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
