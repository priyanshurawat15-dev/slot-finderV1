# SaaS Architecture Document: Teacher Free Slot Finder & Classroom Reservation System

This document outlines the architectural transformation of the **Teacher Free Slot Finder** from a single-threaded C++ project into a production-grade, highly scalable SaaS platform.

---

## 1. System Transformation Overview

The goal of this transformation is to replace the local, single-user C++ executable with a secure, multi-tenant SaaS architecture. This modern stack ensures high availability, secure data isolation, role-based authorization, and real-time responsiveness.

### Tech Stack Blueprint
* **Frontend**: React (SPA), TypeScript, TailwindCSS, Shadcn/UI (Radix UI primitives), React Query (data fetching), Zustand (lightweight global state).
* **Backend**: NestJS (Enterprise Node.js framework), TypeScript, Passport.js (JWT & Google OAuth 2.0), class-validator (input validation).
* **Database**: PostgreSQL (Relational DB for ACID compliance).
* **ORM**: Prisma (Type-safe client, declarative schema migrations).
* **Cache & Event Store**: Redis (for active session blacklisting, rate limiting, and undo-transaction stacks).

---

## 2. Core Business Logic Preservation

The SaaS architecture preserves all functional rules from the original project while improving concurrency:

```mermaid
graph TD
    Request[Incoming Booking Request] --> JWTGuard[JWT Auth Guard check user]
    JWTGuard --> DTOValidation[DTO Input validation & serialization]
    DTOValidation --> LockMutex[Redis Distributed Lock room_id + slot]
    LockMutex --> DBCheck1{Teacher busy in regular timetable?}
    DBCheck1 -->|Yes| Fail[Release Lock & Return HTTP 409 Conflict]
    DBCheck1 -->|No| DBCheck2{Room busy in regular timetable?}
    DBCheck2 -->|Yes| Fail
    DBCheck2 -->|No| DBCheck3{Teacher already booked at slot?}
    DBCheck3 -->|Yes| Fail
    DBCheck3 -->|No| DBCheck4{Room already booked at slot?}
    DBCheck4 -->|Yes| Fail
    DBCheck4 -->|No| DBSave[Create Booking & History logs in Transaction]
    DBSave --> RedisStack[Push Booking metadata to User LIFO Stack in Redis]
    RedisStack --> ReleaseLock[Release Distributed Lock]
    ReleaseLock --> Success[Return HTTP 201 Created]
```

### 2.1 Preserving and Enhancing DSA Concepts in SaaS
1. **Stack (LIFO) -> Redis-Backed LIFO Store**:
   - Instead of losing active undo history when a thread closes, the SaaS platform stores each teacher's active booking transactions in a LIFO list in Redis (`LPUSH`/`LPOP` under key `user:undo_stack:<teacher_id>`).
   - Each transaction has a Time-To-Live (TTL) of 30 minutes, allowing users to undo bookings across different client sessions.
2. **Linked List -> Relational Historical Logs**:
   - Chronological room booking history logs are saved in a dedicated `booking_histories` PostgreSQL table. This table maintains a self-referential pointer structure or is indexed by timestamps, keeping logs readable and searchable.
3. **Set (O(1) Check) -> Optimized Database Indexing**:
   - The $O(N \log M)$ set-subtraction logic is offloaded to the database. By utilizing composite indexes on `(day, slot)` and `(date, slot, status)` in PostgreSQL, room queries execute in sub-millisecond times ($O(1)$ database execution plans).
4. **Hash Table -> Fast Session and Config Cache**:
   - JWT tokens replace manual session maps. Valid tokens are parsed on each request, and active sessions are checked against a Redis blocklist in $O(1)$ time.

---

## 3. Monorepo Folder Structure

The project is structured as a type-safe **Turborepo** monorepo to organize backend services, frontend applications, and shared configurations:

