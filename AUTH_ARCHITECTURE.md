# Phase 3: Identity & Access Management Specification (Auth Architecture)

This document specifies the complete, production-grade **Authentication and Authorization Architecture** for the multi-tenant SaaS MVP. This design integrates secure local credential logins, Google OAuth 2.0 federation, rotating JWT access and refresh tokens, and Role-Based Access Control (RBAC).

---

## 1. AuthModule Architecture & File Layout

The `AuthModule` orchestrates authentication strategies, services, controllers, and token lifecycle management.

```
apps/api/src/modules/auth/
├── auth.module.ts              # Bundles Passport, JWT configurations, controllers, and services
├── auth.controller.ts          # Exposes REST endpoints (login, logout, refresh, oauth callback)
├── auth.service.ts             # Orchestrates password validations, JWT signing, and DB token updates
│
├── dto/
│   ├── login.dto.ts            # Local credential validation schema (class-validator)
│   ├── change-password.dto.ts  # Current vs new credential schema
│   └── reset-password.dto.ts   # Direct admin-initiated or identity password updates
│
└── strategies/
    ├── jwt.strategy.ts         # Passport JWT Bearer validation strategy
    └── google.strategy.ts      # Passport Google OAuth 2.0 credential handshake strategy
```

### Global Auth Infrastructure (Shared)
* **`src/common/guards/`**:
  * `jwt-auth.guard.ts`: Extends Passport JWT validation. Restricts public routing.
  * `roles.guard.ts`: Enforces role-based permissions (TEACHER vs ADMIN).
* **`src/common/decorators/`**:
  * `roles.decorator.ts`: Binds Role claims to routes (`@Roles(Role.ADMIN)`).
  * `user.decorator.ts`: Extracts logged-in user profiles directly to route handlers (`@CurrentUser()`).

---

## 2. API Endpoint Controller Specification

The `AuthController` handles the endpoints shown below. Input bodies are validated before route execution.

| HTTP Method | Route | Auth Guard | Input Schema / DTO | Response Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **POST** | `/api/auth/login` | *Public* | `LoginDto` | Validates credentials. Sets `HttpOnly` refresh cookie. Returns JSON: `{"accessToken": "...", "user": {...}}`. |
| **GET** | `/api/auth/google` | *Public* | *None* | Triggers Passport redirection to the Google OAuth consent landing page. |
| **GET** | `/api/auth/google/callback` | *Public* | Google Auth Code | Handshakes with Google. Identifies/Upserts user. Sets refresh cookie and redirects back to web client with access token query. |
| **POST** | `/api/auth/refresh` | *Public* | Refresh Cookie | Verifies cookie token. Invalidates old refresh session, creates a new one, updates the cookie, and returns a new access token. |
| **POST** | `/api/auth/logout` | JWT Guard | Refresh Cookie | Revokes token in database. Clears `HttpOnly` cookie via `Max-Age=0`. Returns status success. |
| **POST** | `/api/auth/change-password` | JWT Guard | `ChangePasswordDto` | Verifies current credentials, hashes the new password, and commits it to PostgreSQL. |

---

## 3. Strategies & Auth Handlers Design

The platform uses Passport.js strategies to standardize identity resolution:

```
                                  [Web Client Request]
                                           │
                     ┌─────────────────────┴─────────────────────┐
             (Header: Bearer JWT)                       (OAuth Callback)
                     │                                           │
            ┌────────▼────────┐                         ┌────────▼────────┐
            │   JwtStrategy   │                         │ GoogleStrategy  │
            └────────┬────────┘                         └────────┬────────┘
                     │                                           │
                     ├── Extract JWT claim                       ├── Parse Google profile
                     ├── Validate expiration                     ├── Match/Create user in DB
                     └── Fetch user profile                      └── Issue dynamic JWTs
```

### 3.1 JWT Strategy (`JwtStrategy`)
* **Extractor**: Configured to extract access tokens from the `Authorization: Bearer <token>` header.
* **Validation**:
  * The strategy decodes the token signature using the shared `JWT_SECRET`.
  * If valid, it extracts the payload claims (`sub` [user UUID], `email`, `role`, `institutionId`).
  * On success, Passport attaches these validated claims directly to the request object (`req.user`), making them accessible to any downstream guard or controller.

### 3.2 Google OAuth Strategy (`GoogleStrategy`)
* **Redirect Handshake**: Initiates a secure handshake redirecting the browser to Google’s consent servers under the `profile` and `email` scopes.
* **Profile Extraction**:
  * Once the authorization code is validated, Google returns a profile payload.
  * The strategy parses this payload, extracting the `id` (mapped to `googleId`), full `displayName`, and verified `emails[0].value`.
  * It passes these values to the `AuthService` to upsert the user record in PostgreSQL.

---

## 4. Role-Based Authorization Guard

Access control is enforced at the controller level using a combination of custom decorators and guards:

