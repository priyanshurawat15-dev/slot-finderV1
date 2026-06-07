# SaaS Backend Architecture Specification: NestJS Platform (MVP)

This document specifies the NestJS backend architecture and modular structure for the multi-tenant **Teacher Free Slot Finder** platform. 

It adheres to strict enterprise development standards, focusing on high maintainability, strict input validation, unified error handling, and robust tenant isolation for the SaaS MVP.

---

## 1. Complete Backend Folder Structure

The NestJS project is structured inside `apps/api` using a domain-driven module structure:

```
apps/api/
├── src/
│   ├── app.module.ts              # Core module bootstrapped in main.ts
│   ├── main.ts                    # Application entry point: sets global pipes, prefixes, Swagger
│   │
│   ├── common/                    # --- SHARED INFRASTRUCTURE BLOCK ---
│   │   ├── decorators/
│   │   │   ├── roles.decorator.ts # Sets Role access tags on routes
│   │   │   ├── tenant.decorator.ts# Extracts active tenant ID from request context
│   │   │   └── user.decorator.ts  # Extracts logged-in user profile from request context
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts # Global handler mapping errors to structured JSON
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts  # Verifies JWT access tokens
│   │   │   ├── roles.guard.ts     # Restricts routes by Role (TEACHER, ADMIN)
│   │   │   └── tenant.guard.ts    # Validates active tenant headers (x-tenant-id)
│   │   └── interceptors/
│   │       └── logging.interceptor.ts   # Latency logging and performance audits
│   │
│   ├── prisma/                    # --- DATABASE LAYER ---
│   │   ├── prisma.module.ts       # Global DB module
│   │   └── prisma.service.ts      # Custom Prisma client handle wrapper
│   │
│   └── modules/                   # --- BUSINESS LOGIC MODULES ---
│       ├── auth/
│       │   ├── auth.module.ts
│       │   ├── auth.controller.ts
│       │   ├── auth.service.ts
│       │   ├── dto/
│       │   │   ├── login.dto.ts
│       │   │   └── change-password.dto.ts
│       │   └── strategies/
│       │       ├── jwt.strategy.ts
│       │       └── google.strategy.ts
│       │
│       ├── institutions/          # Tenant onboarding & subdomain checks
│       │   ├── institutions.module.ts
│       │   ├── institutions.controller.ts
│       │   └── institutions.service.ts
│       │
│       ├── users/
│       │   ├── users.module.ts
│       │   ├── users.controller.ts
│       │   └── users.service.ts
│       │
│       ├── rooms/
│       │   ├── rooms.module.ts
│       │   ├── rooms.controller.ts
│       │   └── rooms.service.ts
│       │
│       ├── timetable/
│       │   ├── timetable.module.ts
│       │   ├── timetable.controller.ts
│       │   └── timetable.service.ts
│       │
│       └── bookings/
│           ├── bookings.module.ts
│           ├── bookings.controller.ts
│           ├── bookings.service.ts
│           └── dto/
│               ├── create-booking.dto.ts
│               └── booking-response.dto.ts
│
├── test/                          # Unit & E2E integration test frameworks
├── package.json
└── tsconfig.json
```

---

## 2. Module Specifications (Phase-by-Phase Blueprint)

Each NestJS module operates as a self-contained domain enclosing its controllers, services, DTO validation schemas, and database transactions.

```
       ┌────────────────────────────────────────────────────────┐
       │                       PrismaModule                     │
       └───────────────────────────┬────────────────────────────┘
                                   │ (Globally Exported)
       ┌───────────────────────────▼────────────────────────────┐
       │                       CommonModule                     │
       │     (Global Guards, Filters, Tenant Resolution)        │
       └───────────────────────────┬────────────────────────────┘
                                   │
  ┌───────────────┬────────────────┼───────────────┬────────────────┐
┌─▼──────────┐ ┌──▼─────────┐ ┌────▼───────┐ ┌─────▼──────┐ ┌───────▼────────┐
│ AuthModule │ │UsersModule │ │RoomsModule │ │BookingsMod │ │TimetableModule │
└────────────┘ └────────────┘ └────────────┘ └────────────┘ └────────────────┘
```