```
d:\daa-project-3-main\
├── ARCHITECTURE_DOCUMENT.md      # This comprehensive design document
├── package.json                   # Monorepo workspace configuration
├── turbo.json                     # Monorepo build cache pipelines
│
├── apps/
│   ├── api/                       # --- NESTJS BACKEND API ---
│   │   ├── src/
│   │   │   ├── app.module.ts      # Core Application Module orchestration
│   │   │   ├── main.ts            # NestJS bootstrapping, validation pipes, Swagger
│   │   │   └── modules/
│   │   │       ├── auth/          # JWT, Google OAuth, Local passport strategies
│   │   │       ├── users/         # Teacher/Admin profiles
│   │   │       ├── rooms/         # Classrooms, capacities, and statistics
│   │   │       ├── timetable/     # Weekly timetables and constraints
│   │   │       └── bookings/      # Core booking logic, undo stacks, conflict checks
│   │   ├── test/                  # E2E test suites
│   │   ├── prisma/
│   │   │   ├── schema.prisma      # DB definitions and relations
│   │   │   ├── migrations/        # Automated schema SQL scripts
│   │   │   └── seed.ts            # Base database seed data (Rooms, Schedules)
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── web/                       # --- REACT FRONTEND WEB APP ---
│       ├── public/
│       ├── src/
│       │   ├── main.tsx           # Entry point
│       │   ├── App.tsx            # Global routes, Toast components
│       │   ├── index.css          # TailwindCSS and theme variables
│       │   ├── components/        # Reusable visual primitives (Shadcn/UI)
│       │   │   ├── ui/            # Buttons, dialogs, cards, dropdowns, forms
│       │   │   └── shared/        # Sidebar layouts, global stats dashboard cards
│       │   ├── features/          # Feature-based folders
│       │   │   ├── auth/          # Login page, reset password templates
│       │   │   ├── dashboard/     # Teacher view, dynamic lists
│       │   │   ├── bookings/      # Interactive calendars, booking modals, history logs
│       │   │   └── schedule/      # Timetable matrices
│       │   ├── hooks/             # Custom utility hooks (useAuth, useKeyPress)
│       │   ├── lib/               # Shared libraries (Prisma client, Axios client)
│       │   ├── providers/         # Global wrappers (React Query, Auth provider)
│       │   └── store/             # Zustand global stores (user profile state)
│       ├── package.json
│       ├── tailwind.config.js
│       └── tsconfig.json
│
└── packages/                      # --- SHARED PACKAGES ---
    ├── config/                    # Eslint, Prettier, and Typescript configs
    └── ts-types/                  # Shared Typescript types (DTO schemas, Enums)
```

---

## 4. Backend Module Design (NestJS)

The NestJS backend uses a modular architecture where each domain manages its own controllers, services, database queries, and data transfer validation schemas.

```
                  ┌─────────────────────────────────────────┐
                  │               AppModule                 │
                  └────┬─────────┬─────────┬─────────┬──────┘
                       │         │         │         │
        ┌──────────────▼─┐ ┌─────▼──────┐ ┌▼─────────▼┐ ┌────▼──────────┐
        │   AuthModule   │ │ RoomsModule│ │BookingsMod│ │TimetableModule│
        └────────────────┘ └────────────┘ └───────────┘ └───────────────┘
```

### 4.1 AuthModule
* **Responsibilities**: Handles user registration, local credential sign-in, Google OAuth 2.0 federation, JWT issuance, token rotation, and route authentication checks.
* **Key Components**:
  * `AuthController`: Exposes `/api/auth/login`, `/api/auth/google`, and `/api/auth/refresh` endpoints.
  * `AuthService`: Validates credentials, signs JWT tokens, and manages token rotation.
  * `JwtStrategy`: Validates Bearer authentication headers on protected routes.
  * `GoogleStrategy`: Handles user profile payload parsing from Google authentication callback requests.

### 4.2 RoomsModule
* **Responsibilities**: Manages classroom configurations, lab definitions, capacities, and locations. Computes live occupancy metrics.
* **Key Components**:
  * `RoomsController`: Exposes GET `/api/rooms` and GET `/api/rooms/:id/history` endpoints.
  * `RoomsService`: Directs database reads via Prisma and computes active occupant histories.

### 4.3 TimetableModule
* **Responsibilities**: Manages the baseline weekly schedule (timetables).
* **Key Components**:
  * `TimetableController`: Exposes GET `/api/timetable/teacher/:id` and POST `/api/timetable/import` endpoints.
  * `TimetableService`: Reads weekly class distributions. Supports importing class configurations via CSV/Excel parsers.