### 4.1 Roles Guard (`RolesGuard`)
* Enforces role policies by comparing route requirements with the user's role:
  1. Reads target route metadata using NestJS `Reflector` to look up role requirements set by the `@Roles()` decorator.
  2. If no roles are required, access is granted.
  3. If roles are required, it compares them against `req.user.role` from the JWT token.
  4. If the user's role is not authorized, the guard throws an immediate `ForbiddenException` (HTTP 403 Forbidden).

```typescript
// Roles Decorator Definition
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);

// Usage in Controllers
@Roles(Role.ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
@Post('rooms')
async createRoom(@Body() dto: CreateRoomDto) { ... }
```

---

## 5. Token Lifecycle: Rotation, Refresh, and Logout Flow

To balance security and usability, the platform employs a sliding-window session strategy featuring rotating refresh tokens:

```mermaid
sequenceDiagram
    autonumber
    actor Browser as Web Browser / Client
    participant API as NestJS AuthController
    participant DB as PostgreSQL (refresh_tokens Table)

    Note over Browser, API: --- ACCESS TOKEN EXPIRATION TRIGGER ---
    Browser->>API: POST /api/auth/refresh (includes Cookie: refresh_token=RT1)
    API->>DB: Query token RT1 (Validate active & not revoked)
    DB-->>API: Token is active, UserId matched
    
    API->>API: Verify RT1 signature against JWT_REFRESH_SECRET
    
    API->>DB: Revoke / delete old token RT1
    API->>API: Sign new access token AT2 & refresh token RT2
    API->>DB: Insert new token RT2 under user_id
    
    Note over API, Browser: Set Cookie: refresh_token=RT2 (HttpOnly, Secure)<br/>Return AT2 in JSON payload
    API-->>Browser: HTTP 200 OK {"accessToken": "AT2"}
    
    Note over Browser, API: --- SECURE LOGOUT FLOW ---
    Browser->>API: POST /api/auth/logout (Authenticated with AT2)
    API->>API: Extract token RT2 from request cookie
    API->>DB: Delete RT2 record from database
    Note over API, Browser: Clear Cookie: refresh_token=; Max-Age=0
    API-->>Browser: HTTP 200 OK {"status": "success"}
```

### 5.1 Refresh Token Mechanics
* **Refresh Token Database Persistence**: Active refresh tokens are saved in the `refresh_tokens` table.
* **Token Rotation (One-Time Use)**:
  * When a refresh request is submitted, the server validates the incoming token and immediately deletes or marks it as revoked.
  * It generates a new refresh token and writes it to the database, ensuring each refresh token can only be used once.
* **Token Reuse Defense**:
  * If a client attempts to submit a deleted or revoked refresh token, the server assumes a session hijack attempt has occurred.
  * It immediately revokes all active refresh sessions for the associated user ID, forcing all connected devices to re-authenticate.

### 5.2 Logout Mechanics
* When a user logs out, the server extracts the active refresh token from the request cookie, deletes the corresponding database record, and responds with a `Set-Cookie` header featuring `Max-Age=0` to clear the cookie from the browser.

---

## 6. Password Security & Cryptographic Hashing

To protect user accounts from database compromises, passwords are encrypted using one-way cryptographic hashing:

* **Cryptographic Standard (Argon2id)**:
  * Passwords are hashed using **Argon2id** (the industry standard winner of the Password Hashing Competition) or **bcrypt** with a minimum work factor of 12.
  * Argon2id provides configurable memory and time parameters, offering robust protection against GPU/ASIC brute-force attacks.
* **Automatic Random Salting**:
  * Every password is encrypted with a unique, cryptographically random salt (16 bytes minimum).
  * This prevents rainbow table lookups and ensures that identical passwords yield completely different hash signatures.
* **Null Hash Signatures**:
  * Users registered through Google OAuth have their `passwordHash` field set to `null`.
  * If an OAuth user attempts to log in using the local password endpoint, the server rejects the request immediately, preventing brute-force attacks on unconfigured password fields.

---

## 7. SaaS Security Best Practices (MVP Checklist)

1. **HttpOnly Cookie Attributes**:
   - Refresh tokens are delivered via cookie headers configured with the following parameters:
     * `HttpOnly`: Prevents client-side scripts from reading the token via `document.cookie` (XSS protection).
     * `Secure`: Forces the browser to send cookies only over encrypted HTTPS connections (disabled for local development).
     * `SameSite=Strict`: Instructs the browser to omit cookies on cross-site requests, providing robust protection against Cross-Site Request Forgery (CSRF) attacks.
2. **Strict JWT Expirations**:
   - Access tokens expire after 15 minutes, limiting the window of opportunity if a token is compromised.
3. **Input Sanitization**:
   - Validation pipes strip out unwhitelisted request fields and enforce type safety, preventing SQL injection and parameter pollution.
4. **Rate Limiting (Throttler)**:
   - Auth endpoints (especially `/api/auth/login` and `/api/auth/change-password`) are protected by a NestJS `ThrottlerGuard` to prevent automated brute-force attacks.
