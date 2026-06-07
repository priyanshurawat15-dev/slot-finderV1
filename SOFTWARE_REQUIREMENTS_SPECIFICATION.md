# Software Requirements Specification (SRS)
## Project: Teacher Free Slot Finder & Classroom Reservation System (C++ Edition)

---

## 1. Introduction

### 1.1 Purpose
This document specifies the software requirements for the **Teacher Free Slot Finder & Classroom Reservation System**. This system is an optimized, high-performance C++ implementation of a classroom booking and timetable portal, transitioned from a Flask/Python architecture. It serves as both a practical administrative utility for academic institutions and a pedagogical demonstration of core **Data Structures and Algorithms (DSA)** in a real-world system.

### 1.2 Scope
The scope of this system covers:
1. Academic schedule visualization for teachers (weekly matrices).
2. Live querying of free classrooms during specific calendar slots.
3. Secure room reservation with multi-step transaction rollbacks (Undo).
4. Singly-linked historical logging of room reservations.
5. Low-overhead HTTP networking using a native WinSock2 implementation, removing heavy third-party framework dependencies.

---

## 2. User Roles & Permissions

The system operates with distinct roles to enforce security and clean operations:

```mermaid
graph TD
    User([System Users]) --> Guest[Guest / Anonymous]
    User --> Teacher[Authenticated Teacher]
    User --> Admin[Database Administrator]

    Guest -->|Can access| LoginPage[Login View]
    Guest -->|Can access| ForgotPass[Forgot Password View]

    Teacher -->|Can access| PersonalDash[Dashboard & Stats]
    Teacher -->|Can access| TodayClasses[Today's Scheduled Classes]
    Teacher -->|Can access| FindSlots[Search Free Rooms]
    Teacher -->|Can access| BookRoom[Reserve Rooms & Undo Bookings]
    Teacher -->|Can access| WeeklyView[Weekly Matrix Timetable]
    Teacher -->|Can access| RoomHistory[Room Reservation History]
    Teacher -->|Can access| ResetPass[Profile & Password Reset]

    Admin -->|Can modify| SQLiteDB[(SQLite3 Schema / Seeding Script)]
```

### 2.1 Guest (Unauthenticated Visitor)
* **Access Level**: Restricted.
* **Capabilities**:
  * View landing welcome page.
  * Enter login credentials.
  * Access the forgot-password interface to trigger database updates.
* **Limitations**: Automatically redirected to the login page if trying to access any dashboard or booking route.

### 2.2 Authenticated Teacher (Faculty Member)
* **Access Level**: Full User.
* **Capabilities**:
  * View personalized dashboard summary (classes count, live free rooms, booking tallies).
  * Load daily classes dynamically based on their specific identifier.
  * Run slot availability queries against all registered classrooms.
  * Reserve rooms for non-timetabled slots.
  * Perform O(1) rollbacks of their own recent booking actions via a session stack.
  * Look up chronological booking timelines for any classroom.
  * Load full 10-slot weekly timetables for any faculty member.
  * Change credentials inside their profile.

### 2.3 System Administrator (Back-End Developer)
* **Access Level**: Root / Direct Access.
* **Capabilities**:
  * Run compilation scripts (`build.bat`).
  * Direct access to SQLite console to seed new rooms, teachers, or standard timetables.
  * Control server binds, ports, and networking limits.

---

## 3. Core Product Features

### 3.1 Authentication & Session Management
* **Credentials Validation**: Validates full name and plain-text passwords against the database.
* **Hex Token Generation**: Random 32-character hex tokens generated with system time-entropy.
* **Cookie-Tied Session State**: Spawns an `HttpOnly` session cookie (`fs_session`) that maintains standard key-value maps in-memory for active sessions, preventing client-side scripting access (XSS mitigation).

### 3.2 Personalized Teacher Dashboard
* **Dynamic Stats Panel**: Tallies active classes today, free classrooms at the next block, and active reservations.
* **Daily Agenda**: Pulls current-day classroom obligations and subjects sorted sequentially by time slots.

### 3.3 Free Room Query Engine
* **Single-Slot Queries**: Allows search by Day (MON-SAT) and Slot (1-10) to return a grid of vacant rooms.
* **All-Day Summary**: Generates a sorted horizontal timeline across all ten slots, displaying vacant rooms at each block.

### 3.4 Conflict-Free Room Booking
* **Multilayer Conflict Resolution**: Checks standard timetable databases and dynamic reservations to block double-bookings for rooms or teachers.
* **LIFO Undo Operations**: Integrates a custom stack structure that enables teachers to roll back incorrect bookings in LIFO order.

### 3.5 Chronological Booking Logs
* **Singly Linked Lists**: Maintains chronological booking logs per classroom without resizing static memory buffers.