### 4.4 BookingsModule
* **Responsibilities**: Processes room reservations, verifies timetable and reservation conflict checks, and manages undo stacks.
* **Key Components**:
  * `BookingsController`: Exposes POST `/api/bookings`, POST `/api/bookings/undo`, and GET `/api/bookings/active` endpoints.
  * `BookingsService`: Coordinates multi-layered conflict queries, handles database transactions, and manages user undo queues in Redis.

---

## 5. Frontend Architecture (React)

The React client is built as an interactive Single Page Application (SPA) styled with **TailwindCSS** and **Shadcn/UI**:

```
 ┌────────────────────────────────────────────────────────┐
 │                      index.html                        │
 └──────────────────────────┬─────────────────────────────┘
                            │
 ┌──────────────────────────▼─────────────────────────────┐
 │                       Providers                        │
 │   ┌──────────────────────┬─────────────────────────┐   │
 │   │  QueryClientProvider │   Zustand AuthProvider  │   │   │
 │   └──────────────────────┴─────────────────────────┘   │
 └──────────────────────────┬─────────────────────────────┘
                            │
 ┌──────────────────────────▼─────────────────────────────┐
 │                     React Router                       │
 │      ┌────────────────────────┬──────────────────┐     │
 │      │ Protected Layout (Auth)│ Public Layout    │     │
 │      └───────────┬────────────┴────────┬─────────┘     │
 └──────────────────┼─────────────────────┼───────────────┘
                    │                     │
      ┌─────────────▼───────────────┐     ├─► Login Page
      │ Dashboard, Rooms Search,    │     │
      │ Weekly Timetables, Profile  │     └─► Forgot Password
      └─────────────────────────────┘
```

### 5.1 Technology Integration Details
* **Routing (React Router v6)**:
  * Uses declarative routing blocks to separate public routes (`/login`, `/forgot-password`) from protected routes (`/dashboard`, `/book-room`).
  * Integrates route guards that redirect unauthenticated traffic to the login screen.
* **Data Flow & Cache (React Query)**:
  * Manages all network requests, server caching, and optimistic UI updates.
  * Queries (e.g. fetching available rooms) are cached in-memory and revalidated on window focus. Mutations (e.g. booking a room) invalidate relevant queries to trigger background updates.
* **Global State Management (Zustand)**:
  * Lightweight global store for managing client-side authentication tokens, user profile metadata, and visual theme choices.
* **Component Library (Shadcn/UI & Radix UI)**:
  * Provides accessible, unstyled UI primitives styled with TailwindCSS utility classes.
  * Key UI components: `Dialog` (for booking validation confirmations), `DropdownMenu` (for room actions), `Toast` (for background action success alerts).

---

## 6. Database Schema Design (Prisma)

Here is the declarative schema blueprint (`schema.prisma`) for **PostgreSQL**, defining relations, cascade delete behaviors, and performance-optimizing indexes:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  TEACHER
  ADMIN
}

enum RoomType {
  CLASSROOM
  LAB
  SEMINAR_HALL
  AUDITORIUM
}

enum DayOfWeek {
  MON
  TUE
  WED
  THU
  FRI
  SAT
}

enum BookingStatus {
  APPROVED
  PENDING
  CANCELLED
}

model User {
  id           String        @id @default(uuid())
  email        String        @unique
  name         String
  passwordHash String?       // Nullable for OAuth accounts
  department   String?
  role         Role          @default(TEACHER)
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  
  // Relations
  timetables   Timetable[]
  bookings     Booking[]

  @@map("users")
}

model Room {
  id        String     @id @default(uuid())
  name      String     @unique
  type      RoomType   @default(CLASSROOM)
  capacity  Int
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  // Relations
  timetables Timetable[]
  bookings   Booking[]

  @@map("rooms")
}

model Timetable {
  id        String    @id @default(uuid())
  roomId    String    @map("room_id")
  teacherId String    @map("teacher_id")
  day       DayOfWeek
  slot      Int       // Value 1 to 10
  subject   String
  section   String

  // Relations
  room      Room      @relation(fields: [roomId], references: [id], onDelete: Cascade)
  teacher   User      @relation(fields: [teacherId], references: [id], onDelete: Cascade)

  @@unique([roomId, day, slot])
  @@unique([teacherId, day, slot])
  @@index([day, slot])
  @@map("timetable")
}

