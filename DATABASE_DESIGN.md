# SaaS Database Design: Multi-Tenant & Scalable Classroom Reservation System

This document outlines the improved, production-ready **PostgreSQL Relational Database Design** and the corresponding **Prisma Schema** optimized for a scalable **B2B Multi-Tenant SaaS** environment.

---

## 1. Multi-Tenant Architectural Concept

To adapt this system for a real-world SaaS model where multiple universities or schools (Institutions) share a single database, the schema incorporates **Logical Tenant Isolation**.

### Key Scalability Decisions:
1. **Institution Table**: The base tenant entity is defined in `institutions`. Every institution manages its own isolated subdomain (e.g. `mit.freeslots.com` vs `stanford.freeslots.com`).
2. **Row-Level Tenant Isolation**: The foreign key `institution_id` is propagated to all core tables: `users`, `rooms`, `timetable`, `bookings`, and `booking_history`. This enables rapid row-level filtering, partitioned indexing, and secure data sandboxing.
3. **Multi-Tenant Unique Constraints**: Emails and room names are partitioned. For example, a teacher email can exist in different institutions simultaneously, as uniqueness is enforced via composite constraints: `@@unique([email, institutionId])`.
4. **Google OAuth & Authentication**: The `users` table contains `provider` and `googleId` fields to handle local email logins and Google federated authentication flows.
5. **Exact Calendar Dates**: The dynamic reservation date has been changed from `DayOfWeek` to a native PostgreSQL `DATE` field (`bookingDate`), allowing bookings on precise calendar dates while the weekly timetable retains day shortcodes (`MON`, `TUE`, etc.).

---

## 2. Relational Entity Relationship Diagram

```mermaid
erDiagram
    INSTITUTIONS ||--o{ USERS : "houses"
    INSTITUTIONS ||--o{ ROOMS : "owns"
    INSTITUTIONS ||--o{ TIMETABLE : "schedules"
    INSTITUTIONS ||--o{ BOOKINGS : "manages"
    INSTITUTIONS ||--o{ BOOKING_HISTORY : "audits"

    USERS ||--o{ REFRESH_TOKENS : "owns"
    USERS ||--o{ TIMETABLE : "teaches"
    USERS ||--o{ BOOKINGS : "books"
    USERS ||--o{ BOOKING_HISTORY : "logged in"

    ROOMS ||--o{ TIMETABLE : "hosts"
    ROOMS ||--o{ BOOKINGS : "reserved"
    ROOMS ||--o{ BOOKING_HISTORY : "logged in"

    INSTITUTIONS {
        UUID id PK
        VARCHAR name UK
        VARCHAR subdomain UK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    USERS {
        UUID id PK
        UUID institution_id FK
        VARCHAR email
        VARCHAR name
        VARCHAR password_hash
        VARCHAR provider
        VARCHAR google_id UK
        VARCHAR department
        Role role
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    REFRESH_TOKENS {
        UUID id PK
        VARCHAR token UK
        UUID user_id FK
        TIMESTAMP expires_at
        BOOLEAN revoked
        TIMESTAMP created_at
    }
    ROOMS {
        UUID id PK
        UUID institution_id FK
        VARCHAR name
        RoomType type
        INTEGER capacity
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    TIMETABLE {
        UUID id PK
        UUID institution_id FK
        UUID room_id FK
        UUID teacher_id FK
        DayOfWeek day
        INTEGER slot
        VARCHAR subject
        VARCHAR section
    }
    BOOKINGS {
        UUID id PK
        UUID institution_id FK
        UUID teacher_id FK
        UUID room_id FK
        DATE booking_date
        INTEGER slot
        BookingStatus status
        TIMESTAMP created_at
    }
    BOOKING_HISTORY {
        UUID id PK
        UUID institution_id FK
        UUID room_id FK
        UUID teacher_id FK
        VARCHAR action
        VARCHAR details
        TIMESTAMP timestamp
    }
```

---

## 3. Detailed Data Dictionary

### 3.1 Table: `institutions` (Tenant Catalog)
* **Purpose**: Serves as the primary tenant registry.
* **Fields**:
  * `id`: UUID (Primary Key).
  * `name`: String (Unique, e.g., "Massachusetts Institute of Technology").
  * `subdomain`: String (Unique, e.g., "mit"). Used to route subdomains in the SaaS gateway.
  * `createdAt`: DateTime.
  * `updatedAt`: DateTime.

### 3.2 Table: `users`
* **Purpose**: Identity profile directory for teachers and administrators.
* **Unique Constraints**:
  * `@@unique([email, institutionId])`: Email must be unique within a single institution.
  * `@@unique([googleId])`: Google Account IDs are globally unique, allowing simple federation.
* **Federated Fields**:
  * `provider`: Auth source (e.g. `"local"`, `"google"`).
  * `googleId`: Encoded unique OAuth profile ID.

### 3.3 Table: `rooms`
* **Purpose**: Classroom and laboratory configurations.
* **Unique Constraints**:
  * `@@unique([name, institutionId])`: Room names (e.g. "CR 101") must be unique within a single institution.

### 3.4 Table: `timetable` (Permanent Baseline Schedule)
* **Purpose**: Stores the institutional weekly master schedule.
* **Enforced Integrity Rules**:
  * `@@unique([roomId, day, slot])`: A classroom cannot host two courses simultaneously.
  * `@@unique([teacherId, day, slot])`: A teacher cannot be scheduled in two locations simultaneously.
  * `@@index([day, slot])`: Compound index to speed up availability queries.

### 3.5 Table: `bookings` (Dynamic Reservations)
* **Purpose**: Stores real calendar reservations on specific calendar dates.
* **Fields**:
  * `bookingDate`: Native PostgreSQL `DATE` field (storing calendar dates e.g. `2026-05-29`).
  * `status`: Enum `BookingStatus` (`PENDING`, `APPROVED`, `CANCELLED`).
* **Enforced Integrity Rules**:
  * `@@unique([roomId, bookingDate, slot])`: Enforces that a classroom can only have one active booking for a specific slot on any given date.
  * `@@unique([teacherId, bookingDate, slot])`: Enforces that a teacher cannot make overlapping bookings for a given slot.
  * `@@index([bookingDate, slot])`: Compound index for rapid live query calculations.

### 3.6 Table: `booking_history` (Audit Log)
* **Purpose**: Stores chronological log trails for every dynamic booking, undo action, or cancellation.
* **Indexes**:
  * Indexing on `roomId`, `teacherId`, and `institutionId` ensures rapid filtering and data isolation.
