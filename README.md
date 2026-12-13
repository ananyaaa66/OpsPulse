# OpsPulse

**OpsPulse** is a full-stack MERN service catalog, deployment lifecycle ledger, and production incident management platform built with maintainable layered architecture, strict multi-tenant ownership isolation, and automated integration and UI testing.

> **Scope Note:** OpsPulse acts as an **operational workflow and release ledger**. It tracks service health states, planned and completed deployment transitions, and auditable incident timelines rather than executing external cloud deployments or ingesting automated infrastructure telemetry.

---

## Live Demo & Recruiter Access

Explore the live deployed application directly using the pre-populated demo workspace below, or register your own isolated account (`ownerId`-scoped):

| Resource | Details |
| --- | --- |
| **Live App (Vercel)** | [https://ops-pulse-bison.vercel.app](https://ops-pulse-bison.vercel.app) |
| **Backend API Health (Render)** | [https://opspulse-zvte.onrender.com/api/health](https://opspulse-zvte.onrender.com/api/health) |
| **Demo Name** | `Demo` |
| **Demo Email** | `demoaccount@gmail.com` |
| **Demo Password** | `demo123!` |

> **Note:** The backend runs on Render's free tier, so the first request after a period of inactivity may take ~30–60 seconds while the server wakes up. The demo workspace comes pre-populated with **5 services**, **5 deployments**, and **3 active incidents** across `production` and `staging`.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Solution and Target Users](#3-solution-and-target-users)
4. [Core Features](#4-core-features)
5. [Technologies Used](#5-technologies-used)
6. [Application Architecture](#6-application-architecture)
7. [MongoDB Data Model Explanation](#7-mongodb-data-model-explanation)
8. [API Endpoint Documentation](#8-api-endpoint-documentation)
9. [Authentication and Security Approach](#9-authentication-and-security-approach)
10. [Installation and Setup](#10-installation-and-setup)
11. [Environment Variables](#11-environment-variables)
12. [Running Frontend and Backend](#12-running-frontend-and-backend)
13. [Testing Instructions and Actual Results](#13-testing-instructions-and-actual-results)
14. [Screenshots and Demonstration Links](#14-screenshots-and-demonstration-links)
15. [Known Limitations](#15-known-limitations)
16. [Future Improvements](#16-future-improvements)
17. [AI-Assisted Development Experience – Code0](#17-ai-assisted-development-experience--code0)

---

## 1. Project Overview

OpsPulse gives engineering teams a single authenticated workspace to register software services, plan and advance release deployments through enforced lifecycle transitions, triage SEV1–SEV4 incidents without losing chronological history, and review real-time aggregated operational reliability metrics on a dashboard.

All persistence is backed by **MongoDB / Mongoose**, API requests are validated on the backend using **Zod**, user sessions rely on **HTTP-only JWT cookies**, and every service, deployment, incident, and dashboard metric is strictly scoped to the authenticated user (`ownerId`).

---

## 2. Problem Statement

Growing engineering teams frequently track service ownership, releases, and outages across fragmented spreadsheets, chat threads, and ad-hoc issue trackers. That fragmentation creates recurring operational failures:

- **Ambiguous release history:** Ad-hoc status notes make it unclear which version is pending, active, failed, or rolled back, or why a failure occurred.
- **Overwritten incident timelines:** Mutable status fields discard earlier investigation steps, severity escalations, and resolution notes when incidents evolve.
- **Unreliable health metrics:** Without a single owner-scoped system of record, computing deployment success rates (`succeeded / completed`) and active SEV1–SEV4 workload requires manual spreadsheet aggregation.
- **Weak tenant isolation in prototypes:** Many demo tools skip backend validation, expose password hashes, or omit ownership filters on nested resources (services, deployments, incidents).

---

## 3. Solution and Target Users

### Solution

OpsPulse unifies **Service Catalog CRUD**, **Deployment Lifecycle Governance**, **Append-Only Incident Timelines**, and **MongoDB Dashboard Aggregations** into a clean React + Express + MongoDB application with strict server-side Zod schemas, state-machine validation, atomic status updates, and owner-scoped database queries.

### Target Users

- **Software & Platform Engineers:** Register owned microservices, inspect service health/repositories, and plan or verify deployment rollouts.
- **Site Reliability Engineers (SREs) & On-Call Responders:** Open incidents linked to services or deployments, log timestamped response notes, transition states (`open -> investigating -> mitigated -> resolved`), and audit time-to-resolution.
- **Engineering Leads / Hiring Reviewers:** Monitor overall service posture, active severity counts, and windowed deployment success rates (`7d`, `30d`, `90d`) from a single operational dashboard.

---

## 4. Core Features

- **User Authentication & Workspace Isolation:** Registration, login, logout, and persistent session hydration (`/api/auth/me`) using `bcrypt`-hashed passwords and HTTP-only JWT cookies.
- **Protected Operational Dashboard (`/api/dashboard/summary`):**
  - Live MongoDB counts for total services (`operational`, `degraded`, `outage`, `maintenance`), active/resolved incidents, and SEV1–SEV4 severity breakdowns.
  - Windowed deployment success rate chart (`Recharts`) defining success rate as `succeeded / (succeeded + failed + rolled_back)` (counting failures and rollbacks as unsuccessful, and excluding `pending` / `in_progress` runs).
  - Recent deployments table and recent chronological incident activity feed.
- **Service Catalog Management (`/services` & `/services/:id`):**
  - Create, read, update, and delete services with environment (`development`, `staging`, `production`), operational status, team owner, and safe `http://` / `https://` repository URL validation.
  - Search (`q`), environment/status filtering, sorting, pagination, and referential delete protection blocking removal when related deployments or non-resolved incidents exist (`409 SERVICE_HAS_DEPENDENCIES`).
- **Deployment Lifecycle Ledger (`/deployments` & `/deployments/:id`):**
  - Plan deployments (`pending`) against owned services with release notes and version tags.
  - Enforced lifecycle state machine (`pending -> in_progress | failed`, `in_progress -> succeeded | failed`, `succeeded | failed -> rolled_back`) with atomic concurrency guards, automatic `startedAt` / `completedAt` / `rolledBackAt` timestamps, and mandatory `failureReason` / `rollbackReason` checks.
- **Incident Management & Preserved Timeline (`/incidents` & `/incidents/:id`):**
  - Create SEV1–SEV4 incidents optionally linked to a service deployment.
  - Append timestamped notes (`POST /api/incidents/:id/updates`), automatically log severity escalations/downgrades, compute resolution duration (`resolvedAt - startedAt`), and retain the complete chronological timeline across reopens (`resolved -> investigating`).
- **Resilient React UX:** Global React `ErrorBoundary`, protected & public-only route guards, debounced search inputs, URL/filter/pagination state handling, TanStack Query cache invalidation on mutations, and explicit loading, empty, and retryable error states.

---

## 5. Technologies Used

### Frontend (`client/`)

| Category | Packages / Versions (`package.json`) | Purpose |
| --- | --- | --- |
| UI Library & Build | `react` (`^18.3.1`), `react-dom` (`^18.3.1`), `vite` (`^6.0.6`) | Component UI and fast local dev/production bundling |
| Styling & Icons | `tailwindcss` (`^3.4.17`), `postcss`, `autoprefixer`, `lucide-react` (`^0.468.0`) | Responsive dark cloud-ops UI and iconography |
| Routing & Data | `react-router-dom` (`^6.28.1`), `@tanstack/react-query` (`^5.62.7`), `axios` (`^1.7.9`) | Protected routing, caching/invalidation, HTTP client with credentials |
| Forms & Validation | `react-hook-form` (`^7.54.2`), `@hookform/resolvers` (`^3.9.1`), `zod` (`^3.24.2`) | Schema-driven client form validation matching backend rules |
| Visualization | `recharts` (`^2.15.0`) | Service posture donut chart and deployment/severity bar charts |
| Testing | `vitest` (`^2.1.8`), `@testing-library/react` (`^16.1.0`), `@testing-library/user-event` (`^14.5.2`), `jsdom` | Component, form validation, routing, cache, and UI state tests |

### Backend (`server/`)

| Category | Packages / Versions (`package.json`) | Purpose |
| --- | --- | --- |
| Runtime & API | Node.js, `express` (`^4.21.2`, CommonJS), `morgan` (`^1.10.0`) | Modular REST API server and HTTP request logging |
| Database | `mongoose` (`^8.9.5`), MongoDB Atlas / MongoDB | Document modeling, indexes, references, and aggregations |
| Validation & Auth | `zod` (`^3.24.2`), `jsonwebtoken` (`^9.0.2`), `bcrypt` (`^5.1.1`), `cookie-parser` (`^1.4.7`) | Strict request validation, password hashing, HTTP-only JWT sessions |
| Security Middleware | `helmet` (`^8.0.0`), `cors` (`^2.8.5`), `express-rate-limit` (`^7.5.0`), `dotenv` (`^16.4.7`) | Security headers, credentialed CORS, auth rate limiting, env validation |
| Testing | `jest` (`^29.7.0`), `supertest` (`^7.0.0`), `mongodb-memory-server` (`^10.1.4`) | Unit tests and isolated real-MongoDB integration test suites |

---

## 6. Application Architecture

OpsPulse separates concerns strictly across **Routes -> Validation Middleware -> Controllers -> Services -> Mongoose Models** on the backend, and **Pages -> Feature Modules (API + Schemas + Hooks + Modals) -> Shared UI / Context** on the frontend.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          React Client (:5173)                           │
│  React Router v6  │  TanStack Query v5  │  React Hook Form + Zod        │
│  Axios (withCredentials: true, baseURL: VITE_API_BASE_URL || '/api')    │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Vite dev proxy (/api -> :5000)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        Express API Server (:5000)                       │
│  helmet -> cors(credentials) -> morgan -> json(100kb) -> cookieParser   │
│  /api/auth -> rateLimiter -> validate(Zod) -> authController            │
│  /api/services | /deployments | /incidents | /dashboard                 │
│     -> requireAuth(JWT Cookie) -> validate(Zod) -> Controller -> Service│
│  notFoundMiddleware -> errorMiddleware (AppError / Zod / Mongoose / 413)│
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Mongoose ODM (ownerId-scoped)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    MongoDB (Atlas / Local / MemoryServer)               │
│   users   │   services   │   deployments   │   incidents (+ updates[])  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Repository Structure

```text
OpsPulse/
├── client/
│   ├── .env.example
│   ├── vite.config.js               # /api dev proxy to :5000 & Vitest jsdom config
│   └── src/
│       ├── components/              # ErrorBoundary, ProtectedRoute, PublicOnlyRoute, UI primitives
│       ├── context/AuthContext.jsx  # /api/auth/me hydration, login/register/logout & cache wipe
│       ├── features/
│       │   ├── auth/                # LoginForm, RegisterForm, authApi, authSchemas
│       │   ├── dashboard/           # MetricsCards, Charts, RecentTables, useDashboardSummary
│       │   ├── services/            # ServiceFormModal, ServiceDetailsModal, servicesApi, hooks
│       │   ├── deployments/         # CreateDeploymentModal, TransitionDeploymentModal, timeline
│       │   └── incidents/           # CreateIncidentModal, EditIncidentModal, IncidentStatusModal
│       ├── hooks/                   # useAuth, useDebounce
│       ├── layouts/                 # AppLayout (responsive sidebar + header), AuthLayout
│       ├── lib/                     # apiClient (Axios), queryClient, queryKeys, utils
│       ├── pages/                   # DashboardPage, Services/Deployments/Incidents lists & details
│       └── tests/                   # 7 Vitest + React Testing Library test suites
└── server/
    ├── .env.example
    ├── jest.config.js
    └── src/
        ├── app.js                   # Express app factory & security middleware pipeline
        ├── server.js                # MongoDB boot & SIGINT/SIGTERM graceful shutdown
        ├── config/                  # env.js (Zod-validated env config), db.js
        ├── controllers/             # Thin HTTP handlers mapping req -> service -> JSON envelope
        ├── middleware/              # requireAuth, validate, authRateLimiter, errorMiddleware, notFound
        ├── models/                  # User, Service, Deployment, Incident schemas & state graphs
        ├── routes/                  # /health, /auth, /services, /deployments, /incidents, /dashboard
        ├── services/                # Business rules, ownerId enforcement, Mongo aggregations
        ├── utils/                   # AppError subclasses, cookies, asyncHandler, pagination
        └── validators/              # Strict Zod schemas for params, query, and body
    └── tests/
        ├── setup/                   # testEnv.js & MongoMemoryServer lifecycle hooks
        ├── unit/                    # Env/cookies and lifecycle transition unit tests
        └── integration/             # Supertest API suites (auth, services, deployments, incidents, dashboard, QA edge cases)
```

---

## 7. MongoDB Data Model Explanation

All primary business collections store an explicit `ownerId` (`ObjectId` ref `User`) indexed alongside query fields so every read, write, aggregation, and deletion is tenant-isolated.

### Collections & Relationships

```
User (1) ────────< Service (N) ────────< Deployment (N)
 │                     │                      │
 │                     └────────< Incident (N) <────────┘ (optional deploymentId)
 │                                    │
 └────────────────────────────────────┴─── embedded updates[] (createdBy -> User)
```

#### 1. `User` ([User.js](server/src/models/User.js))
- **Fields:** `name` (`2..80` chars), `email` (lowercase trimmed, max `254`), `passwordHash` (`select: false` so Mongoose queries omit it by default), `createdAt`, `updatedAt`.
- **Indexes:** `{ email: 1 }` (`unique: true`).
- **DTO Safety:** Schema `toJSON` / `toObject` transforms and `formatUser` strip `passwordHash`, `_id`, and `__v`.

#### 2. `Service` ([Service.js](server/src/models/Service.js))
- **Fields:** `ownerId` (ref `User`), `name` (`2..80`), `description` (`<=1000`), `environment` (`development | staging | production`), `operationalStatus` (`operational | degraded | outage | maintenance`), `owner` (team/lead string defaulting to `user.name`), `repositoryUrl` (`http://`/`https://` validated), timestamps.
- **Indexes:**
  - `{ ownerId: 1, name: 1 }` (`unique: true`) — prevents duplicate service names within one user's workspace while letting different users own identically named services.
  - `{ ownerId: 1, environment: 1, operationalStatus: 1, createdAt: -1 }`
  - `{ ownerId: 1, createdAt: -1 }`
- **Delete Integrity Guard:** `deleteService` blocks deletion (`409 SERVICE_HAS_DEPENDENCIES`) whenever any `Deployment` or non-`resolved` `Incident` references the service.

#### 3. `Deployment` ([Deployment.js](server/src/models/Deployment.js))
- **Fields:** `ownerId`, `serviceId` (ref `Service`), `version` (`1..80`), `environment`, `status` (`pending | in_progress | succeeded | failed | rolled_back`), `releaseNotes` (`<=2000`), `startedAt`, `completedAt`, `rolledBackAt`, `failureReason` (`<=500`), `rollbackReason` (`<=500`), timestamps.
- **Indexes:** `{ ownerId: 1, createdAt: -1 }`, `{ ownerId: 1, serviceId: 1, createdAt: -1 }`, `{ ownerId: 1, environment: 1, status: 1, createdAt: -1 }`.
- **Allowed Lifecycle Transitions (`ALLOWED_DEPLOYMENT_TRANSITIONS`):**
  - `pending -> in_progress | failed`
  - `in_progress -> succeeded | failed`
  - `succeeded -> rolled_back`
  - `failed -> rolled_back`
  - `rolled_back -> []` (terminal)

#### 4. `Incident` ([Incident.js](server/src/models/Incident.js))
- **Fields:** `ownerId`, `serviceId` (ref `Service`), `deploymentId` (optional ref `Deployment`), `title` (`3..160`), `description` (`3..2000`), `severity` (`SEV1 | SEV2 | SEV3 | SEV4`), `status` (`open | investigating | mitigated | resolved`), `startedAt`, `resolvedAt`, and embedded chronological `updates[]` subdocuments.
- **Embedded `incidentUpdateSchema`:** `message` (`1..1000`), `status` (`open | investigating | mitigated | resolved | null`), `createdBy` (ref `User`), `createdAt` (`immutable: true`).
- **Indexes:** `{ ownerId: 1, createdAt: -1 }`, `{ ownerId: 1, status: 1, severity: 1, createdAt: -1 }`, `{ ownerId: 1, serviceId: 1, createdAt: -1 }`.
- **Allowed Status Transitions (`ALLOWED_INCIDENT_TRANSITIONS`):**
  - `open -> investigating | mitigated | resolved`
  - `investigating -> open | mitigated | resolved`
  - `mitigated -> investigating | resolved`
  - `resolved -> investigating` (reopen clears `resolvedAt` back to `null` while retaining all prior history)

---

## 8. API Endpoint Documentation

All responses use a consistent JSON envelope:
- **Success:** `{ "success": true, "data": { ... }, "meta": { ... } }` (`meta` included on paginated list endpoints)
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`

### Health & Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verifies MongoDB connection & `admin().ping()` (`200` connected, `503` unavailable) |
| `POST` | `/api/auth/register` | Public + Rate Limit | Registers user, hashes password (`bcrypt`), sets HTTP-only JWT cookie (`201`, `409 EMAIL_EXISTS`) |
| `POST` | `/api/auth/login` | Public + Rate Limit | Authenticates email/password, sets HTTP-only JWT cookie (`200`, `401 INVALID_CREDENTIALS`) |
| `POST` | `/api/auth/logout` | Public | Clears auth cookie using matching flags (`200`) |
| `GET` | `/api/auth/me` | Required | Returns authenticated user profile (`200`, `401 AUTH_REQUIRED / TOKEN_EXPIRED / INVALID_TOKEN`) |

### Services (`/api/services`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/services` | Required | Lists owned services. Query: `q`, `environment`, `operationalStatus`, `owner`, `sortBy` (`createdAt \| updatedAt \| name`), `sortOrder` (`asc \| desc`), `page`, `limit` (`1..50`). |
| `POST` | `/api/services` | Required | Creates an owned service (`201`). Rejects unsafe non-http(s) URLs (`400`) and duplicate names per owner (`409`). |
| `GET` | `/api/services/:id` | Required | Returns single owned service (`200`, `400` bad ObjectId, `404` missing or foreign). |
| `PATCH` | `/api/services/:id` | Required | Updates owned service fields (`200`, requires `>=1` field). |
| `DELETE` | `/api/services/:id` | Required | Deletes owned service if `deploymentCount === 0` and `activeIncidentCount === 0` (`200`, or `409 SERVICE_HAS_DEPENDENCIES`). |

### Deployments (`/api/deployments`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/deployments` | Required | Lists owned deployments. Query: `serviceId`, `environment`, `status`, `q`, `sortBy` (`createdAt \| updatedAt \| version`), `sortOrder`, `page`, `limit`. |
| `POST` | `/api/deployments` | Required | Plans a `pending` deployment referencing an owned `serviceId` (`201`, `404 SERVICE_NOT_FOUND`). |
| `GET` | `/api/deployments/:id` | Required | Fetches single deployment with populated service summary (`200`, `404`). |
| `PATCH` | `/api/deployments/:id/status` | Required | Atomically transitions deployment state (`200`), sets timestamps (`startedAt`, `completedAt`, `rolledBackAt`), requires `failureReason` for `failed` and `rollbackReason` for `rolled_back` (`400`), rejects invalid/racing transitions (`409 INVALID_STATE_TRANSITION`). |

### Incidents (`/api/incidents`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/incidents` | Required | Lists owned incidents. Query: `serviceId`, `severity`, `status`, `q`, `sortBy` (`createdAt \| updatedAt \| startedAt \| severity`), `sortOrder`, `page`, `limit`. |
| `POST` | `/api/incidents` | Required | Opens an `open` incident against an owned `serviceId` (and optional owned `deploymentId` belonging to that service) with initial timeline entry (`201`). |
| `GET` | `/api/incidents/:id` | Required | Fetches single incident with chronological `updates[]` and author profiles (`200`, `404`). |
| `PATCH` | `/api/incidents/:id` | Required | Updates `title`, `description`, `severity`; appends audit entry to `updates[]` if `severity` changed (`200`). |
| `PATCH` | `/api/incidents/:id/status` | Required | Atomically transitions incident status, sets/clears `resolvedAt`, and appends status change entry (`200`, `409 INVALID_STATE_TRANSITION`). |
| `GET` | `/api/incidents/:id/updates` | Required | Returns chronologically ordered timeline entries (`200`). |
| `POST` | `/api/incidents/:id/updates` | Required | Atomically `$push`es a timeline note without changing incident status or overwriting history (`201`). |

### Dashboard (`/api/dashboard/summary`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/summary` | Required | Returns owner-scoped MongoDB aggregations for services, incidents, deployments, windowed success rate + `dailyTrend`, `recentDeployments`, and `recentIncidentActivity`. Query: `windowDays` (`1..365`, default `30`), `recentLimit` (`1..20`, default `5`). |

---

## 9. Authentication and Security Approach

- **Password Security:** Passwords are hashed with `bcrypt` (`BCRYPT_SALT_ROUNDS`, default `12`, minimum `4` allowed for fast test runs) and `User.passwordHash` uses `select: false` plus JSON/object transforms to ensure hashes never serialize in responses. Login returns uniform `401 INVALID_CREDENTIALS` for unknown email vs. wrong password to prevent account enumeration.
- **HTTP-Only JWT Cookies:** Authentication tokens are signed with `JWT_SECRET` (validated `>= 32` characters at startup) and stored in `HttpOnly` cookies (`opspulse_token`). Defaults adapt automatically by environment (`SameSite=Lax`, `Secure=false` in development; `SameSite=None`, `Secure=true` in production; `SameSite=None` without `Secure=true` is rejected at env load).
- **Ownership Enforcement & IDOR Prevention:** `requireAuth` authenticates `req.cookies[COOKIE_NAME]` and verifies user existence in MongoDB. Every service, deployment, incident, and dashboard query filters by `ownerId: req.user.id` (explicitly converted via `new mongoose.Types.ObjectId(ownerId)` in aggregation pipelines). Cross-user resource access and cross-user parent references (`serviceId` / `deploymentId`) return `404`.
- **Strict Input Validation & Injection Safety:** `validate(schema)` checks `params`, `query`, and `body` using Zod `.strict()` schemas, rejecting unknown injected fields (such as `ownerId` or `status` on create routes). Search strings are sanitized with `escapeRegex()` before constructing MongoDB `RegExp` queries.
- **Transport, Header & Abuse Protections:** Configured `helmet()`, credentialed `cors` origin allow-list (`CLIENT_ORIGIN`), `express.json({ limit: '100kb' })` (returning `413 PAYLOAD_TOO_LARGE`), and `express-rate-limit` on `/api/auth/register` and `/api/auth/login` (`429 RATE_LIMITED`).
- **Client Cache Isolation:** On login, register, logout, and global `401` interception, `AuthContext` cancels in-flight queries and purges all non-auth TanStack Query entries so cached data from a previous user cannot leak across sessions.

---

## 10. Installation and Setup

### Prerequisites

- **Node.js** `>= 20.x` (verified locally with Node `v22.18.0` / npm `10.9.3`)
- **MongoDB Atlas cluster** or a running local **MongoDB** instance for `dev`/`start` (note: integration tests run automatically against `mongodb-memory-server` if `MONGODB_URI_TEST` is unset)
- **Git**

### Step 1: Clone the Repository

```bash
git clone https://github.com/ananyaaa66/OpsPulse.git
cd OpsPulse
```

### Step 2: Install Backend & Frontend Dependencies

```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### Step 3: Create Environment Files

```bash
# From repository root:
cp server/.env.example server/.env
cp client/.env.example client/.env
```

*(On Windows PowerShell, use `Copy-Item server\.env.example server\.env` and `Copy-Item client\.env.example client\.env`.)*

Open `server/.env` and set a valid `MONGODB_URI` (MongoDB Atlas or local MongoDB) and a strong `JWT_SECRET` (minimum 32 characters).

---

## 11. Environment Variables

### Backend (`server/.env`)

Defined and validated at startup in [env.js](server/src/config/env.js) from [server/.env.example](server/.env.example):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `HOST` | No | `0.0.0.0` | Network interface to bind Express (`0.0.0.0` required for Render) |
| `PORT` | No | `5000` | Express HTTP port (Render injects `PORT` dynamically) |
| `SERVE_CLIENT` | No | `true` (non-test) | Enables Express static serving + React SPA fallback when `client/dist/index.html` exists |
| `MONGODB_URI` | Yes (non-test) | — | MongoDB Atlas or local MongoDB connection URI |
| `MONGODB_URI_TEST` | No | — | Optional test DB URI; omits to use `mongodb-memory-server` |
| `JWT_SECRET` | **Yes** | — | Signing secret, minimum **32 characters** |
| `JWT_EXPIRES_IN` | No | `30d` | JWT expiration duration passed to `jsonwebtoken` |
| `COOKIE_NAME` | No | `opspulse_token` | HTTP-only auth cookie name |
| `COOKIE_MAX_AGE_MS` | No | `2592000000` | Cookie max-age in ms (30 days) |
| `COOKIE_SECURE` | No | `false` (dev) / `true` (prod) | `'true'` or `'false'`; must be `'true'` if `COOKIE_SAME_SITE=none` |
| `COOKIE_SAME_SITE` | No | `lax` (dev) / `none` (prod) | Set to `lax` with `COOKIE_SECURE=true` for single-service Render HTTPS |
| `CLIENT_ORIGIN` | No | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed cross-origins with credentials (same-origin requests and `RENDER_EXTERNAL_URL` are allowed automatically) |
| `BCRYPT_SALT_ROUNDS` | No | `12` | Password hash cost factor (`4..15`) |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Auth rate-limiter window in ms (15 minutes) |
| `RATE_LIMIT_MAX_AUTH` | No | `20` | Max auth attempts per window |

### Frontend (`client/.env`)

Defined in [client/.env.example](client/.env.example):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `/api` | Leave blank locally so Vite proxies `/api` to `http://localhost:5000`; in cross-origin production deployments set to the full backend API URL (e.g., `https://api.example.com/api`). |

---

## 12. Running Frontend and Backend

Start the backend and frontend in two separate terminals:

### Terminal 1 — Backend API (`http://localhost:5000`)

```bash
cd server
npm run dev      # Node --watch hot reload (development)
# or: npm start  # Production entry point (src/server.js)
```

Verify API and database connectivity:

```bash
curl http://localhost:5000/api/health
```

Expected response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "opspulse-api",
    "database": "connected",
    "uptimeSeconds": 4,
    "timestamp": "..."
  }
}
```

### Terminal 2 — Frontend UI (`http://localhost:5173`)

```bash
cd client
npm run dev
```

Visit `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:5000` so HTTP-only cookies work seamlessly on localhost.

To build the static production frontend bundle into `client/dist/`:

```bash
# From repo root (installs server & client deps and builds client/dist):
npm run build
npm start
```

### Deploying as One Render Web Service

OpsPulse is pre-configured to deploy frontend and backend together as a single Node.js Web Service on **Render**:

| Render Setting | Value |
| --- | --- |
| **Root Directory** | *(leave blank / repo root)* |
| **Build Command** | `npm run build` |
| **Start Command** | `npm start` |
| **Health Check Path** | `/api/health` |

Set these **Environment Variables** in Render:
- `NODE_ENV=production`
- `MONGODB_URI=<your MongoDB Atlas connection string>`
- `JWT_SECRET=<cryptographically random string >= 32 chars>`
- `COOKIE_SECURE=true`
- `COOKIE_SAME_SITE=lax`
- *(Optional)* `CLIENT_ORIGIN=https://<your-service>.onrender.com` (same-origin requests and `RENDER_EXTERNAL_URL` are automatically permitted)
- Do **not** set `VITE_API_BASE_URL` so the built React app sends relative `/api/*` calls on the same origin.

---

## 13. Testing Instructions and Actual Results

### Commands

```bash
# Backend unit & Supertest integration suites (uses mongodb-memory-server)
cd server
npm test
# Optional coverage report:
npm run test:coverage

# Frontend Vitest + React Testing Library suites
cd client
npm test

# Frontend production build verification
npm run build
```

### Actual Observed Results (Commit `89d458c`)

All suites below were executed after deployment hardening and QA fixes with zero skipped or removed tests:

- **Backend Jest + Supertest (`server/`, `jest --runInBand`, backed by `mongodb-memory-server`):**
  - **Result:** **11 test suites passed, 11 total | 111 tests passed, 111 total** in `13.292 s`
  - **Suites verified:**
    - `tests/integration/renderDeployment.test.js` (deployment build serving, SPA fallback, `/api` unknown-route JSON `404`, reverse-proxy HTTPS cookie flags)
    - `tests/integration/qaEdgeCases.test.js` (`10` tests — concurrent transitions, concurrent incident updates, `413 PAYLOAD_TOO_LARGE`, CORS `403`, cross-user `deploymentId` IDOR check, `pending -> failed -> rolled_back`, deleted-service resolved incident serialization, query escaping/bounds)
    - `tests/integration/dashboard.test.js` (`6` tests — 401 guard, query validation, empty DB, window denominator exclusions, owner-scoped aggregations, 30d/7d date boundary math)
    - `tests/integration/incident.test.js` (`7` tests — auth enforcement, SEV1–SEV4 creation, active dependency delete guard, full 7/8-step timeline retention across reopen, filters/pagination, invalid updates, IDOR isolation)
    - `tests/integration/deployment.test.js` (`10` tests — auth enforcement, pending creation, foreign serviceId IDOR check, strict payload rejection, filtering/pagination, full transition/timestamp flows, reason validation, `409 INVALID_STATE_TRANSITION`)
    - `tests/integration/service.test.js` (`14` tests — auth enforcement, CRUD, owner uniqueness vs cross-owner reuse, URL/field validation, regex-safe search/pagination, IDOR `404` isolation, dependency checks for deployments & active incidents)
    - `tests/integration/auth.test.js` (`16` tests — email normalization, bcrypt hashing, HttpOnly cookie attributes, case-insensitive/concurrent duplicate registration `409`, uniform login `401`, missing/malformed/expired/deleted-user JWT checks, logout cookie clearing, `429` rate limit)
    - `tests/integration/health.test.js` (`5` tests — connected `200`, Helmet headers, JSON `404`, malformed JSON `400`, disconnected DB `503`)
    - `tests/unit/incidentLifecycle.test.js` (`16` tests)
    - `tests/unit/deploymentLifecycle.test.js` (`17` tests)
    - `tests/unit/envCookies.test.js` (`4` tests)

- **Frontend Vitest + React Testing Library (`client/`, `npx vitest run --no-file-parallelism` in `jsdom` with mocked `apiClient`):**
  - **Result:** **7 test files passed (7) | 30 tests passed (30)** in `23.39 s`
  - **Files verified:**
    - `src/tests/DashboardAndUi.test.jsx` (`4` tests — `ErrorBoundary`, `DataTable` loading/error/empty states, `AppLayout` sidebar/logout, dashboard retry & Recharts widgets)
    - `src/tests/Workflows.test.jsx` (`3` tests — service creation, failure-reason validation on deployment transition, chronological timeline update submission)
    - `src/tests/AuthFlow.test.jsx` (`5` tests — Axios `withCredentials`, baseURL resolution, unauthenticated redirect, login Zod + redirect, register `409` conflict, failed-logout resilience redirect)
    - `src/tests/DeploymentsPage.test.jsx` (`4` tests — ledger disclaimer, deployment planning & cache invalidation, details modal & transition, filters/pagination, detail view without duplicate fetches)
    - `src/tests/ServicesPage.test.jsx` (`4` tests — service create Zod/feedback, view-to-edit flow, filters/pagination, `409` single-alert delete error vs clean delete)
    - `src/tests/QaWorkflowEdgeCases.test.jsx` (`7` tests — cold-cache `ServiceDetailPage` preselection in deployment & incident modals, open modal edit preservation across refetches, `/services/null` orphan safety, `/services` error visibility on Deployments/Incidents pages, cross-user query cache purge on login, `ProtectedRoute` retry & `404 NotFoundPage`)
    - `src/tests/IncidentsPage.test.jsx` (`3` tests — incident creation/deployment association without closed-modal fetches, filters/pagination, detail resolution timeline & error retry)

- **Frontend Production Build (`client/`, `npm run build` / `vite build`):**
  - **Result:** Built cleanly in `3.90 s` (`2178` modules transformed; emitted `dist/index.html` `0.51 kB`, `dist/assets/index-DipCrwHF.css` `28.47 kB`, `dist/assets/index-Bv-xwa7u.js` `917.21 kB`).

- **Live Deployment Verification:**
  - **Render Health Probe (`https://opspulse-zvte.onrender.com/api/health`):** Returned `200 OK` (`database: "connected"`).
  - **Local Express + Vite Proxy E2E Probe (`e2e-probe.js` at commit `b58643e` against `mongodb-memory-server`):** Exited `0` (`LIVE_E2E_PROXY_PROBE_PASSED`), exercising HTTP requests through `http://localhost:5173/api` -> Express `:5000` for health, registration/cookies, service CRUD & filtering, deployment transitions & `409` guards, incident updates & resolution, dashboard summary, cross-user `404` IDOR isolation, and logout invalidation.
  - **Testing Boundaries:** Local test suites run against `mongodb-memory-server` when `server/.env` is absent, and automated Playwright/Cypress headless E2E UI specs were not part of the automated suite.

---

## 14. Screenshots and Demonstration Links

### Live Links & Demo Account

| Artifact / Resource | Details |
| --- | --- |
| **Live Frontend (Vercel)** | [https://ops-pulse-bison.vercel.app](https://ops-pulse-bison.vercel.app) |
| **Backend Health Endpoint (Render)** | [https://opspulse-zvte.onrender.com/api/health](https://opspulse-zvte.onrender.com/api/health) |
| **Demo Login Credentials** | Email: `demoaccount@gmail.com` \| Password: `demo123!` |
| **Walkthrough Video (Loom / MP4)** | `_[Add 2–5 min walkthrough video URL here]_` |

---

### Operational Dashboard Walkthrough

#### 1. KPI Summary Cards (`Last 7 / 30 / 90 days` Selector)
Displays real-time owner-scoped MongoDB aggregations for registered services (`operational`, `degraded`, `down`), active incidents (`SEV1`/`SEV2`), active vs. total deployments, and deployment success rate (`succeeded / completed`, counting both `failed` and `rolled_back` runs as unsuccessful).

![Operational Dashboard KPI Cards](docs/screenshots/dashboard-metrics.png)

#### 2. Service Status Breakdown & Deployment Success Chart (`Recharts`)
Visualizes workspace posture with a service status donut breakdown (`Operational`, `Degraded`, `Down`, `Maintenance`) alongside a stacked outcome chart tracking `Succeeded`, `Failed`, and `Rolled Back` deployment attempts over time.

![Service Status Breakdown and Deployment Success Chart](docs/screenshots/dashboard-charts.png)

#### 3. Recent Deployments Overview
Surfaces the latest releases across environments (`staging`, `production`) with version tags, release states (`Pending`, `In Progress`, `Failed`, `Rolled Back`), and relative timestamps.

![Dashboard Recent Deployments Table](docs/screenshots/dashboard-recent-deployments.png)

#### 4. Recent Incident Activity & Severity Distribution
Pairs the latest chronological incident activity feed with the `SEV1–SEV4` breakdown comparing active incidents against historical totals.

![Recent Incident Activity and Incidents by Severity Chart](docs/screenshots/dashboard-incidents-severity.png)

---

### Core Product Modules

#### 5. Services Catalog (`/services`)
Manage registered services with debounced search, environment/status filtering, sorting, team ownership metadata, repository links, and dependency-safe create/view/edit/delete workflows.

![Services Catalog Page](docs/screenshots/services.png)

#### 6. Deployment Lifecycle Ledger (`/deployments`)
Plan releases and enforce valid lifecycle transitions (`Pending -> In Progress -> Succeeded | Failed -> Rolled Back`) with full timestamp history (`Planned`, `Started`, `Completed`, `Rolled back`) and recorded failure/rollback reasons.

![Deployments Lifecycle Ledger](docs/screenshots/deployments.png)

#### 7. Incidents Workspace (`/incidents`)
Track incidents by severity (`SEV1–SEV4`), service/environment, and workflow status (`Open`, `Investigating`, `Mitigated`, `Resolved`) with timeline entry counters and quick status transitions.

![Incidents Workspace Page](docs/screenshots/incidents.png)

#### 8. Incident Detail & Resolution Tracking (`/incidents/:id`)
Displays full incident metadata, linked service/deployment context, inline severity updates, status transition controls, and automatic time-to-resolution tracking (`Started At`, `Resolved At`, `Time to Resolution`).

![Incident Detail and Resolution Overview](docs/screenshots/incident-detail-overview.png)

#### 9. Preserved Chronological Incident Timeline (`/incidents/:id`)
Maintains an append-only audit log of status changes, opening events, and responder notes alongside the timeline update composer so historical context is never overwritten.

![Chronological Incident Timeline and Update Composer](docs/screenshots/incident-detail-timeline.png)

---

## 15. Known Limitations

1. **Service dropdown limit of 50 entries:** `DeploymentsPage`, `IncidentsPage`, `CreateDeploymentModal`, and `CreateIncidentModal` load options via `useServices({ limit: 50 })`, and backend pagination enforces `limit <= 50`. Workspaces with more than 50 services cannot select services beyond page 1 in those selectors.
2. **No multi-document MongoDB transaction on service deletion:** `deleteService` counts dependencies in `deployments` and `incidents` before executing `Service.deleteOne`. Without replica-set multi-document transactions, an interleaved request creating a deployment/incident during deletion can still race at the DB layer.
3. **Stateless JWT logout without token revocation list:** `POST /api/auth/logout` clears the browser HTTP-only cookie (`clearAuthCookie`), but any previously extracted JWT remains valid until `JWT_EXPIRES_IN` expires unless the user document is deleted.
4. **Process-local rate limiting:** `express-rate-limit` uses the default in-memory store on `/api/auth/register` and `/api/auth/login`, so limits are per-process rather than shared across multi-instance deployments, and non-auth routes have no dedicated rate limiter.
5. **Case-sensitive service names & immutable ledger records:** `Service` uses a case-sensitive `(ownerId, name)` unique index (so `Payments-API` and `payments-api` are treated as distinct names). Deployments and incidents intentionally omit `DELETE` routes to preserve operational history, meaning services with deployments cannot be deleted and resolved incidents retain `serviceId: null` (`Deleted service`) if their parent service is deleted.
6. **No live CI/CD execution or external telemetry:** Deployment transitions and incident states are operator-recorded workflow actions rather than live cloud/Kubernetes hooks.
7. **Bundle chunk size & test scope:** `vite build` outputs a single `917.21 kB` client JS chunk (`dist/assets/index-Bv-xwa7u.js`) without route-level `React.lazy` splitting; client tests run in `jsdom` against mocked `apiClient` rather than a full browser E2E runner, and tests run against `mongodb-memory-server` rather than a live Atlas cluster when `server/.env` is absent.

---

## 16. Future Improvements

- **Async searchable service selector:** Replace the `limit: 50` dropdown with server-backed debounced service search (`GET /api/services?q=...`) for large workspaces.
- **Replica-set transactions & soft archival:** Wrap `deleteService` dependency checks in a MongoDB transaction (on Atlas replica sets) or add archive/soft-delete workflows for services, deployments, and resolved incidents.
- **Short-lived access tokens + refresh/revocation store:** Pair short-lived JWT cookies with Redis-backed refresh/revocation lists and Redis-backed `express-rate-limit` storage for horizontal scaling.
- **Route-level code splitting & Playwright E2E:** Lazy-load Recharts/heavy dashboard views (`React.lazy`) to cut initial JS bundle size below 500 kB, and add Playwright end-to-end browser specs against real Express + MongoDB.
- **Webhook / GitHub Actions ingestion:** Optional signed webhook endpoint to record deployment lifecycle events automatically from CI pipelines.

---

## 17. AI-Assisted Development Experience – Code0

During the development of OpsPulse, I used **Code0 (Frigga's VS Code extension)** as an engineering assistant to understand the existing codebase, plan improvements, review database architecture, identify potential issues, and prepare the application for deployment.

I used Code0 to support engineering decisions rather than blindly accepting generated code. I reviewed its findings against the existing implementation and focused on maintainability, data integrity, security, and deployment readiness.

### 1. Repository Exploration and Architecture Mapping

**Objective:** Understand the existing application architecture and the communication between the React frontend, Express backend, and MongoDB database.

**How Code0 helped:**
- Explored the frontend and backend directory structures.
- Identified application entry points, dependencies, routes, controllers, services, and database models.
- Mapped the service creation workflow from the React form through Axios, Express middleware, controllers, and Mongoose.
- Explained how authentication, React Query, and API communication work together.

**Independent verification:** I cross-checked the architecture against the actual application files, including `client/src/App.jsx`, `client/src/lib/apiClient.js`, `server/src/server.js`, `server/src/app.js`, and the backend route and service modules.

**Outcome:** Established a clear understanding of the full-stack architecture and identified the existing reusable components and coding conventions before making further changes.

### 2. Service Management Analysis and Implementation Planning

**Objective:** Evaluate the existing Service Management module and identify improvements without duplicating working functionality.

**How Code0 helped:**
- Analyzed existing service CRUD operations.
- Identified authentication middleware, Zod validation, owner-scoped database queries, and existing frontend components.
- Examined service deletion and its relationship with deployments and incidents.
- Identified a potential concurrency issue between service deletion and the creation of deployments or incidents.
- Prepared a focused improvement plan involving MongoDB transactions and reference integrity.

**Independent verification:** I reviewed the existing service, deployment, and incident workflows and checked how `ownerId` and `serviceId` are used in the database operations.

**Outcome:** Confirmed that the basic Service Management functionality already existed and avoided unnecessary redevelopment. Identified a specific database integrity improvement for further implementation.

### 3. MongoDB Architecture and Security Review

**Objective:** Evaluate database relationships, resource ownership, validation, and potential cross-user data access issues.

**How Code0 helped:**
- Reviewed the relationships between User, Service, Deployment, and Incident collections.
- Examined ownership checks and database query patterns.
- Reviewed existing indexes and validation.
- Identified a historical-reference integrity issue involving resolved incidents.
- Identified a possible race condition between dependency checks and service deletion.
- Suggested additional safeguards for populated references and database queries.

**Independent verification:** I cross-checked the relevant Mongoose models, service-layer database operations, and owner-scoped queries, including the service deletion and deployment/incident creation workflows.

**Outcome:** The review identified database integrity and concurrency improvements while finding no confirmed cross-user access path through the normal API workflows.

### 4. Code Review and Quality Improvement

**Objective:** Review the frontend and backend for maintainability, correctness, security, and potential scalability issues.

**How Code0 helped:**
- Used its review workflow to examine frontend and backend implementation.
- Identified an incident timeline that could grow without a defined limit and eventually encounter MongoDB document-size constraints.
- Identified a potential issue in create modals where service selection could become incorrect when the requested service was outside the first 50 results.
- Highlighted additional integrity and security-hardening considerations.

**Independent verification:** I reviewed the affected incident update handling and service-selection logic to assess the findings and determine the required regression tests.

**Outcome:** Produced a prioritized list of code-quality improvements and identified areas requiring further testing and refinement.

### 5. Production Deployment Readiness Review

**Objective:** Prepare OpsPulse for deployment as a single full-stack application on Render.

**How Code0 helped:**
- Inspected frontend and backend package scripts.
- Reviewed MongoDB and authentication environment variables.
- Checked the existing Axios API configuration.
- Identified that Express did not yet serve the production React build.
- Identified the need for React Router fallback handling and explicit production host binding.
- Reviewed production cookie configuration and CORS requirements.
- Prepared an implementation plan for a single Render Web Service.

**Independent verification:** I checked the backend server entry point, Express configuration, frontend API client, environment configuration, and existing build scripts.

**Outcome:** Produced a deployment-readiness plan covering React static-file serving, API route preservation, production configuration, environment variables, and regression testing.

### Key Takeaway

Code0 helped me understand an existing full-stack codebase, identify engineering risks, and plan focused improvements. I combined these insights with manual code inspection and independent validation rather than treating AI-generated recommendations as automatically correct.