model Booking {
  id        String        @id @default(uuid())
  teacherId String        @map("teacher_id")
  roomId    String        @map("room_id")
  date      String        // Day value matching the timetable day format (e.g. MON)
  slot      Int
  status    BookingStatus @default(APPROVED)
  createdAt DateTime      @default(now())

  // Relations
  teacher   User          @relation(fields: [teacherId], references: [id], onDelete: Cascade)
  room      Room          @relation(fields: [roomId], references: [id], onDelete: Cascade)
  history   BookingHistory[]

  @@unique([roomId, date, slot, status]) // Blocks double room reservations
  @@unique([teacherId, date, slot, status]) // Blocks double teacher reservations
  @@index([date, slot])
  @@map("bookings")
}

model BookingHistory {
  id        String   @id @default(uuid())
  bookingId String   @map("booking_id")
  action    String   // e.g. "CREATED", "UNDONE"
  timestamp DateTime @default(now())

  // Relations
  booking   Booking  @relation(fields: [bookingId], references: [id], onDelete: Cascade)

  @@index([bookingId])
  @@map("booking_history")
}
```

---

## 7. API Architecture & Endpoint Specification

The backend uses a standard RESTful architecture with secure inputs validated via NestJS validation pipes:

### 7.1 Authentication Endpoints
* **`POST /api/auth/login`**:
  * Handles standard email-and-password sign-ins. Returns signed JWT access and refresh tokens.
* **`POST /api/auth/google`**:
  * Callback endpoint for Google OAuth authorization redirect handshakes.
* **`POST /api/auth/refresh`**:
  * Accepts a valid refresh token and issues a new access token.

### 7.2 Core Booking & Availability Endpoints

| HTTP Method | Endpoint | Authorization | Description / Payload | Expected JSON Response |
| :--- | :--- | :--- | :--- | :--- |
| **GET** | `/api/rooms/free` | Bearer JWT | Query available classrooms. <br>Query params: `?day=MON&slot=3` | `{"day":"MON","slot":3,"freeRooms":[{"id":"...","name":"CR 101"}]}` |
| **POST** | `/api/bookings` | Bearer JWT | Submit a classroom reservation request. Checks conflict rules. <br>Payload: `CreateBookingDto` | `{"status":"success","booking":{"id":"...","roomId":"...","slot":3}}` |
| **POST** | `/api/bookings/undo` | Bearer JWT | Roll back the user's most recent reservation. Pops transaction from Redis LIFO stack. | `{"status":"success","message":"Booking successfully undone"}` |
| **GET** | `/api/rooms/:id/history`| Bearer JWT | Retrieve chronological booking history logs for a classroom. | `{"roomId":"...","logs":[{"action":"CREATED","timestamp":"..."}]}` |
| **GET** | `/api/timetable/:id` | Bearer JWT | Retrieve full weekly timetable grid for a specific teacher. | `[{"day":"MON","slot":1,"subject":"DAA","room":"..."}]` |

---

## 8. Authentication & Authorization Flow

The application integrates secure local credentials and Google OAuth 2.0 federation, managed by JWT access and refresh tokens:

### 8.1 JWT Life-Cycle
* **Access Tokens**: Short-lived (15 minutes), passed inside Bearer authorization headers on protected API requests.
* **Refresh Tokens**: Long-lived (7 days), stored inside secure, encrypted `HttpOnly` client-side cookies. Used to silently request new access tokens.

### 8.2 Google OAuth 2.0 Authentication Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Teacher as Web Browser / Teacher
    participant React as React Web Client
    participant Nest as NestJS Backend (Passport)
    participant Google as Google Identity Provider
    participant DB as PostgreSQL Database

    Teacher->>React: Click "Sign in with Google"
    React->>Nest: Redirect to /api/auth/google
    Nest-->>Teacher: Redirect to Google Login Consent Page
    Teacher->>Google: Authenticate & Approve Identity Profile
    Google-->>Nest: Redirect with Authorization Code to /api/auth/google/callback
    Nest->>Google: Exchange Code for Access Token & Profile Payload
    Google-->>Nest: Return Profile (Email, Name, Avatar)
    Nest->>DB: Upsert User Profile Record by Email Address
    DB-->>Nest: Return User Record
    Nest->>Nest: Sign Access Token (JWT) & Refresh Token
    Note over Nest, Teacher: Set HTTP-only Cookie with Refresh Token<br/>Redirect browser back to React Web App with Access Token
    Nest-->>React: Redirect /oauth/callback?token=accessToken
    React->>React: Store accessToken in Zustand memory
    React-->>Teacher: Render Dashboard & Authenticated Panel
```

