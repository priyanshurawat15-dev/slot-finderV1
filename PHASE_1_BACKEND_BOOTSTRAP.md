# Phase 1: Bootstrapping & Core Infrastructure Plan (SaaS Backend)

This document outlines the architecture, setup plan, and implementation strategies for **Phase 1** of the NestJS backend transformation. This phase establishes the foundation: configuration management, environment validation, database connection lifecycle management, logging, validation pipes, and unified exception handling.

---

## 1. Environment Configuration Strategy

To prevent runtime crashes and ensure configuration type-safety across different hosting environments (development, staging, production), the application uses the `@nestjs/config` module validated with a declarative schema.

### 1.1 Environment File Schema (`.env.example`)
```bash
# Server Configuration
PORT=8080
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

# PostgreSQL Database Path
DATABASE_URL=postgresql://postgres:postgres123@localhost:5432/freeslot_db?schema=public

# Security & JWT Tokens
JWT_SECRET=super_secret_jwt_key_for_access_tokens_123!
JWT_REFRESH_SECRET=super_secret_jwt_key_for_refresh_tokens_123!
JWT_ACCESS_EXPIRATION=900 # 15 minutes (in seconds)
JWT_REFRESH_EXPIRATION=604800 # 7 days (in seconds)

# Google OAuth 2.0 Credentials
GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret_here
GOOGLE_CALLBACK_URL=http://localhost:8080/api/auth/google/callback
```

### 1.2 Configuration Module Setup Plan
* **Schema Validation**: Uses the `joi` library inside NestJS configuration to validate that all required environment variables are present and of the correct type on startup. If any key is missing or malformed, the application will terminate immediately, preventing silent runtime failures.
* **Declarative Config Mapping**:
  ```typescript
  // configuration.ts - Type-safe object mapping
  export default () => ({
    port: parseInt(process.env.PORT, 10) || 8080,
    database: {
      url: process.env.DATABASE_URL,
    },
    jwt: {
      secret: process.env.JWT_SECRET,
      refreshSecret: process.env.JWT_REFRESH_SECRET,
      accessExpiresIn: parseInt(process.env.JWT_ACCESS_EXPIRATION, 10) || 900,
      refreshExpiresIn: parseInt(process.env.JWT_REFRESH_EXPIRATION, 10) || 604800,
    },
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackUrl: process.env.GOOGLE_CALLBACK_URL,
    }
  });
  ```

---

## 2. Project Bootstrap Structure (`main.ts`)

The application entry point (`main.ts`) orchestrates the global configurations, pipes, guards, filters, and interceptors:

```
                  ┌──────────────────────────────┐
                  │          Bootstrapping       │
                  └──────────────┬───────────────┘
                                 │
                  ┌──────────────▼───────────────┐
                  │    Enable CORS & Security    │
                  └──────────────┬───────────────┘
                                 │
                  ┌──────────────▼───────────────┐
                  │    Set Global Route Prefix   │
                  │            /api              │
                  └──────────────┬───────────────┘
                                 │
                  ┌──────────────▼───────────────┐
                  │     Global ValidationPipe    │
                  └──────────────┬───────────────┘
                                 │
                  ┌──────────────▼───────────────┐
                  │   Global Exception Filters   │
                  │   - HttpExceptionFilter      │
                  │   - PrismaExceptionFilter    │
                  └──────────────┬───────────────┘
                                 │
                  ┌──────────────▼───────────────┐
                  │    Start Server (Port 8080)   │
                  └──────────────────────────────┘
```

### 2.1 Bootstrapping Setup Plan
* **CORS Policy Configuration**: Restricts access to authorized origin subdomains (e.g. dynamic matches on `*.freeslots.com` or `localhost:3000` for development).
* **Global Route Prefix**: Applies a `/api` route prefix to all endpoints.
* **Validation Pipe Binding**: Binds a global `ValidationPipe` with `whitelist: true` and `transform: true` enabled.

---

## 3. Prisma Integration Strategy

The Prisma integration manages safe connection pool lifecycles and handles database connection failures gracefully:

```typescript
// prisma.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Successfully connected to the PostgreSQL database.');
    } catch (error) {
      this.logger.error('Failed to connect to the database on startup:', error.message);
      process.exit(1); // Exit process if database is down on startup
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Gracefully closed PostgreSQL connection.');
  }
}
```

* **PrismaModule Registration**: The `PrismaService` is wrapped in a global `PrismaModule` (`@Global()`) and exported, making database access available across all feature modules without requiring redundant imports.

---

## 4. Request Validation & Input Strategy

The validation pipeline enforces type safety and sanitizes incoming request payloads before they reach controllers.

### 4.1 Global Validation Pipe Parameters
```typescript
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,               // Automatically strips out non-DTO-defined parameters
  forbidNonWhitelisted: true,    // Throws HTTP 400 if unexpected parameters are present
  transform: true,               // Automatically coerces query and parameter types
  transformOptions: {
    enableImplicitConversion: true, // Converts string parameters to target types (e.g. number)
  }
}));
```

---

## 5. Unified Error Handling & Exception Filter Plan

The backend uses a dual exception filter design to catch and format errors, protecting database schema details from client leakage.

```
       [Uncaught Exception Thrown in Controller/Service]
                               │
            ┌──────────────────┴──────────────────┐
            │                                     │
   (Is Prisma Client Error?)             (Is Standard HTTP Error?)
            │                                     │
   ┌────────▼──────────────┐             ┌────────▼──────────────┐
   │ PrismaExceptionFilter │             │ HttpExceptionFilter   │
   │  Maps DB codes:       │             │  Catches NestJS standard│
   │  - P2002 -> 409       │             │  errors (e.g. 401,    │
   │  - P2003 -> 400       │             │  403, 404).           │
   │  - P2025 -> 404       │             └────────┬──────────────┘
   └────────┬──────────────┘                      │
            │                                     │
            └──────────────────┬──────────────────┘
                               │
            ┌──────────────────▼──────────────────┐
            │ Log to Nest Console (Logger)        │
            │ Return Structured Standard JSON     │
            └─────────────────────────────────────┘
```

### 5.1 Prisma Exception Filter Plan (`PrismaExceptionFilter`)
Catches Database Engine errors (`PrismaClientKnownRequestError`) and converts them to standard HTTP exceptions:
* **`P2002` (Unique constraint failed)**:
  * Triggers when trying to reserve an occupied room.
  * Map to `HTTP 409 Conflict`.
* **`P2003` (Foreign key constraint failed)**:
  * Triggers when trying to book a room with an invalid `roomId` or `teacherId`.
  * Map to `HTTP 400 Bad Request`.
* **`P2025` (Record not found)**:
  * Triggers when attempting to delete or update a non-existent database entry.
  * Map to `HTTP 404 Not Found`.

---

## 6. Unified Logging Strategy

The logging strategy ensures system transparency and audits API latencies:

### 6.1 Logger Implementations
* **System Logging**: The built-in NestJS `Logger` prints colored, context-aware logs (e.g. `[PrismaService]`, `[NestApplication]`) to the console, capturing initialization timelines and warning levels.
* **Latency Audit Interceptor (`LoggingInterceptor`)**:
  A global interceptor monitors incoming requests, logs the HTTP method, URL, and client IP, and computes the processing latency in milliseconds upon completion:
  ```typescript
  // Logging Output Format
  [LoggingInterceptor] GET /api/rooms/free - 200 OK - 14ms
  ```