### 3.6 Weekly Timetable Matrices
* **Timetable Calendars**: Generates a standard grid displaying occupied classes and free hours for any teacher.

---

## 4. Functional Requirements

### 4.1 Authentication System (AUTH)
* **FR-AUTH-1: Login Submission**
  * **Input**: User's full name (text) and password (text) submitted via a JSON payload from `login.html`.
  * **Processing**: Server queries `teachers` database where name and password match exactly (using safe SQLite3 bindings).
  * **Output**: Success JSON `{"status":"success"}` + HTTP header `Set-Cookie` with the HttpOnly token, or failure JSON `{"status":"failed"}`.
* **FR-AUTH-2: Session Enforcement**
  * **Input**: Inbound GET/POST requests containing `fs_session` cookie header.
  * **Processing**: Parses cookies block, extracts token, and validates it against `sessionToTeacher` map.
  * **Output**: Allow route handler execution or redirect client to `/login` if invalid or expired.
* **FR-AUTH-3: Profile Credential Change**
  * **Input**: Old password and new password submitted via `profile.html`.
  * **Processing**: Confirms current credentials match, then runs an update query to store the new password.
  * **Output**: Returns status messages rendering success or failure alerts in the UI.

### 4.2 Dashboard & Schedules (DASH)
* **FR-DASH-1: Dynamic Metrics Calculation**
  * **Input**: Load dashboard event.
  * **Processing**: Queries today's date, tallies scheduled classes, and calculates available rooms for the current hour.
  * **Output**: Displays summary stats cards on `dashboard.html`.
* **FR-DASH-2: Weekly Timetable Compilation**
  * **Input**: Selected teacher's ID.
  * **Processing**: Queries the `timetable` table, groups rows by day, and sorts entries sequentially by slot numbers (1-10).
  * **Output**: Renders an interactive matrix with distinct color highlights for scheduled hours and free slots.

### 4.3 Slot Search Engine (SEARCH)
* **FR-SEARCH-1: Live Slot Query**
  * **Input**: Selected weekday (MON-SAT) and Slot Index (1-10).
  * **Processing**: Computes the set difference between all registered classrooms and occupied classrooms (timetable + approved reservations).
  * **Output**: Displays vacant rooms as interactive grid cards.

### 4.4 Room Booking & Transactions (BOOK)
* **FR-BOOK-1: Secure Reservation**
  * **Input**: Teacher ID, Room ID, Day, and Slot Index.
  * **Processing**: Checks for double-bookings. If free, writes to the `bookings` table, pushes the transaction to `undoStack`, and appends the log to `roomHistories`.
  * **Output**: Visual confirmation in the browser UI.
* **FR-BOOK-2: LIFO Booking Undo**
  * **Input**: Click "Undo Last Booking" in `book_room.html`.
  * **Processing**: Pops the top transaction from the stack and deletes the corresponding record from the `bookings` table.
  * **Output**: Updates the booking logs and slot tables dynamically.

---

## 5. Non-Functional Requirements

### 5.1 Performance & Latency
* **HTTP Latency**: Route dispatching, static file serving, and JSON serialization must execute in **under 50ms** under normal load.
* **Query Performance**: The search engine must use $O(1)$ Hash Map lookups and $O(\log M)$ Red-Black Tree checks (`std::set`), avoiding $O(N^2)$ brute-force loops across large datasets.
* **Memory Footprint**: The application must run within a minimal footprint (under 30MB RAM), utilizing memory-efficient pointer structures.

### 5.2 Reliability & Fault Tolerance
* **Socket Port Reusability**: Native WinSock2 sockets must bind using the `SO_REUSEADDR` flag to prevent lockouts if the server restarts:
  ```cpp
  setsockopt(sock, SOL_SOCKET, SO_REUSEADDR, (char*)&opt, sizeof(opt));
  ```
* **Graceful Network Timeouts**: Handles slow or malformed HTTP headers with a receive timeout:
  ```cpp
  DWORD timeout = 2000;
  setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, (char*)&timeout, sizeof(timeout));
  ```
* **Data Persistence**: Database modifications must write to disk immediately, protecting against data loss during power outages or server crashes.

### 5.3 Security & Integrity
* **SQL Injection Prevention**: SQL operations with external parameters must use prepared statements and parameters rather than raw string concatenation:
  ```cpp
  sqlite3_prepare_v2(db, "SELECT ... WHERE name=? AND password=?", -1, &st, NULL);
  sqlite3_bind_text(st, 1, name.c_str(), -1, SQLITE_STATIC);
  ```
* **XSS Mitigation**: Session tokens are passed via `HttpOnly` headers, blocking malicious scripts from accessing browser cookie databases.
* **Safe Memory Management**: Data structures must clean up all dynamic pointer nodes in their destructors to prevent memory leaks.