### 2.1 PrismaModule (Core Database Integration)
* **Scope**: Custom wrapper enabling database connection handling.
* **PrismaService**: Enforces database-level connection hooks on bootstrapping and handles graceful socket shutdowns:
  ```typescript
  import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
  import { PrismaClient } from '@prisma/client';

  @Injectable()
  export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    async onModuleInit() {
      await this.$connect();
    }
    async onModuleDestroy() {
      await this.$disconnect();
    }
  }
  ```

### 2.2 InstitutionsModule (Multi-Tenancy Engine)
* **Scope**: Tenant administration, subdomain validation, and metadata management.
* **Controllers**:
  * `POST /api/institutions`: Creates a new tenant (Admin privilege).
  * `GET /api/institutions/validate`: Resolves active subdomains (e.g. checks if `"mit"` is registered).
* **Services**: Verifies subdomain existences. Matches inbound tenant scopes with databases.

### 2.3 AuthModule (Authentication & Identity)
* **Scope**: Standard logins, JWT issuance, Google OAuth federated sign-ins, refresh-token rotation, and credential changes.
* **Strategies**:
  * `JwtStrategy`: Extracting and parsing bearer token authorizations.
  * `GoogleStrategy`: Parsing Google callback signatures to populate user profiles.
* **Controllers**:
  * `POST /api/auth/login`: Email/password local authorization. Generates JWT tokens.
  * `GET /api/auth/google`: Initiates Google authentication page redirects.
  * `GET /api/auth/google/callback`: Receives Google tokens and returns signed system JWTs.
  * `POST /api/auth/refresh`: Reissues active access tokens via valid refresh cookies.
* **Services**: Validates user passwords, constructs JWT signatures, and manages refresh session lists in PostgreSQL.

### 2.4 UsersModule (Faculty Management)
* **Scope**: Personal profiles, department associations, and role configurations.
* **Controllers**:
  * `GET /api/users/me`: Gets the active user profile from the token context.
  * `PATCH /api/users/profile`: Updates profile details (department, email, etc.).
* **Services**: Handles database reads/writes for user entities via Prisma.

### 2.5 RoomsModule (Inventory & Selection)
* **Scope**: Seating capacities, facility categories, vacancy lookups, and historical booking logs.
* **Controllers**:
  * `GET /api/rooms`: Lists all rooms registered to the tenant.
  * `GET /api/rooms/free`: Calls the availability engine to fetch unoccupied rooms for a given slot.
  * `GET /api/rooms/:id/history`: Retrieves the room's reservation log.
* **Services**:
  * Executes relational lookups in Prisma, indexing availability queries by filtering against both the weekly schedule (`timetable`) and active `bookings` to return free classrooms.

### 2.6 TimetableModule (Baseline Schedule)
* **Scope**: Weekly timetable schedules and schedule imports.
* **Controllers**:
  * `GET /api/timetable/teacher/:id`: Gets the full weekly timetable grid for a specific teacher.
  * `POST /api/timetable/import`: Administrative route to import repeating schedules via CSV/JSON DTOs.
* **Services**: Resolves scheduling matrices grouped by weekday and slot.

### 2.7 BookingsModule (Dynamic Transactions)
* **Scope**: Classroom reservations, conflict checking, and transaction cancellations (Undo).
* **Controllers**:
  * `POST /api/bookings`: Submits a reservation request. Enforces multi-level conflict resolution.
  * `POST /api/bookings/undo`: Reverts the user's latest booking transaction.
  * `GET /api/bookings/active`: Displays all active approved reservations for today.
* **Services**:
  * Implements the core conflict resolution engine.
  * Ensures that room reservations do not overlap with scheduled timetable classes or other approved bookings.
  * **Database Transaction Security**:
    * Runs check-and-insert logic within an ACID-compliant transaction (`prisma.$transaction`).
    * Appends transactional audits to the history table in the same transaction block, ensuring log accuracy.
    * Implements LIFO undo logic by querying the most recent booking record created by the teacher's ID within a 30-minute time window, deleting it on undo, and recording the cancellation.