---

## 9. Cloud SaaS Deployment Architecture

The production environment is built for high availability and secure data separation across multiple containers:

```
                  ┌────────────────────────────────────────┐
                  │          Global Route 53 DNS           │
                  └──────────────────┬─────────────────────┘
                                     │
                  ┌──────────────────▼─────────────────────┐
                  │         Cloudflare CDN & WAF           │
                  └──────┬──────────────────────────┬──────┘
                         │                          │
  ┌──────────────────────▼───────┐          ┌───────▼──────────────────────┐
  │ Static Web Client Bucket     │          │  AWS Application Load Bal.   │
  │ (React Build, CSS, Assets)   │          └───────────────┬──────────────┘
  └──────────────────────────────┘                          │
                                            ┌───────────────▼──────────────┐
                                            │ AWS Elastic Container Service│
                                            │      (ECS Fargate Cluster)   │
                                            │  ┌─────────┐    ┌─────────┐  │
                                            │  │ API-1   │    │ API-2   │  │
                                            │  └────┬────┘    └────┬────┘  │
                                            └───────┼──────────────┼───────┘
                                                    │              │
                                ┌───────────────────▼──────────────▼──────┐
                                │          Redis Multi-AZ Cache           │
                                │   (Undo Stacks, JWT Blacklist, rate)    │
                                └───────────────────┬─────────────────────┘
                                                    │
                                ┌───────────────────▼─────────────────────┐
                                │       Amazon RDS PostgreSQL (Multi-AZ)  │
                                └─────────────────────────────────────────┘
```

### 9.1 Infrastructure Components
1. **Frontend Distribution**: The React application is built as static assets and deployed to **AWS S3** buckets distributed globally via the **CloudFront CDN**, reducing page load times.
2. **Container Orchestration**: The NestJS application is packaged into Docker containers and run as an auto-scaling cluster on **AWS ECS Fargate**, allowing nodes to spin up dynamically as network demand spikes.
3. **High-Availability Database**: PostgreSQL is deployed on **Amazon RDS** in a Multi-AZ (Availability Zone) configuration. An active primary database handles writes, and replica instances process read requests.
4. **Caching & Live Data**: **Amazon ElastiCache (Redis)** is configured with replica standbys, protecting undo stacks and session caches from node crashes.
5. **CI/CD Pipeline**: A continuous deployment pipeline automatically compiles TypeScript assets, runs unit and integration test suites, builds Docker images, and deploys updates to the cloud on every push to main.

---

## 10. Future Enterprise-Level Features

To support expansion into a full-scale commercial B2B platform, the system can integrate these enterprise features:

### 10.1 Multi-Tenant Database Isolation
* Supports three primary tenancy patterns:
  1. **Shared Database, Shared Schema**: Multi-tenancy is enforced using dynamic column filters on all queries (using Prisma middleware filters).
  2. **Shared Database, Isolated Schemas (Recommended)**: Each institution (tenant) has a dedicated PostgreSQL database schema, ensuring secure logical data isolation.
  3. **Isolated Databases**: Enterprise customers can deploy to dedicated database instances to comply with strict regional data sovereignty laws (e.g. GDPR).

```
         ┌────────────────────────────────────────────────────────┐
         │                  Tenant Router Gateway                 │
         └───────────┬────────────────────────────┬───────────────┘
                     │                            │
                     │ (Tenant ID: MIT)           │ (Tenant ID: Stanford)
         ┌───────────▼───────────┐    ┌───────────▼───────────┐
         │ PostgreSQL DB Schema  │    │ PostgreSQL DB Schema  │
         │     "mit_schema"      │    │   "stanford_schema"   │
         └───────────────────────┘    └───────────────────────┘
```

### 10.2 Real-Time Collaboration & WebSockets
* **Live Notifications**: Integrates real-time notifications via **Socket.io** to notify staff immediately when room bookings are canceled or modified.
* **Presence Indicators**: Displays live presence indicators in room search panels to prevent multiple users from attempting to book the same room at the same time.

### 10.3 Single Sign-On (SSO) Federations
* Integrates Enterprise SSO standards (such as **SAML 2.0**, **ADFS**, and **Okta**) to allow institutional staff to log in using their official university credentials.