### 5.4 Usability
* **Modern Interface**: UI templates must use premium CSS styling (glassmorphism layouts, clean input fields, dark mode colors).
* **Responsive Layouts**: Design grids must use flexible boxes (CSS Flex/Grid) to ensure layouts adjust properly on mobile, tablet, and desktop monitors.

---

## 6. Database Entity-Relationship Model & Schema Specifications

The SQLite3 database schema represents a standard relational structure:

```mermaid
erDiagram
    TEACHERS ||--o{ TIMETABLE : "scheduled in"
    TEACHERS ||--o{ BOOKINGS : "submits"
    ROOMS ||--o{ TIMETABLE : "reserved in"
    ROOMS ||--o{ BOOKINGS : "allocated in"

    TEACHERS {
        INTEGER teacher_id PK
        TEXT name UNIQUE
        TEXT department
        TEXT email
        TEXT password
    }
    ROOMS {
        INTEGER room_id PK
        TEXT room_name UNIQUE
        TEXT room_type
        INTEGER capacity
    }
    TIMETABLE {
        INTEGER id PK
        INTEGER room_id FK
        TEXT day
        INTEGER slot
        TEXT subject
        INTEGER teacher_id FK
        TEXT section
    }
    BOOKINGS {
        INTEGER booking_id PK
        INTEGER teacher_id FK
        INTEGER room_id FK
        TEXT date
        INTEGER slot
        TEXT status
    }
```

### 6.1 Data Dictionary

#### Table: `teachers`
| Column Name | Data Type | Key Type | Nullable | Default Value | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`teacher_id`** | INTEGER | PRIMARY KEY | NO | *None* | Auto-incrementing identifier. |
| **`name`** | TEXT | UNIQUE | NO | *None* | Full name (e.g. "DR. PRATEEK SRIVASTAVA"). |
| **`department`**| TEXT | - | YES | *None* | Academic department code (e.g. "CSE"). |
| **`email`** | TEXT | - | YES | `''` | Institutional email address. |
| **`password`** | TEXT | - | NO | `'pass123'` | Plain-text credential string. |

#### Table: `rooms`
| Column Name | Data Type | Key Type | Nullable | Default Value | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`room_id`** | INTEGER | PRIMARY KEY | NO | *None* | Auto-incrementing identifier. |
| **`room_name`** | TEXT | UNIQUE | NO | *None* | Classroom code name (e.g. "CR 102", "LAB 5"). |
| **`room_type`** | TEXT | - | YES | *None* | Functional type (e.g. "CLASSROOM", "LAB", "AUDI"). |
| **`capacity`** | INTEGER | - | YES | *None* | Seating capacity limit. |

#### Table: `timetable`
| Column Name | Data Type | Key Type | Nullable | Default Value | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`id`** | INTEGER | PRIMARY KEY | NO | *None* | Auto-incrementing row identifier. |
| **`room_id`** | INTEGER | FOREIGN KEY | NO | *None* | Links to `rooms.room_id`. |
| **`day`** | TEXT | - | NO | *None* | Timetable day (MON, TUE, WED, THU, FRI, SAT). |
| **`slot`** | INTEGER | - | NO | *None* | Slot index mapped between 1 and 10. |
| **`subject`** | TEXT | - | YES | *None* | Course code (e.g. "DAA", "DBMS"). |
| **`teacher_id`**| INTEGER | FOREIGN KEY | NO | *None* | Links to `teachers.teacher_id`. |
| **`section`** | TEXT | - | YES | *None* | Class cohort code (e.g. "SEC-B"). |

#### Table: `bookings`
| Column Name | Data Type | Key Type | Nullable | Default Value | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`booking_id`**| INTEGER | PRIMARY KEY | NO | *None* | Auto-incrementing row identifier. |
| **`teacher_id`**| INTEGER | FOREIGN KEY | NO | *None* | Links to `teachers.teacher_id`. |
| **`room_id`** | INTEGER | FOREIGN KEY | NO | *None* | Links to `rooms.room_id`. |
| **`date`** | TEXT | - | NO | *None* | Weekday string (MON-SAT) matching schedule. |
| **`slot`** | INTEGER | - | NO | *None* | Slot index mapped between 1 and 10. |
| **`status`** | TEXT | - | NO | `'approved'`| Booking status. |

---

## 7. Business Rules

### BR-1: Double Booking Restrictions
A room booking is allowed **if and only if** all the following conditions are met:
1. The room has no standard timetable class at the selected day and slot.
2. The room has no other approved reservation (`status = 'approved'`) at the selected day and slot.
3. The teacher has no standard timetable class at the selected day and slot.
4. The teacher has no other approved reservation at the selected day and slot.

### BR-2: Timetable Precedence
* The weekly timetable (`timetable` table) represents the master schedule. Dynamic bookings are supplementary overrides.
* Standard timetable slots cannot be modified or cleared by normal users.