---

## 3. Shared Security & Validation Architecture

To ensure SaaS scalability, security and validation are enforced at the framework level:

```
                  [Incoming Request]
                           │
                  ┌────────▼────────┐
                  │   TenantGuard   │ (Validates x-tenant-id header)
                  └────────┬────────┘
                           │
                  ┌────────▼────────┐
                  │  JwtAuthGuard   │ (Verifies Bearer access token)
                  └────────┬────────┘
                           │
                  ┌────────▼────────┐
                  │   RolesGuard    │ (Enforces ADMIN vs TEACHER access)
                  └────────┬────────┘
                           │
                  ┌────────▼────────┐
                  │ ValidationPipe  │ (Validates DTO data schemas)
                  └────────┬────────┘
                           │
                  [Route Controller]
```

### 3.1 Tenant Isolation Guard (`TenantGuard`)
* Enforces tenant sandboxing on every request.
* Reads the custom `x-tenant-id` header (or resolves it from subdomains) and verifies the institution's existence in the database.
* Appends the active institution metadata directly to the Request context (`req.tenant`), allowing services to perform automatic tenant scoping:
  ```typescript
  // Example of automated scope application inside Services
  const rooms = await this.prisma.room.findMany({
    where: { institutionId: tenant.id }
  });
  ```

### 3.2 JWT Verification Guard (`JwtAuthGuard`)
* Standard Passport-based JWT guard protecting all non-public API endpoints.
* Resolves access tokens via Bearer headers, validating signatures and expiration, and binding user records directly to request objects (`req.user`).

### 3.3 Access-Control Guard (`RolesGuard`)
* Enforces role-based permissions (RBAC).
* Annotates controllers or routes using a custom `@Roles(Role.ADMIN)` decorator.
* Evaluates user role claims against metadata boundaries to restrict administrative capabilities:
  ```typescript
  @Roles(Role.ADMIN)
  @Post('import')
  async importTimetable(@Body() dto: ImportTimetableDto) { ... }
  ```

### 3.4 Request Validation Strategy (`ValidationPipe`)
* Binds the NestJS global validation pipe (`ValidationPipe`) using the `class-validator` library.
* Enforces strict object deserialization and blocks unwhitelisted request properties:
  ```typescript
  // main.ts global boot parameters
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,            // Strips out non-whitelisted DTO parameters
    forbidNonWhitelisted: true, // Throws bad-request errors on unexpected fields
    transform: true,            // Automatically transforms inputs to match DTO types
  }));
  ```

---

## 4. Error Handling & Exception Management Strategy

The API maps database-level failures and transaction constraints to structured JSON responses, preventing stack trace leaks:

### 4.1 Global Exception Filter (`HttpExceptionFilter`)
* Catches all unhandled HTTP exceptions, logging the stack trace internally while returning a standardized JSON error envelope to the client:
  ```json
  {
    "statusCode": 409,
    "timestamp": "2026-05-29T13:20:00.000Z",
    "path": "/api/bookings",
    "message": "Room already booked at this slot."
  }
  ```

### 4.2 Database Conflict Handler (Prisma Exception Filter)
* Explicitly intercepts database-level errors thrown by the Prisma client and maps them to clean HTTP responses:
  * **Prisma Error `P2002` (Unique Constraint Violation)**:
    * Map to `HTTP 409 Conflict`.
    * Indicates conflicts such as double-booking rooms or overlapping teacher classes.
  * **Prisma Error `P2003` (Foreign Key Constraint Fail)**:
    * Map to `HTTP 400 Bad Request`.
    * Handles requests with non-existent user IDs or room IDs.
  * **Prisma Error `P2025` (Record to Update/Delete Not Found)**:
    * Map to `HTTP 404 Not Found`.
    * Handles invalid entity ID parameters.
