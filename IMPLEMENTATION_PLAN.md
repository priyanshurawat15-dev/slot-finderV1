# IMPLEMENTATION PLAN
## Teacher Free Slot Finder & Classroom Reservation System — SaaS MVP

> **Document Purpose:** This plan converts all architecture documents into a concrete, phase-by-phase implementation roadmap. It defines exact build order, inter-phase dependencies, risks, and blockers. **No application code is generated here.**

---

## Table of Contents

1. [Project Overview & Context](#1-project-overview--context)
2. [Tech Stack Summary](#2-tech-stack-summary)
3. [Monorepo Structure Reference](#3-monorepo-structure-reference)
4. [Phase Overview (Summary Table)](#4-phase-overview-summary-table)
5. [Phase 0 — Monorepo & Tooling Bootstrap](#phase-0--monorepo--tooling-bootstrap)
6. [Phase 1 — Database & Backend Core Infrastructure](#phase-1--database--backend-core-infrastructure)
7. [Phase 2 — Authentication & Identity (AuthModule)](#phase-2--authentication--identity-authmodule)
8. [Phase 3 — Core Feature Modules (Backend)](#phase-3--core-feature-modules-backend)
9. [Phase 4 — Frontend Foundation & Auth UI](#phase-4--frontend-foundation--auth-ui)
10. [Phase 5 — Frontend Feature Modules](#phase-5--frontend-feature-modules)
11. [Phase 6 — Integration, QA & Seed Data](#phase-6--integration-qa--seed-data)
12. [Phase 7 — Polish, Hardening & MVP Delivery](#phase-7--polish-hardening--mvp-delivery)
13. [Cross-Phase Dependency Graph](#13-cross-phase-dependency-graph)
14. [Risk Register & Blockers](#14-risk-register--blockers)
15. [MVP Scope Boundary](#15-mvp-scope-boundary)
16. [Implementation Checklist](#16-implementation-checklist)

---

## 1. Project Overview & Context

### What We Are Building

The system is a **multi-tenant SaaS platform** that converts the original single-process C++/SQLite classroom booking tool into a production-grade, cloud-deployable web application.

### Transformation Summary

| Dimension | Legacy C++ Version | SaaS Target |
|---|---|---|
| Server | WinSock2 single-threaded | NestJS (Node.js, async I/O) |
| Database | SQLite3 (file-based) | PostgreSQL (ACID, multi-tenant) |
| Auth | Plain-text cookie token | JWT + Google OAuth 2.0 + bcrypt |
| Sessions | In-memory `std::map` | Rotating refresh tokens in PostgreSQL |
| Undo Stack | In-process `std::stack` | DB-backed LIFO (30-min window) |
| Booking History | In-process linked list | `booking_history` PostgreSQL table |
| Frontend | Static HTML + Vanilla JS | React + TypeScript SPA (Vite) |
| Multi-tenancy | None (single institution) | `institutions` table + row-level isolation |

### Core Business Rules Preserved

1. **4-layer conflict check** before any booking is committed (teacher timetable, room timetable, teacher existing booking, room existing booking).
2. **LIFO undo** — teacher can cancel their most recent booking within a 30-minute window.
3. **Free slot algorithm** — set-difference between all rooms and busy rooms (timetable ∪ bookings).
4. **Weekly timetable as master schedule** — dynamic bookings are supplementary and cannot override timetable entries.

---

## 2. Tech Stack Summary

### Backend (`apps/api`)

| Layer | Technology | Version Target |
|---|---|---|
| Framework | NestJS | v10+ |
| Language | TypeScript | v5+ |
| ORM | Prisma | v5+ |
| Database | PostgreSQL | v15+ |
| Cache / LIFO | Redis *(optional MVP)* | v7+ |
| Auth | Passport.js (JWT + Google) | latest |
| Validation | class-validator + class-transformer | latest |
| Password Hashing | bcrypt (or argon2) | latest |
| Logging | NestJS built-in Logger + LoggingInterceptor | — |
| API Docs | Swagger (OpenAPI) | — |
| Config | @nestjs/config + Joi | — |

### Frontend (`apps/web`)

| Layer | Technology | Version Target |
|---|---|---|
| Framework | React + TypeScript | v18+ |
| Build Tool | Vite | v5+ |
| Styling | TailwindCSS + Shadcn/UI | latest |
| Routing | React Router | v6+ |
| Server State | React Query (TanStack) | v5+ |
| Client State | Zustand | v4+ |
| HTTP Client | Axios | latest |
| Forms | react-hook-form + Zod | latest |
| Components | Radix UI (via Shadcn) | — |

### Monorepo

| Tool | Purpose |
|---|---|
| Turborepo | Build pipeline, task caching |
| pnpm workspaces | Package management |
| ESLint + Prettier | Shared lint/format configs |
| Shared `ts-types` package | DTO types shared between apps |

---

## 3. Monorepo Structure Reference

```
daa-project-3-main/
├── package.json               # pnpm workspace root
├── turbo.json                 # Turborepo pipeline config
├── .env.example               # Root env template
│
├── apps/
│   ├── api/                   # NestJS Backend
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── common/        # Guards, Filters, Interceptors, Decorators
│   │   │   ├── prisma/        # PrismaModule + PrismaService
│   │   │   └── modules/
│   │   │       ├── auth/
│   │   │       ├── institutions/
│   │   │       ├── users/
│   │   │       ├── rooms/
│   │   │       ├── timetable/
│   │   │       ├── bookings/
│   │   │       └── dashboard/
│   │   └── prisma/
│   │       ├── schema.prisma  # Already written — use as-is
│   │       ├── migrations/
│   │       └── seed.ts
│   │
│   └── web/                   # React + Vite Frontend
│       └── src/
│           ├── features/      # auth, dashboard, rooms, timetable,
│           │                  # free-slot-finder, bookings, profile
│           ├── components/    # Shadcn/UI shared components
│           ├── layouts/       # AuthLayout, DashboardLayout
│           ├── routes/        # Router config + ProtectedRoute guard
│           ├── store/         # Zustand auth + UI stores
│           └── lib/           # Axios instance config
│
└── packages/
    ├── config/                # Shared ESLint, Prettier, TS configs
    └── ts-types/              # Shared TypeScript types and DTOs
```

> **Note:** The `schema.prisma` file at the repo root is the finalized schema. It must be moved into `apps/api/prisma/schema.prisma` during Phase 0.

---

## 4. Phase Overview (Summary Table)

| Phase | Name | Primary Output | Depends On | Est. Complexity |
|---|---|---|---|---|
| **0** | Monorepo & Tooling Bootstrap | Workspace skeleton, shared configs, env setup | Nothing | Low |
| **1** | Database & Backend Core Infrastructure | Prisma connected to PostgreSQL, PrismaService, global pipes/filters, bootstrap | Phase 0 | Medium |
| **2** | Authentication & Identity | AuthModule: local login, JWT, refresh tokens, Google OAuth, RBAC guards | Phase 1 | High |
| **3** | Core Feature Modules (Backend) | InstitutionsModule, UsersModule, RoomsModule, TimetableModule, BookingsModule, DashboardModule | Phase 2 | High |
| **4** | Frontend Foundation & Auth UI | Vite app, routing, Zustand stores, Axios, Login page functional E2E | Phase 2 (API) |Medium |
| **5** | Frontend Feature Modules | Dashboard, Free Slot Finder, Bookings (with undo), Timetable, Profile pages | Phase 3 (API) + Phase 4 | High |
| **6** | Integration, QA & Seed Data | Seed script, end-to-end smoke tests, API contract validation | Phase 3 + Phase 5 | Medium |
| **7** | Polish, Hardening & MVP Delivery | Rate limiting, error boundaries, skeleton loaders, Swagger docs, final checks | Phase 6 | Low–Medium |

---

## Phase 0 — Monorepo & Tooling Bootstrap

> **Goal:** Create the working monorepo skeleton so every subsequent phase has a stable foundation to build on.

### 0.1 Initialize pnpm Workspace

- Create `package.json` at the root with `"workspaces": ["apps/*", "packages/*"]`.
- Initialize Turborepo (`turbo.json`) with pipelines for `build`, `dev`, `lint`, and `test`.
- Install `turbo` as a dev dependency at the root.

### 0.2 Create App & Package Skeletons

- Scaffold `apps/api` using the NestJS CLI: `nest new api --package-manager pnpm`.
- Scaffold `apps/web` using Vite: `pnpm create vite web --template react-ts`.
- Create `packages/config/` with shared ESLint and Prettier configs.
- Create `packages/ts-types/` with an empty `index.ts` (types will be added incrementally).

### 0.3 Configure TypeScript

- Set `strict: true` in all `tsconfig.json` files.
- Configure path aliases for `apps/api` (e.g., `@common/*`, `@modules/*`).
- Ensure `packages/ts-types` is referenced by both `apps/api` and `apps/web`.

### 0.4 Environment Setup

- Create `.env.example` at the monorepo root with **all** required variables (from `PHASE_1_BACKEND_BOOTSTRAP.md`):
  ```
  PORT, NODE_ENV, FRONTEND_URL
  DATABASE_URL
  JWT_SECRET, JWT_REFRESH_SECRET
  JWT_ACCESS_EXPIRATION, JWT_REFRESH_EXPIRATION
  GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL
  ```
- Create `.env` (gitignored) for local development by copying `.env.example`.
- Provision a local PostgreSQL database (`freeslot_db`).

### 0.5 Move Prisma Schema

- Move the root-level `schema.prisma` into `apps/api/prisma/schema.prisma`.
- Verify the schema compiles: `npx prisma validate`.

### 0.6 Deliverables & Exit Criteria

- [ ] `pnpm dev` in the root starts both `apps/api` and `apps/web` concurrently.
- [ ] `pnpm build` succeeds for both apps.
- [ ] Prisma schema validates without errors.
- [ ] `.env.example` is committed and `.env` is gitignored.

---

## Phase 1 — Database & Backend Core Infrastructure

> **Goal:** Wire PostgreSQL to the NestJS application and build all shared infrastructure (validation, error handling, logging) that every feature module depends on.

**Depends on:** Phase 0 complete (monorepo skeleton, env variables set, PostgreSQL running).

### 1.1 Prisma Integration

**Files:** `apps/api/src/prisma/prisma.module.ts`, `apps/api/src/prisma/prisma.service.ts`

- Implement `PrismaService` extending `PrismaClient` with `OnModuleInit` / `OnModuleDestroy` hooks.
- Add `try/catch` around `$connect()` — exit process (`process.exit(1)`) if DB is unreachable on startup.
- Wrap in `@Global()` `PrismaModule` and export `PrismaService`.
- Register `PrismaModule` in `AppModule`.

### 1.2 Run Initial Migration

- Run `npx prisma migrate dev --name init` to generate the initial migration SQL from `schema.prisma`.
- Verify all 6 tables are created: `institutions`, `users`, `refresh_tokens`, `rooms`, `timetable`, `bookings`, `booking_history`.
- Confirm all unique constraints and composite indexes are applied.

### 1.3 Configuration Module

**Files:** `apps/api/src/config/configuration.ts`, updated `AppModule`

- Install `@nestjs/config` and `joi`.
- Write `configuration.ts` mapping all env variables to typed nested objects (port, database, jwt, google).
- Add Joi validation schema enforcing all required keys on startup.
- Register `ConfigModule.forRoot({ isGlobal: true, ... })` in `AppModule`.

### 1.4 Application Bootstrap (`main.ts`)

**File:** `apps/api/src/main.ts`

Implement in this exact order:
1. `NestFactory.create(AppModule)`
2. `app.enableCors({ origin: FRONTEND_URL, credentials: true })`
3. `app.setGlobalPrefix('api')`
4. `app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }))`
5. `app.useGlobalFilters(new HttpExceptionFilter(), new PrismaExceptionFilter())`
6. `app.useGlobalInterceptors(new LoggingInterceptor())`
7. `app.listen(port)`

### 1.5 Shared Infrastructure (`common/`)

**Directory:** `apps/api/src/common/`

Build these in order (each is a dependency of later modules):

#### 1.5.1 Exception Filters
- **`HttpExceptionFilter`**: Catches all `HttpException` instances. Returns structured JSON: `{ statusCode, timestamp, path, message }`.
- **`PrismaExceptionFilter`**: Catches `PrismaClientKnownRequestError`. Maps:
  - `P2002` → `HTTP 409 Conflict` ("A record with this value already exists.")
  - `P2003` → `HTTP 400 Bad Request` ("Invalid reference ID provided.")
  - `P2025` → `HTTP 404 Not Found` ("Record not found.")

#### 1.5.2 Interceptors
- **`LoggingInterceptor`**: Logs `[METHOD] /path - STATUS - Xms` on every request completion.

#### 1.5.3 Decorators
- **`@CurrentUser()`**: Extracts `req.user` from request context for use in controllers.
- **`@Roles(...roles)`**: Sets role metadata using `SetMetadata('roles', roles)`.
- **`@CurrentTenant()`**: Extracts `req.tenant` from request context.

#### 1.5.4 Guards (stubs — fully implemented in Phase 2)
- **`JwtAuthGuard`**: Stub extending `AuthGuard('jwt')`.
- **`RolesGuard`**: Stub reading `Reflector` metadata and comparing with `req.user.role`.
- **`TenantGuard`**: Reads `x-tenant-id` header, validates institution existence, attaches to `req.tenant`.

### 1.6 Deliverables & Exit Criteria

- [ ] `GET http://localhost:8080/api` returns a structured 404 (not a raw crash).
- [ ] Application fails fast with a clear error message if `DATABASE_URL` is missing.
- [ ] Application fails fast with a clear error message if PostgreSQL is unreachable.
- [ ] All 7 database tables exist in PostgreSQL.
- [ ] `LoggingInterceptor` logs appear in the console on every request.

---

## Phase 2 — Authentication & Identity (AuthModule)

> **Goal:** Implement production-grade authentication — local login with bcrypt, rotating JWT access/refresh tokens, Google OAuth 2.0, and Role-Based Access Control (RBAC).

**Depends on:** Phase 1 complete (PrismaModule, ConfigModule, common infrastructure, guards stubbed).

### 2.1 Install Dependencies

```
pnpm add @nestjs/passport passport passport-local passport-jwt passport-google-oauth20
pnpm add @nestjs/jwt bcrypt
pnpm add -D @types/passport-local @types/passport-jwt @types/passport-google-oauth20 @types/bcrypt
```

### 2.2 InstitutionsModule (Prerequisite for Auth)

**Files:** `apps/api/src/modules/institutions/`

Build this before `AuthModule` because user registration and tenant validation depend on it.

- **`GET /api/institutions/validate?subdomain=X`**: Checks if a subdomain is registered. Returns `{ id, name, subdomain }` or 404.
- **`POST /api/institutions`** (Admin only, no auth required for MVP seed): Creates a new institution.
- **`InstitutionsService`**: `findBySubdomain(subdomain)` — used by `TenantGuard` to resolve institutions.

### 2.3 TenantGuard (Complete Implementation)

**File:** `apps/api/src/common/guards/tenant.guard.ts`

- Reads `x-tenant-id` header from the request.
- Calls `InstitutionsService.findBySubdomain()` to validate.
- On success, attaches institution object to `req.tenant`.
- On failure, throws `UnauthorizedException('Invalid or missing tenant.')`.

> **MVP Simplification:** For MVP, accept `x-tenant-id` as the institution UUID directly (skip subdomain resolution). Subdomain routing can be added in Phase 7.

### 2.4 AuthModule Core

**Directory:** `apps/api/src/modules/auth/`

#### 2.4.1 DTOs (validate first)
- **`LoginDto`**: `email` (string, IsEmail), `password` (string, MinLength 8).
- **`ChangePasswordDto`**: `currentPassword` (string), `newPassword` (string, MinLength 8).

#### 2.4.2 Passport Strategies

**`LocalStrategy`** (email/password):
1. Calls `AuthService.validateUser(email, password, tenantId)`.
2. Queries `users` table by `{ email, institutionId }`.
3. If found, compares `password` against `passwordHash` using `bcrypt.compare()`.
4. If mismatch or not found, throws `UnauthorizedException`.

**`JwtStrategy`** (Bearer token):
1. Extracts token from `Authorization: Bearer <token>` header.
2. Verifies signature against `JWT_SECRET`.
3. Returns payload: `{ sub, email, role, institutionId }`.
4. Attaches to `req.user`.

**`GoogleStrategy`** (OAuth 2.0):
1. Uses `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`.
2. Scopes: `profile`, `email`.
3. On callback, passes `{ googleId, email, name }` to `AuthService.findOrCreateGoogleUser()`.

#### 2.4.3 AuthService Methods (implement in this order)

1. **`validateUser(email, password, tenantId)`** — used by LocalStrategy.
2. **`login(user)`** — generates access + refresh tokens, saves refresh token to DB, sets HttpOnly cookie.
3. **`refresh(refreshToken)`** — validates token in DB, rotates (delete old, insert new), returns new access token.
4. **`logout(refreshToken)`** — deletes refresh token record from DB, instructs client to clear cookie.
5. **`findOrCreateGoogleUser(profile, tenantId)`** — upserts user by `googleId`, returns user.
6. **`changePassword(userId, currentPassword, newPassword)`** — verifies current, hashes new, updates DB.

**Token Mechanics:**
- Access token: signed with `JWT_SECRET`, expires in `JWT_ACCESS_EXPIRATION` seconds (900 = 15 min).
- Refresh token: signed with `JWT_REFRESH_SECRET`, expires in `JWT_REFRESH_EXPIRATION` seconds (604800 = 7 days).
- Refresh token stored in `refresh_tokens` table with `revoked: false` and `expiresAt`.
- **Token rotation:** on `/refresh`, set old token `revoked = true`, issue new token.
- **Reuse detection:** if a revoked token is presented, delete ALL refresh tokens for that user (force re-login on all devices).

#### 2.4.4 AuthController Endpoints

| Method | Route | Guard | Action |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Local strategy validates, returns `{ accessToken, user }`, sets refresh cookie |
| GET | `/api/auth/google` | Public | Redirects to Google consent page |
| GET | `/api/auth/google/callback` | Public | Google callback, sets tokens, redirects to frontend |
| POST | `/api/auth/refresh` | Public | Reads refresh cookie, rotates tokens |
| POST | `/api/auth/logout` | JwtAuthGuard | Revokes refresh token, clears cookie |
| POST | `/api/auth/change-password` | JwtAuthGuard | Verifies + updates password |

### 2.5 Complete RBAC Guards

**`RolesGuard`** (complete implementation):
- Use `Reflector` to read `@Roles()` metadata.
- If no roles defined on route, allow access.
- If roles defined, compare against `req.user.role`.
- Throw `ForbiddenException` if user lacks the required role.

**Usage pattern** (apply at controller level for admin routes):
```typescript
@Roles(Role.ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
```

### 2.6 UsersModule

**Directory:** `apps/api/src/modules/users/`

- **`GET /api/users/me`** (JwtAuthGuard): Returns full user profile from `req.user.sub`.
- **`PATCH /api/users/profile`** (JwtAuthGuard): Updates `name`, `department`.
- **`UsersService.findById(id)`**: Used by JwtStrategy to validate token subjects.

### 2.7 Deliverables & Exit Criteria

- [ ] `POST /api/auth/login` with valid credentials returns `accessToken` in body and sets `HttpOnly` refresh cookie.
- [ ] `POST /api/auth/login` with invalid credentials returns `HTTP 401`.
- [ ] `GET /api/users/me` with valid Bearer token returns the authenticated user profile.
- [ ] `GET /api/users/me` with no token returns `HTTP 401`.
- [ ] `POST /api/auth/refresh` with a valid refresh cookie issues a new access token.
- [ ] `POST /api/auth/logout` clears the refresh cookie.
- [ ] Google OAuth redirect flow works end-to-end in a browser (manual test).
- [ ] A TEACHER cannot access routes decorated with `@Roles(Role.ADMIN)`.

---

## Phase 3 — Core Feature Modules (Backend)

> **Goal:** Implement all business feature modules — Rooms, Timetable, Bookings (with conflict checking + undo), and Dashboard. These are the heart of the application.

**Depends on:** Phase 2 complete (AuthModule, UsersModule, JwtAuthGuard, RolesGuard, TenantGuard all working).

### Build Order Within Phase 3

The modules must be built in dependency order:

```
RoomsModule  →  TimetableModule  →  BookingsModule  →  DashboardModule
```

Rooms must exist before Timetable entries can reference them. Timetable must exist before Bookings can perform conflict checks. Dashboard aggregates from all of the above.

---

### 3.1 RoomsModule

**Directory:** `apps/api/src/modules/rooms/`

#### Endpoints

| Method | Route | Guard | Description |
|---|---|---|---|
| GET | `/api/rooms` | JWT | List all rooms for the tenant |
| GET | `/api/rooms/:id` | JWT | Fetch a specific room |
| GET | `/api/rooms/free` | JWT | Free slot finder — query params: `date` (ISO), `slot` (1-10) |
| GET | `/api/rooms/:id/history` | JWT | Booking history log for a room |
| POST | `/api/rooms` | JWT + ADMIN | Create a new classroom |
| PATCH | `/api/rooms/:id` | JWT + ADMIN | Update room configuration |

#### Free Slot Finding Algorithm (implement in `RoomsService`)

```
Input: bookingDate (Date), slot (number), tenantId (string)

1. Derive dayName from bookingDate → "MON", "TUE", etc.
2. Fetch all rooms for institution: prisma.room.findMany({ where: { institutionId } })
   → Store in Map<roomId, room>
3. Query occupied rooms from timetable:
   prisma.timetable.findMany({ where: { institutionId, day: dayName, slot } })
   → Collect roomIds into Set<busyRoomIds>
4. Query occupied rooms from bookings:
   prisma.booking.findMany({ where: { institutionId, bookingDate: date, slot } })
   → Add roomIds to Set<busyRoomIds>
5. Filter: return rooms where roomId NOT IN busyRoomIds
```

#### DTOs

- **`CreateRoomDto`**: `name` (string, required), `type` (RoomType enum, default CLASSROOM), `capacity` (number, min 1).
- **`FreeRoomsQueryDto`**: `date` (ISO date string, required), `slot` (number, min 1, max 10).

---

### 3.2 TimetableModule

**Directory:** `apps/api/src/modules/timetable/`

#### Endpoints

| Method | Route | Guard | Description |
|---|---|---|---|
| GET | `/api/timetable/teacher/:id` | JWT | Full weekly timetable for a teacher |
| GET | `/api/timetable/today` | JWT | Today's classes for the authenticated teacher |
| POST | `/api/timetable/import` | JWT + ADMIN | Bulk import timetable rows from JSON array |

#### DTOs

- **`CreateTimetableDto`**: `roomId` (UUID), `teacherId` (UUID), `day` (DayOfWeek enum), `slot` (number 1–10), `subject` (string), `section` (string).
- **`ImportTimetableDto`**: `entries` (array of `CreateTimetableDto`).

#### Business Rules

- Import uses `prisma.timetable.createMany()` with `skipDuplicates: false` — if any conflict exists, the **entire import rolls back** (wrap in `prisma.$transaction`).
- Unique constraints `@@unique([roomId, day, slot])` and `@@unique([teacherId, day, slot])` enforce integrity at the DB level.

---

### 3.3 BookingsModule (Critical Path — Highest Complexity)

**Directory:** `apps/api/src/modules/bookings/`

#### Endpoints

| Method | Route | Guard | Description |
|---|---|---|---|
| POST | `/api/bookings` | JWT | Create a booking (runs full conflict check) |
| POST | `/api/bookings/undo` | JWT | Undo the last booking (30-min window) |
| GET | `/api/bookings/active` | JWT | All of the teacher's active (approved) future bookings |
| GET | `/api/bookings/history/:roomId` | JWT | Booking history for a specific room |

#### DTOs

- **`CreateBookingDto`**:
  - `roomId`: UUID string, required.
  - `bookingDate`: ISO 8601 date string (e.g. `"2026-06-02"`), required. Transformed to `Date` by ValidationPipe.
  - `slot`: integer, min 1, max 10, required.

#### Core Booking Flow (implement in `BookingsService`)

**Step 1 — `checkAvailability(roomId, teacherId, date, slot, dayName, tenantId)`**

Four sequential checks, each throwing `ConflictException` on failure:
1. `timetable.findFirst({ where: { roomId, day: dayName, slot, institutionId } })` → room in scheduled class.
2. `timetable.findFirst({ where: { teacherId, day: dayName, slot, institutionId } })` → teacher in scheduled class.
3. `booking.findFirst({ where: { roomId, bookingDate: date, slot, institutionId } })` → room already reserved.
4. `booking.findFirst({ where: { teacherId, bookingDate: date, slot, institutionId } })` → teacher already booked.

**Step 2 — `createBooking(...)` wrapped in `prisma.$transaction`**

Inside the transaction:
1. `tx.booking.create({ data: { institutionId, teacherId, roomId, bookingDate: date, slot, status: 'APPROVED' } })`
2. `tx.bookingHistory.create({ data: { institutionId, roomId, teacherId, action: 'CREATED', details: '...' } })`

**Step 3 — Undo Flow (`undoLastBooking`)**

```
1. Compute timeLimit = now - 30 minutes
2. prisma.booking.findFirst({
     where: { teacherId, institutionId, createdAt: { gte: timeLimit } },
     orderBy: { createdAt: 'desc' }
   })
3. If not found → throw BadRequestException('No eligible booking to undo.')
4. prisma.$transaction([
     tx.booking.delete({ where: { id: lastBooking.id } }),
     tx.bookingHistory.create({ ..., action: 'UNDONE', details: '...' })
   ])
```

> **Note on Redis LIFO Stack:** The architecture documents reference a Redis-backed undo stack. For the **MVP**, the database-backed 30-minute window approach (implemented above) is sufficient and avoids a Redis dependency. Redis can be added in Phase 7 if needed.

---

### 3.4 DashboardModule

**Directory:** `apps/api/src/modules/dashboard/`

#### Endpoints

| Method | Route | Guard | Description |
|---|---|---|---|
| GET | `/api/dashboard/teacher` | JWT | Aggregated stats + today's classes + upcoming bookings |

#### Response Shape

```typescript
{
  stats: {
    classesToday: number,       // Count of timetable rows for today's day
    activeBookings: number,     // Count of future approved bookings by this teacher
    vacantRoomsNow: number,     // Count of free rooms at the current slot
  },
  todaysClasses: TimetableEntry[],
  upcomingBookings: BookingEntry[],
}
```

#### Implementation

- Derive `today` as `DayOfWeek` from the current date.
- Derive `currentSlot` from the current time (map hour → slot 1–10 using a helper).
- Run all three aggregation queries in parallel using `Promise.all([...])`.

---

### 3.5 Phase 3 Deliverables & Exit Criteria

- [ ] `GET /api/rooms` returns all rooms for the tenant.
- [ ] `GET /api/rooms/free?date=2026-06-02&slot=3` returns correct free rooms (exclude timetable + booked).
- [ ] `POST /api/bookings` succeeds when the room and teacher are free.
- [ ] `POST /api/bookings` returns `HTTP 409` when a conflict exists.
- [ ] `POST /api/bookings/undo` deletes the most recent booking and logs `UNDONE` in history.
- [ ] `POST /api/bookings/undo` returns `HTTP 400` when no recent booking exists.
- [ ] `GET /api/timetable/teacher/:id` returns the sorted weekly grid.
- [ ] `GET /api/dashboard/teacher` returns all three stats sections correctly.
- [ ] Booking history appears in `booking_history` table after each booking and undo action.

---

## Phase 4 — Frontend Foundation & Auth UI

> **Goal:** Create the React + Vite frontend skeleton, configure routing and global state, and deliver a fully functional login flow connected to the Phase 2 backend.

**Depends on:** Phase 0 (app scaffold), Phase 2 backend (auth endpoints live).

### 4.1 Vite + TailwindCSS + Shadcn Setup

- Install TailwindCSS and configure `tailwind.config.ts` with `content` paths.
- Initialize Shadcn/UI: `npx shadcn-ui@latest init`.
- Install required Shadcn components: `Button`, `Input`, `Card`, `Form`, `Toast`, `Dialog`, `Skeleton`, `DropdownMenu`.
- Set up global CSS variables for dark mode theme in `src/index.css`.

### 4.2 Axios Instance

**File:** `apps/web/src/lib/axios.ts`

- Base URL: `import.meta.env.VITE_API_URL` (e.g. `http://localhost:8080/api`).
- **Request interceptor:** Attach `Authorization: Bearer <accessToken>` from Zustand auth store.
- **Request interceptor:** Attach `x-tenant-id` header from Zustand auth store (institution ID).
- **Response interceptor:** On `401`, attempt silent token refresh via `POST /api/auth/refresh`. On refresh failure, logout and redirect to `/login`.

### 4.3 Zustand Stores

**File:** `apps/web/src/store/authStore.ts`

```typescript
interface AuthState {
  accessToken: string | null;
  user: UserProfile | null;
  institutionId: string | null;
  isAuthenticated: boolean;
  setAuth: (token: string, user: UserProfile, institutionId: string) => void;
  clearAuth: () => void;
}
```

**File:** `apps/web/src/store/uiStore.ts`

```typescript
interface UIState {
  sidebarOpen: boolean;
  theme: 'light' | 'dark';
  toggleSidebar: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
}
```

### 4.4 React Query Setup

**File:** `apps/web/src/providers/QueryProvider.tsx`

- Wrap app in `QueryClientProvider`.
- Configure global `QueryClient` with `staleTime: 1000 * 60` (1 minute), `retry: 1`.

### 4.5 React Router Configuration

**File:** `apps/web/src/routes/`

Define route tree:

```
/ → redirect to /dashboard if authenticated, else /login
/login               → LoginPage (public)
/dashboard           → DashboardPage (protected)
/rooms               → RoomsPage (protected)
/free-slot-finder    → FreeSlotFinderPage (protected)
/timetable           → TimetablePage (protected)
/bookings            → BookingsPage (protected)
/profile             → ProfilePage (protected)
```

**`ProtectedRoute` component:** Reads `isAuthenticated` from Zustand. If false, redirect to `/login`.

### 4.6 Layouts

**`AuthLayout`:** Centered form card, background gradient, logo.

**`DashboardLayout`:**
- **Sidebar:** Links to all 6 protected routes with icons (Lucide React).
- **Topbar:** User avatar, name, logout button.
- **Content:** `<Outlet />` from React Router.

### 4.7 Auth Feature Module

**Directory:** `apps/web/src/features/auth/`

- **`LoginPage`:** Email + password form, validated by Zod + react-hook-form. Calls `POST /api/auth/login`. On success, saves token + user to Zustand store, redirects to `/dashboard`.
- **`useLogin` hook:** `useMutation` wrapping the login API call.
- **Token persistence on reload:** On app mount, call `GET /api/users/me` (using existing cookie) to restore auth state.

### 4.8 Deliverables & Exit Criteria

- [ ] `/login` renders a styled form.
- [ ] Submitting valid credentials redirects to `/dashboard`.
- [ ] Submitting invalid credentials shows an inline error toast.
- [ ] Navigating to `/dashboard` while unauthenticated redirects to `/login`.
- [ ] Refreshing the page while authenticated restores the session (persisted via cookie + `/api/users/me` check).
- [ ] Clicking logout clears auth state and redirects to `/login`.
- [ ] Sidebar navigation is functional between all protected routes.

---

## Phase 5 — Frontend Feature Modules

> **Goal:** Implement all user-facing feature pages connected to the live backend.

**Depends on:** Phase 3 (all backend APIs live), Phase 4 (frontend skeleton + auth working).

### Build Order Within Phase 5

```
DashboardPage → FreeSlotFinderPage → BookingsPage → TimetablePage → ProfilePage → RoomsPage
```

Start with Dashboard (highest visibility, proves integration works end-to-end), then the core booking flow.

---

### 5.1 Dashboard Feature

**Directory:** `apps/web/src/features/dashboard/`

**`DashboardPage`:**
- Calls `GET /api/dashboard/teacher`.
- Renders three stats cards: Classes Today, Active Bookings, Vacant Rooms Now.
- Renders "Today's Schedule" list (sorted by slot).
- Renders "Upcoming Reservations" list.
- Show `Skeleton` components while `isLoading` is true.

---

### 5.2 Free Slot Finder Feature

**Directory:** `apps/web/src/features/free-slot-finder/`

**`FreeSlotFinderPage`:**
- Date picker (default: today) + Slot selector (dropdown 1–10).
- "Find Free Rooms" button triggers `GET /api/rooms/free?date=X&slot=Y`.
- Results rendered as a responsive grid of `RoomCard` components showing name, type, capacity.
- Empty state message: "No free rooms found for this slot."
- Loading skeleton while query is in flight.

---

### 5.3 Bookings Feature

**Directory:** `apps/web/src/features/bookings/`

**`BookingsPage`:**
- Lists the teacher's active bookings (`GET /api/bookings/active`).
- **"Book a Room" flow:**
  - Opens a `Dialog` modal.
  - Form fields: Room selector (dropdown from `GET /api/rooms`), Date picker, Slot selector.
  - Submit calls `POST /api/bookings`.
  - On success: toast notification, query invalidation refreshes the booking list.
  - On `409 Conflict`: display the conflict reason from the API error message.
- **"Undo Last Booking" button:**
  - Calls `POST /api/bookings/undo`.
  - On success: toast notification, refreshes booking list.
  - On `400` (nothing to undo): toast warning.
- **Room History tab:**
  - Room selector dropdown.
  - Calls `GET /api/rooms/:id/history`.
  - Renders chronological log entries (action + details + timestamp).

---

### 5.4 Timetable Feature

**Directory:** `apps/web/src/features/timetable/`

**`TimetablePage`:**
- Teacher selector (authenticated user is pre-selected).
- Calls `GET /api/timetable/teacher/:id`.
- Renders a 6-column (MON–SAT) × 10-row (slots 1–10) matrix grid.
- Occupied slots: colored card with subject + room + section.
- Free slots: muted empty cell.

---

### 5.5 Profile Feature

**Directory:** `apps/web/src/features/profile/`

**`ProfilePage`:**
- Displays current user info: name, email, department, role.
- **Edit profile form:** `PATCH /api/users/profile` for name and department.
- **Change password form:** `POST /api/auth/change-password`. Uses Zod validation (min 8 chars, confirm match).

---

### 5.6 Rooms Feature (Admin View)

**Directory:** `apps/web/src/features/rooms/`

**`RoomsPage`:**
- Lists all rooms (`GET /api/rooms`).
- Shows name, type, capacity for each room.
- **Admin-only:** "Add Room" button (hidden for TEACHER role) triggers create room flow.

---

### 5.7 Phase 5 Deliverables & Exit Criteria

- [ ] Dashboard displays correct stats from the live API.
- [ ] Free Slot Finder returns correct available rooms for a given date and slot.
- [ ] Booking a free room succeeds and appears in the active bookings list.
- [ ] Booking a conflicting slot displays a `HTTP 409` error message.
- [ ] Undo button removes the most recent booking.
- [ ] Timetable matrix renders all days and slots correctly.
- [ ] Profile page displays user info and allows password change.
- [ ] All loading states show skeleton components.
- [ ] All API errors display toast notifications.

---

## Phase 6 — Integration, QA & Seed Data

> **Goal:** Validate the complete system end-to-end with realistic data. Fix integration gaps discovered during testing.

**Depends on:** Phase 3 (all backend APIs) + Phase 5 (all frontend pages).

### 6.1 Database Seed Script

**File:** `apps/api/prisma/seed.ts`

Seed the following data in order (respecting FK constraints):

1. **Institution:** 1 institution (e.g. `{ name: "Demo University", subdomain: "demo" }`).
2. **Rooms:** 10 rooms across types — `CR 101`, `CR 102`, `LAB 1`, `LAB 2`, `SEMINAR HALL 1`, etc.
3. **Users:** 5 teachers with hashed passwords (use bcrypt with 12 rounds), 1 admin user.
4. **Timetable:** ~30 timetable entries spread across MON–FRI, slots 1–8, covering all teachers and rooms realistically.

Register the seed script in `package.json`: `"prisma": { "seed": "ts-node prisma/seed.ts" }`.

Run with: `npx prisma db seed`.

### 6.2 API Contract Validation

For each backend endpoint, validate:
- Correct HTTP status codes for success, conflict, unauthorized, not found.
- Response JSON shape matches what the frontend expects.
- ValidationPipe rejects malformed bodies (missing fields, wrong types).
- `x-tenant-id` header is enforced on all protected routes.

**Tools:** Use a REST client (Insomnia/Postman) or write NestJS E2E tests in `apps/api/test/`.

### 6.3 End-to-End Smoke Test Scenarios

Manually walk through these scenarios with seeded data:

| # | Scenario | Expected Result |
|---|---|---|
| 1 | Login with seeded teacher credentials | Redirect to dashboard with correct stats |
| 2 | Find free rooms for today/slot 1 | Returns rooms not in timetable |
| 3 | Book a free room | Success toast, booking appears in list |
| 4 | Book the same room again | 409 Conflict error message |
| 5 | Undo the last booking | Booking disappears, undo log written |
| 6 | Undo again (no recent booking) | 400 warning toast |
| 7 | View weekly timetable for a teacher | Full matrix renders correctly |
| 8 | Google OAuth login | Successfully authenticates, lands on dashboard |
| 9 | Change password | New password works on next login |
| 10 | Access protected route without token | Redirect to login |

### 6.4 Deliverables & Exit Criteria

- [ ] Seed script runs without errors on a fresh database.
- [ ] All 10 smoke test scenarios pass.
- [ ] No console errors on the frontend during normal use.
- [ ] All API error responses follow the standard JSON shape.

---

## Phase 7 — Polish, Hardening & MVP Delivery

> **Goal:** Harden the application with security measures, UX polish, and developer documentation before final delivery.

**Depends on:** Phase 6 (all smoke tests passing).

### 7.1 Rate Limiting

- Install `@nestjs/throttler`.
- Apply globally at the `AppModule` level: e.g. `10 requests per second per IP`.
- Apply stricter limits to auth endpoints (`/api/auth/login`, `/api/auth/change-password`): e.g. `5 requests per minute`.

### 7.2 Swagger / OpenAPI Documentation

- Install `@nestjs/swagger`.
- Decorate all controllers and DTOs with `@ApiTags`, `@ApiOperation`, `@ApiResponse`, `@ApiBearerAuth`.
- Enable Swagger UI at `/api/docs`.

### 7.3 Frontend UX Hardening

- Add global React `ErrorBoundary` wrapping `<App />`.
- Ensure all buttons show spinner icons during pending mutations (`isPending` from React Query).
- Verify all skeleton loaders match the layout of the real content.
- Add empty state messages to all list views.
- Ensure responsive layout works on tablet and mobile screen sizes.

### 7.4 Security Checklist

- [ ] All passwords are hashed with bcrypt (rounds ≥ 12). No plain-text passwords in DB.
- [ ] JWT secrets are non-trivial (not the `.env.example` defaults) in all environments.
- [ ] Refresh cookies have `HttpOnly`, `Secure` (production), `SameSite=Strict` attributes.
- [ ] All PATCH/POST routes validate and strip unexpected fields (`whitelist: true` in ValidationPipe).
- [ ] `x-tenant-id` is validated on every protected request.
- [ ] Rate limiting is active on auth endpoints.
- [ ] Prisma exception filter prevents raw DB errors from leaking to clients.

### 7.5 Environment & Deployment Prep

- [ ] `.env.example` is accurate and complete.
- [ ] `README.md` updated with: local setup steps, env variable descriptions, seeding instructions, and dev server commands.
- [ ] Turborepo `dev` pipeline confirmed working (`pnpm dev` starts both apps).
- [ ] Production build verified: `pnpm build` succeeds for both `apps/api` and `apps/web`.

### 7.6 Deliverables & Exit Criteria

- [ ] Swagger UI loads at `http://localhost:8080/api/docs`.
- [ ] Brute-force login attempts are rate-limited.
- [ ] The frontend handles API downtime gracefully (error boundary shown, not a blank white screen).
- [ ] `README.md` allows a new developer to set up the project from scratch.

---

## 13. Cross-Phase Dependency Graph

```
Phase 0 (Monorepo & Tooling)
    │
    ├──► Phase 1 (DB & Backend Core)
    │         │
    │         └──► Phase 2 (Auth & Identity)
    │                   │
    │                   ├──► Phase 3 (Feature Modules — Backend)
    │                   │         │
    │                   │         └──► Phase 6 (Integration & QA)
    │                   │                   │
    │                   └──► Phase 4 (Frontend Foundation & Auth)   └──► Phase 7 (Polish & MVP)
    │                             │
    │                             └──► Phase 5 (Frontend Features)
    │                                       │
    │                                       └──► Phase 6 (Integration & QA)
```

**Critical Path:** `Phase 0 → Phase 1 → Phase 2 → Phase 3 → Phase 6 → Phase 7`

**Parallel Work Opportunities:**
- Phase 4 can begin as soon as Phase 2 auth endpoints are live (even if Phase 3 is incomplete).
- Phase 5 pages can be built in parallel with Phase 3 modules using mock/stub API responses.
- Frontend and backend developers can work concurrently after Phase 2 is complete.

---

## 14. Risk Register & Blockers

### High-Priority Risks

| Risk ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| **R-01** | PostgreSQL not available locally (setup friction) | Medium | **High** | Document exact setup steps in README. Use Docker Compose as an alternative: `docker run -p 5432:5432 -e POSTGRES_DB=freeslot_db postgres:15`. |
| **R-02** | Google OAuth credentials not configured | Medium | **High** | Make Google OAuth **optional for MVP**. Implement local login first. Gate the Google login button behind an env flag (`VITE_GOOGLE_AUTH_ENABLED`). |
| **R-03** | Prisma migration conflicts when schema changes | Medium | **High** | Never edit existing migrations. Always create a new `prisma migrate dev` migration. Use `--create-only` flag to preview before applying. |
| **R-04** | Booking conflict race condition (two users simultaneously) | Low | **Medium** | PostgreSQL unique constraints `@@unique([roomId, bookingDate, slot])` provide DB-level atomicity. Prisma's `P2002` exception is caught and returned as `HTTP 409`. No additional Redis lock needed for MVP. |
| **R-05** | CORS misconfiguration blocking frontend → backend requests | Medium | **Medium** | Test CORS immediately after Phase 4.2 (Axios setup). Ensure `credentials: true` is set in both NestJS CORS config and Axios. |
| **R-06** | Refresh token rotation breaking mobile/multi-tab sessions | Low | **Medium** | The reuse-detection approach (revoke all tokens on reuse) is aggressive. For MVP, disable reuse detection — simply rotate the token. Add detection in Phase 7. |
| **R-07** | Timetable import failing silently for large CSVs | Low | **Medium** | For MVP, only implement JSON import. CSV parsing is a Phase 7+ feature. |
| **R-08** | Frontend bundle size too large (Shadcn/UI) | Low | **Low** | Shadcn components are tree-shaken. Only import components actually used. |

### Known Technical Debt (Deferred Post-MVP)

| Item | Deferred To |
|---|---|
| Redis-backed LIFO undo stack (persists across server restarts) | Post-MVP |
| CSV timetable import | Post-MVP |
| Multi-tenant subdomain routing (nginx/gateway-level) | Post-MVP |
| WebSocket real-time room availability updates | Post-MVP |
| Full E2E test suite (Playwright or Cypress) | Post-MVP |
| Docker Compose for local development | Post-MVP (recommended earlier if team grows) |
| Multi-AZ cloud deployment (AWS ECS + RDS) | Production release |
| SSO / SAML 2.0 / ADFS integration | Enterprise tier |

---

## 15. MVP Scope Boundary

### IN SCOPE (MVP)

| Category | Feature |
|---|---|
| Auth | Local email/password login + Google OAuth (if credentials configured) |
| Auth | JWT access + refresh token rotation |
| Auth | Role-based access control (TEACHER vs ADMIN) |
| Auth | Change password |
| Rooms | List all rooms, view details |
| Rooms | Free slot finder (by date + slot) |
| Rooms | Booking history log |
| Timetable | View teacher's weekly timetable |
| Timetable | JSON import (Admin) |
| Bookings | Create a booking (with full conflict checking) |
| Bookings | LIFO undo (30-minute window, DB-backed) |
| Bookings | View active bookings |
| Dashboard | Today's stats (classes, bookings, vacant rooms) |
| Dashboard | Today's class schedule |
| Dashboard | Upcoming reservations |
| Multi-tenancy | Single institution per deployment (tenant ID in header) |
| Frontend | Full React SPA with all 6 pages |
| Frontend | Dark mode theme, responsive layout |

### OUT OF SCOPE (MVP)

| Category | Feature |
|---|---|
| Multi-tenancy | Multiple institutions sharing one deployment (subdomain routing) |
| Auth | SSO / SAML / ADFS |
| Bookings | Booking approval workflow (pending → approved) |
| Bookings | Admin cancellation of other users' bookings |
| Notifications | Real-time WebSocket room availability |
| Notifications | Email notifications for bookings |
| Timetable | CSV file import |
| Reporting | Export bookings to PDF/CSV |
| Mobile | Native mobile app |
| Infrastructure | Docker Compose / Cloud deployment |

---

## 16. Implementation Checklist

Use this as a running progress tracker:

### Phase 0
- [ ] pnpm workspace initialized
- [ ] Turborepo configured
- [ ] `apps/api` NestJS skeleton created
- [ ] `apps/web` Vite + React + TypeScript skeleton created
- [ ] `packages/config` and `packages/ts-types` created
- [ ] `.env.example` committed
- [ ] `schema.prisma` moved to `apps/api/prisma/`
- [ ] Prisma schema validates

### Phase 1
- [ ] PrismaService implemented
- [ ] PrismaModule registered globally
- [ ] Initial migration run — all 7 tables created
- [ ] ConfigModule with Joi validation configured
- [ ] `main.ts` bootstrapped with all global pipes, filters, interceptors
- [ ] HttpExceptionFilter implemented
- [ ] PrismaExceptionFilter implemented
- [ ] LoggingInterceptor implemented
- [ ] `@CurrentUser`, `@Roles`, `@CurrentTenant` decorators implemented
- [ ] Guard stubs created

### Phase 2
- [ ] InstitutionsModule with validate endpoint
- [ ] TenantGuard complete
- [ ] bcrypt installed
- [ ] LoginDto, ChangePasswordDto implemented
- [ ] LocalStrategy implemented
- [ ] JwtStrategy implemented
- [ ] GoogleStrategy implemented
- [ ] AuthService: validateUser, login, refresh, logout, changePassword
- [ ] AuthController with all 6 endpoints
- [ ] Refresh token rotation working
- [ ] RolesGuard complete
- [ ] JwtAuthGuard complete
- [ ] UsersModule (GET /me, PATCH /profile)

### Phase 3
- [ ] RoomsModule: all endpoints including free slot finder
- [ ] TimetableModule: teacher schedule + import
- [ ] BookingsModule: create, undo, active list, history
- [ ] DashboardModule: aggregated stats endpoint
- [ ] All 4-layer conflict checks working
- [ ] BookingHistory written on create and undo

### Phase 4
- [ ] TailwindCSS + Shadcn initialized
- [ ] Axios instance with interceptors
- [ ] Zustand authStore and uiStore
- [ ] React Query QueryClientProvider
- [ ] React Router with all 7 routes defined
- [ ] ProtectedRoute guard working
- [ ] AuthLayout and DashboardLayout implemented
- [ ] LoginPage functional and connected to backend
- [ ] Session restore on page reload working

### Phase 5
- [ ] DashboardPage with stats + schedule
- [ ] FreeSlotFinderPage with live results
- [ ] BookingsPage: list + create modal + undo
- [ ] TimetablePage: weekly matrix
- [ ] ProfilePage: view + edit + change password
- [ ] RoomsPage: list (+ admin create)
- [ ] All pages show skeleton loaders
- [ ] All API errors show toast notifications

### Phase 6
- [ ] Seed script written and runs successfully
- [ ] All 10 smoke test scenarios pass
- [ ] API contract validated for all endpoints
- [ ] No console errors during normal use

### Phase 7
- [ ] Rate limiting on all auth endpoints
- [ ] Swagger UI at `/api/docs`
- [ ] React ErrorBoundary added
- [ ] All mutation buttons show pending spinners
- [ ] Security checklist all green
- [ ] README.md updated
- [ ] Production build verified

---

*Last updated: 2026-05-30 | Source documents: PROJECT_DOCUMENTATION.md, SOFTWARE_REQUIREMENTS_SPECIFICATION.md, ARCHITECTURE_DOCUMENT.md, DATABASE_DESIGN.md, BACKEND_ARCHITECTURE.md, PHASE_1_BACKEND_BOOTSTRAP.md, AUTH_ARCHITECTURE.md, FEATURE_MODULES_ARCHITECTURE.md, FRONTEND_ARCHITECTURE.md, schema.prisma*