### BR-3: Transaction Scope for Undo Operations
* A teacher can only undo reservations created during the **current execution lifecycle** of the active server process.
* The stack operates in LIFO order. Clicking undo pops and rolls back the **most recent** reservation.

### BR-4: Strict Cookie Authentication
* Authenticated routes (e.g., `/dashboard`, `/today-classes`, `/book_room`) must return HTTP 302 redirects to `/login` if the request lacks a valid `fs_session` cookie mapped in the server's session cache.

---

## 8. Edge Cases & Exception Handling

This section documents system anomalies, concurrency issues, and their technical mitigations.

| Edge Case Scenario | Impact / Consequence | Technical Mitigation Strategy |
| :--- | :--- | :--- |
| **Port 8080 Collision** | Server fails to bind socket. Terminal throws "Bind failed" and closes. | The socket initialization logic uses `SO_REUSEADDR` to allow rapid recovery binds. If binding still fails, the terminal prints a troubleshooting log: `netstat -ano \| findstr :8080` followed by `taskkill /PID <PID> /F` instructions. |
| **Views Folder Missing** | Attempting to access routes yields blank screens or empty bodies. | File utility functions check the stream state: `if (!f.is_open())`. If missing, the server returns an explicit HTML error message instructing the user to run the executable from inside the correct working directory. |
| **Simultaneous Bookings (Race Conditions)** | Two teachers attempt to book the exact same room and slot at the same millisecond. | Under high concurrency, a standard SQLite write lock prevents corrupt overlaps. The database is opened and closed quickly in each transaction (`openDB()` -> `exec` -> `closeDB()`), reducing contention. If one transaction locks, the other yields a clean constraint failure rather than creating duplicate allocations. |
| **Empty Undo Stack** | Clicking the "Undo Last Booking" button when no bookings have been made. | The `/undo_booking` route checks the stack size: `if (!undoStack.pop(last))`. If empty, it returns a failing JSON payload: `{"status":"failed", "message":"Nothing to undo"}` which the browser renders as a warning. |
| **Non-Standard Day/Slot Inputs** | Attempting to book or query non-existent days or slots (e.g. `day=XYZ` or `slot=11`). | Inputs are sanitized: slot strings are parsed via `parseSlot()` and validated against the internal hash maps. If the input is invalid, the query fails gracefully, returning HTTP 400 Bad Request. |
| **Database File Lockout** | SQLite database file is locked by an external viewer while the server is active. | SQLite handles locks with query retries. However, to prevent lockouts, external tools should open the database in read-only mode, and the C++ server must close DB handles immediately after executing transactions. |

---

## 9. Future Scalability & Architecture Roadmaps

While the current C++ version is fast and lightweight, supporting hundreds of concurrent users requires several architecture updates:

### 9.1 Multi-Threaded Connection Pool
* **Current Limitation**: The native WinSock2 implementation uses a single-threaded blocking loop (`accept()`). A slow client can block incoming requests.
* **Proposed Enhancement**: Transition to a thread-per-connection pool model, or implement asynchronous I/O multiplexing (such as `select()`, Windows `IOCP` (I/O Completion Ports), or `boost::asio`).

```mermaid
graph TD
    IncomingRequest[Incoming Client Request] --> SocketListener[WinSock Listener accept]
    SocketListener --> ThreadPool{Thread Pool Allocator}
    ThreadPool -->|Allocates Thread 1| Worker1[HTTP Handler Thread 1]
    ThreadPool -->|Allocates Thread 2| Worker2[HTTP Handler Thread 2]
    ThreadPool -->|Allocates Thread N| WorkerN[HTTP Handler Thread N]
    Worker1 --> ConnectionEnd[Closes Client Socket]
    Worker2 --> ConnectionEnd
    WorkerN --> ConnectionEnd
```

### 9.2 Persistent Session Management
* **Current Limitation**: Active login sessions are stored in-memory in `session.h` Maps. Restarting the executable terminates all active sessions, forcing users to log in again.
* **Proposed Enhancement**: Move session storage to a persistent DB table or an in-memory key-value store like Redis.

### 9.3 Secure Cryptographic Password Hashing
* **Current Limitation**: Passwords are saved in plain-text inside the `teachers` SQLite table.
* **Proposed Enhancement**: Implement modern cryptographic hashing (such as **Argon2id**, **bcrypt**, or **PBKDF2**) with random salt inputs to protect teacher accounts from database compromise.

### 9.4 Role-Based Access Control (RBAC)
* **Current Limitation**: Every registered teacher has identical booking privileges.
* **Proposed Enhancement**: Add user roles (e.g., student, teacher, department head, administrator) and restrict administrative routes to users with valid access privileges.
