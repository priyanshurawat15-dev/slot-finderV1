# Project Documentation: Teacher Free Slot Finder (C++ Version)

This documentation provides a comprehensive analysis of the C++ implementation of the **Teacher Free Slot Finder** web application. Originally converted from a Python/Flask codebase, this application leverages **C++14**, a custom **WinSock2** HTTP server, **SQLite3**, and several core **Data Structures and Algorithms (DSA)** concepts to create an efficient, lightweight, and visual portal for college classrooms and schedules.

---

## 1. Project Architecture & Component Structure

The project is structured to separate concerns between raw network socket handling, database helpers, core data structures (viva preparation), session state management, and user interfaces (HTML views).

```
d:\daa-project-3-main\
│
├── PROJECT_DOCUMENTATION.md # This comprehensive documentation file
└── daa-project-3-main\
    ├── README.md            # Root repo README
    └── freeslot_cpp\        # C++ project files
        ├── main.cpp              # Entry point: HTTP routes, business logic, DB queries
        ├── build.bat             # Windows PowerShell compile script
        ├── freeslot.exe          # Compiled executable binary (created after build)
        ├── README.md             # C++ project readme / DSA summary
        │
        ├── models/
        │   ├── dsa.h             # Hand-written data structures: Stack, Queue, Linked List, Hash Table
        │   └── session.h         # Memory session manager for teacher logins (using Hash Maps)
        │
        ├── utils/
        │   ├── server.h          # Raw WinSock2 HTTP Server (handles sockets, cookies, params, routes)
        │   └── database.h        # SQLite database connector, table initializers, and schema seeding
        │
        ├── sqlite/
        │   ├── sqlite3.h         # SQLite3 standard C header
        │   ├── sqlite3.c         # SQLite3 standard C source code
        │   └── sqlite3.o         # Compiled SQLite object (created after build)
        │
        ├── database/
        │   └── free_slot_system.db  # SQLite database binary containing timetables and reservations
        │
        └── views/                # Single-Page frontend UI templates
            ├── index.html        # Welcome lander with Unsplash backgrounds
            ├── login.html        # Teacher portal login screen (glassmorphism UI)
            ├── forgot_password.html # Password reset screen
            ├── dashboard.html    # Main Teacher Dashboard: shows daily classes and stats
            ├── today_classes.html # Today's detailed classes list
            ├── free_slots.html   # Free slot query panel (filter by day/slot or all-day)
            ├── book_room.html    # Booking panel with interactive reservation and undo buttons
            ├── weekly_schedule.html # Matrix calendar showing full weekly schedule for any teacher
            └── profile.html      # User credentials and details
```

### Component Flow Diagram

```mermaid
graph TD
    Browser[Web Browser / Client] <-->|HTTP Requests / JSON / Cookies| WinSockServer[utils/server.h SimpleServer]
    WinSockServer <-->|Dispatches Route Handlers| Main[main.cpp Routes]
    Main <-->|Authenticates Sessions| Sessions[models/session.h sessionToTeacher Map]
    Main <-->|Queries / Modifies| DBHelper[utils/database.h SQLite3]
    DBHelper <-->|Reads & Writes| DB[(database/free_slot_system.db)]
    Main <-->|Pushes / Pops for Undo| BookingStack[models/dsa.h BookingStack]
    Main <-->|Appends Booking History| RoomHistories[models/dsa.h BookingHistory Linked List]
    Main -->|Serves Static Files| Views[views/ *.html Templates]
```

---

## 2. Database Schema & Tables

The project's persistence layer is powered by **SQLite3**, initialized and seeded automatically by functions in `utils/database.h`. There are 4 primary tables:

```mermaid
erDiagram
    TEACHERS ||--o{ TIMETABLE : "has classes in"
    TEACHERS ||--o{ BOOKINGS : "makes"
    ROOMS ||--o{ TIMETABLE : "scheduled for"
    ROOMS ||--o{ BOOKINGS : "reserved for"

    TEACHERS {
        INTEGER teacher_id PK "AUTOINCREMENT"
        TEXT name "UNIQUE"
        TEXT department
        TEXT email
        TEXT password "DEFAULT 'pass123'"
    }
    ROOMS {
        INTEGER room_id PK "AUTOINCREMENT"
        TEXT room_name "UNIQUE"
        TEXT room_type
        INTEGER capacity
    }
    TIMETABLE {
        INTEGER id PK "AUTOINCREMENT"
        INTEGER room_id FK
        TEXT day "MON, TUE, etc."
        INTEGER slot "1 to 10"
        TEXT subject
        INTEGER teacher_id FK
        TEXT section
    }
    BOOKINGS {
        INTEGER booking_id PK "AUTOINCREMENT"
        INTEGER teacher_id FK
        INTEGER room_id FK
        TEXT date "MON, TUE, etc."
        INTEGER slot "1 to 10"
        TEXT status "'approved' or 'pending'"
    }
```

### Database Tables Details

1. **`teachers`**
   - Stores faculty credentials and profiles.
   - **Schema**:
     - `teacher_id`: `INTEGER PRIMARY KEY AUTOINCREMENT`
     - `name`: `TEXT UNIQUE` (full name, e.g., "DR. PRATEEK SRIVASTAVA")
     - `department`: `TEXT` (e.g., "CSE")
     - `email`: `TEXT`
     - `password`: `TEXT DEFAULT 'pass123'`

2. **`rooms`**
   - Lists classrooms, seminar halls, and laboratories.
   - **Schema**:
     - `room_id`: `INTEGER PRIMARY KEY AUTOINCREMENT`
     - `room_name`: `TEXT UNIQUE` (e.g., "LAB 1", "CR 102")
     - `room_type`: `TEXT` (e.g., "LAB", "CLASSROOM")
     - `capacity`: `INTEGER`

3. **`timetable`**
   - Stores the permanent, weekly college schedule. Slots represent classes that repeat every week.
   - **Schema**:
     - `id`: `INTEGER PRIMARY KEY AUTOINCREMENT`
     - `room_id`: `INTEGER` (Foreign Key -> `rooms.room_id`)
     - `day`: `TEXT` (e.g., "MON", "TUE", "WED", "THU", "FRI", "SAT")
     - `slot`: `INTEGER` (time slots mapped from 1 to 10)
     - `subject`: `TEXT` (e.g., "DAA", "DBMS")
     - `teacher_id`: `INTEGER` (Foreign Key -> `teachers.teacher_id`)
     - `section`: `TEXT` (e.g., "SEC-A")

4. **`bookings`**
   - Stores active teacher room reservations that override or supplement the `timetable`.
   - **Schema**:
     - `booking_id`: `INTEGER PRIMARY KEY AUTOINCREMENT`
     - `teacher_id`: `INTEGER` (Foreign Key -> `teachers.teacher_id`)
     - `room_id`: `INTEGER` (Foreign Key -> `rooms.room_id`)
     - `date`: `TEXT` (represented as short-code days like "MON", "TUE" matching the timetable day format)
     - `slot`: `INTEGER` (time slot 1 to 10)
     - `status`: `TEXT` (always `'approved'` on booking; supports future states)

---

## 3. Core Business Logic & DAA Concept Mapping

This codebase is structured around core **Data Structures and Algorithms (DSA)** to fulfill academic review and viva requirements while optimizing performance:

| DSA Concept | Purpose / Implementation | Source File Location |
| :--- | :--- | :--- |
| **Stack (LIFO)** | **Undo Booking**: The last booked room can be instantly reverted. A custom `BookingStack` class stores `Booking` structures and allows pop-and-delete operations. | `models/dsa.h` (`BookingStack`) |
| **Queue (FIFO)** | **Booking Queue**: A custom `BookingQueue` class implements enqueuing and dequeuing to manage booking requests in a first-come, first-served manner. | `models/dsa.h` (`BookingQueue`) |
| **Linked List** | **Room Booking History**: Each room's booking log is stored in a singly-linked list (`BookingHistory`), where nodes point to the next historical event. | `models/dsa.h` (`BookingHistory`) |
| **Hash Table** | **Slot to Time mapping**: Custom `SimpleHashTable` implements a bucket-based chaining hash table to perform fast O(1) key-value resolutions of slot designations. | `models/dsa.h` (`SimpleHashTable`) |
| **Hash Map** | **In-memory Lookups**: Standard C++ `std::map` elements map tokens to teacher IDs/names for sessions (`session.h`) and rooms to IDs/busy counts in `main.cpp`. | `models/session.h` & `main.cpp` |
| **Set** | **O(1) Busy Check**: Using `std::set`, all occupied room IDs for a slot are gathered in O(log N) insertions, and available rooms are queried with O(1) lookup. | `main.cpp` (`/free_rooms`, `/free_rooms_today`) |
| **Sorting** | **Timetable Ordering**: Schedule responses are sorted by day order (MON -> SAT) and ascending time slot numbers using SQL statements and iteration loops. | `main.cpp` (`/free_rooms_today`, `/api/weekly_schedule/<id>`) |

### Detailed Look at Custom DSA Classes (`models/dsa.h`)

#### 1. Stack Implementation (LIFO)
```cpp
class BookingStack {
public:
    void push(Booking b) { data.push_back(b); }
    bool pop(Booking& result) {
        if (data.empty()) return false;
        result = data.back();
        data.pop_back();
        return true;
    }
    bool isEmpty() { return data.empty(); }
private:
    std::vector<Booking> data;
};
```
* **Why Stack?** When a teacher makes a booking mistake, clicking "Undo Last Booking" pops the top element from the stack in $O(1)$ time, allowing the system to remove that reservation from the database without affecting other teachers.

#### 2. Linked List Implementation
```cpp
struct HistoryNode {
    std::string info;
    HistoryNode* next;
    HistoryNode(std::string val) : info(val), next(NULL) {}
};

class BookingHistory {
public:
    BookingHistory() : head(NULL) {}
    void append(std::string info) {
        HistoryNode* newNode = new HistoryNode(info);
        if (head == NULL) { head = newNode; return; }
        HistoryNode* curr = head;
        while (curr->next != NULL) curr = curr->next;
        curr->next = newNode;
    }
    std::vector<std::string> toList() {
        std::vector<std::string> result;
        HistoryNode* curr = head;
        while (curr != NULL) {
            result.push_back(curr->info);
            curr = curr->next;
        }
        return result;
    }
    ~BookingHistory() { /* Free memory recursively */ }
private:
    HistoryNode* head;
};
```
* **Why Linked List?** Rooms have dynamic, unbounded historical bookings. Using a singly linked list allows reservations to be appended to the history list without resizing underlying arrays, minimizing reallocation overhead.

---

## 4. API Routes Reference

The C++ WinSock2 server parses HTTP messages and routes endpoints with a simple regex-matching engine:

### Web Pages (GET)
- **`/`**: Landing page redirector. Checks auth cookies. Redirects to `/dashboard` if logged in, otherwise to `/login`.
- **`/login`**: Returns `login.html`.
- **`/forgot-password`**: Returns `forgot_password.html`.
- **`/dashboard`**: Returns `dashboard.html`.
- **`/today-classes`**: Returns `today_classes.html`.
- **`/free-slots-page`** (or `/free_slots_page`): Returns `free_slots.html`.
- **`/book-room-page`** (or `/book_room_page`): Returns `book_room.html`.
- **`/weekly-schedule`**: Returns `weekly_schedule.html`.
- **`/profile`**: Returns `profile.html`.
- **`/logout`**: Standard logout endpoint. Destroys the cookie and session, then redirects to `/login`.

### REST APIs (GET / POST)

| Method | Endpoint | Description | Request Parameters / Body | Response Schema |
| :--- | :--- | :--- | :--- | :--- |
| **POST** | `/api/login` | Validates teacher name and password. Spawns session cookie. | `{"name": "...", "password": "..."}` | `{"status": "success", "message": "..."}` |
| **POST** | `/api/reset-password` | Resets a teacher's password directly. | `{"name": "...", "new_password": "..."}` | `{"status": "success", "message": "..."}` |
| **POST** | `/api/change-password` | Changes password. Requires active login and old password verification. | `{"name": "...", "old_password": "...", "new_password": "..."}` | `{"status": "success", "message": "..."}` |
| **GET** | `/api/me` | Fetch detailed profile of the currently logged-in teacher. | Session Cookie (`fs_session`) | `{"teacher_id": 12, "name": "...", "department": "...", "email": "..."}` |
| **GET** | `/teachers` | List of all registered teachers. | *None* | `[{"teacher_id": 1, "name": "..."}, ...]` |
| **GET** | `/api/rooms` | Fetch all registered rooms. | *None* | `[{"room_id": 1, "room_name": "...", "room_type": "..."}, ...]` |
| **GET** | `/free_rooms_today` | Lists all free rooms across all 10 slots for the current calendar day. | *None* | `[{"slot": "08:00-08:55", "free_rooms": ["CR 1", "LAB 2"]}, ...]` |
| **GET** | `/free_rooms` | Check free rooms for a specific day and slot. | Query string: `?day=MON&slot=3` | `{"day": "MON", "slot": "3", "free_rooms": [{"room_id": 1, "room_name": "..."}]}` |
| **GET** | `/teacher_classes_today/<id>` | Today's regular schedule for a specific teacher. | Path variable: `id` | `[{"day": "MON", "slot": "08:00-08:55", "subject": "...", "room": "..."}]` |
| **GET** | `/api/weekly_schedule/<id>` | Get a teacher's entire weekly schedule sorted by day index. | Path variable: `id` | `[{"day": "MON", "slot": "08:00-08:55", "subject": "...", "room": "..."}, ...]` |
| **GET** | `/today_bookings` | Fetch all active approved room reservations. | *None* | `[{"teacher": "...", "room": "...", "slot": "...", "date": "..."}]` |
| **POST** | `/book_room` | Reserve a classroom for a specific day and slot. Checks conflicts. | `{"teacher_id": 1, "room_id": 2, "date": "MON", "slot": "3"}` | `{"status": "success", "message": "..."}` or `{"status": "failed"}` |
| **POST** | `/undo_booking` | Undo the last room reservation. | *None* | `{"status": "success", "message": "..."}` |
| **GET** | `/history/<room_id>` | Singly-linked list booking log for a specific room. | Path variable: `room_id` | `{"history": ["MON slot 3", "TUE slot 1"]}` |

---

## 5. Room Booking Workflow

The Room Booking Workflow ensures zero-conflict reservations using active schedules and dynamic bookings:

### High-Level Workflow Diagram

```
[UI: User fills Form]
       │ (Selects room, enters day MON-SAT, chooses slot 1-10)
       ▼
[POST /book_room]
       │
       ├─► [Parse Input Params] (Resolve Room Name/ID, map slot to slot index)
       │
       ├─► [Database Conflict Checking]
       │     ├── Check 1: Is Teacher busy at this slot in the permanent timetable?
       │     ├── Check 2: Is Room busy at this slot in the permanent timetable?
       │     ├── Check 3: Has Teacher already booked another room at this slot?
       │     └── Check 4: Has Room already been booked by another teacher at this slot?
       │
       ├─► [Resolution]
       │     ├── If busy/booked ──► Return Fail JSON {"status": "failed", "message": "..."}
       │     └── If free ─────────► [Insert Record into SQL "bookings" table]
       │
       ├─► [DSA State Updates]
       │     ├── Push to `undoStack` (BookingStack LIFO)
       │     └── Append to `roomHistories` Linked List (BookingHistory Singly Linked List)
       │
       ▼
[Return Success Response] ──► UI triggers alert and reloads table logs
```

### Code Logic Breakdown (`main.cpp` - `/book_room`)

When a reservation is submitted, `main.cpp` queries SQLite:

1. **Teacher Schedule Conflict Check**:
   ```sql
   SELECT 1 FROM timetable WHERE teacher_id = ? AND day = ? AND slot = ?
   ```
   *If a row returns, the teacher has a regular class during this slot. Booking fails.*

2. **Room Timetable Conflict Check**:
   ```sql
   SELECT 1 FROM timetable WHERE room_id = ? AND day = ? AND slot = ?
   ```
   *If a row returns, the room is occupied by a scheduled class. Booking fails.*

3. **Double Booking Checks**:
   ```sql
   SELECT 1 FROM bookings WHERE teacher_id = ? AND date = ? AND slot = ? AND status = 'approved'
   SELECT 1 FROM bookings WHERE room_id = ? AND date = ? AND slot = ? AND status = 'approved'
   ```
   *If either row returns, the teacher or room is already committed to an approved booking. Booking fails.*

4. **Applying Reservation**:
   ```sql
   INSERT INTO bookings (teacher_id, room_id, date, slot, status) VALUES (?, ?, ?, ?, 'approved')
   ```
   *Commit the booking as approved.*

5. **Stack and Linked List Updates**:
   ```cpp
   undoStack.push(Booking(tid, roomId, date, sn));
   if (!roomHistories.count(roomId)) roomHistories[roomId] = new BookingHistory();
   roomHistories[roomId]->append(date + " slot " + std::to_string(sn));
   ```

---

## 6. Free Slot Finding Workflow

The **Free Slot Finding Workflow** lists available rooms for a given slot. It queries the permanent `timetable` and any active dynamic reservations in `bookings`.

### High-Level Workflow Diagram

```
[UI: User inputs Day & Slot OR clicks "Today All Slots"]
       │
       ▼
[GET /free_rooms?day=MON&slot=3]
       │
       ├──► 1. Query "rooms" Table: Get all registered rooms (IDs and names)
       │       └── Store in Hash Map: allRooms[room_id] = room_name
       │
       ├──► 2. Query "timetable" Table: Get rooms busy in the weekly schedule
       │       └── SELECT room_id FROM timetable WHERE day = 'MON' AND slot = 3
       │       └── Insert into std::set<int> busyRooms
       │
       ├──► 3. Query "bookings" Table: Get rooms reserved for this specific date/slot
       │       └── SELECT room_id FROM bookings WHERE date = 'MON' AND slot = 3 AND status = 'approved'
       │       └── Insert into std::set<int> busyRooms
       │
       ├──► 4. Calculate Difference:
       │       └── For each room in allRooms Map:
       │             └── Check if room_id is in busyRooms Set (O(1) search)
       │             └── If NOT in set ──► add to freeList vector
       │
       ▼
[Return JSON Result] ──► UI renders cards of free rooms
```

### Analysis of the Single-Slot Query (`/free_rooms`)
* **Complexity**:
  - $N$ = total number of classrooms, $M$ = number of busy entries.
  - Querying all rooms takes $O(N)$ insertion into the `allRooms` map.
  - Extracting scheduled and booked rooms adds elements to a `std::set`. In C++, `std::set` is implemented as a Red-Black Tree, making lookups and insertions $O(\log M)$.
  - We loop through the $N$ total rooms and check their presence in the `busy` set. Each check takes $O(\log M)$ time, resulting in an overall time complexity of $O(N \log M)$. This handles slot lookups in milliseconds.

### Analysis of the All-Day Query (`/free_rooms_today`)
- Used on the primary dashboard and free rooms view.
- Resolves all classrooms and cross-references them against active slots for the current weekday.
- Iterates from slot 1 to 10. For each slot, it uses a set-subtraction method to find available rooms.
- The C++ backend returns a pre-sorted array of slots, which the frontend parses into visual timelines.

---

## 7. Authentication & Session Handling

The application uses an in-memory session architecture tied to client-side cookie stores:

```mermaid
sequenceDiagram
    autonumber
    actor Teacher as Web Browser / Teacher
    participant Server as server.h SimpleServer
    participant DB as SQLite3 (teachers Table)
    participant Session as session.h Session Store

    Teacher->>Server: POST /api/login {"name": "...", "password": "..."}
    Server->>DB: Search teacher name & check password
    alt Credentials Invalid
        DB-->>Server: No records / password mismatch
        Server-->>Teacher: Return Fail JSON: {"status": "failed"}
    else Credentials Valid
        DB-->>Server: Return teacher_id and department
        Server->>Session: createSession(teacher_id, name)
        Note over Session: Generate 32-char hex string<br/>Insert token -> teacher_id Map<br/>Insert token -> name Map
        Session-->>Server: Return generated token
        Server-->>Teacher: HTTP 200 OK + Set-Cookie: fs_session=token (HttpOnly)
    end

    Note over Teacher, Server: Subsequent Protected Requests (e.g. GET /dashboard)
    Teacher->>Server: GET /dashboard (includes fs_session Cookie)
    Server->>Session: getSessionTeacherId(token)
    alt Token valid
        Session-->>Server: Return teacher_id
        Server-->>Teacher: Serve dashboard.html
    else Token invalid / missing
        Session-->>Server: Return -1
        Server-->>Teacher: Redirect to /login
    end
```

### Key Technical Details

1. **Token Generation** (`models/session.h`):
   - Computes a random 32-character hexadecimal string using a seed based on the system epoch timer:
     ```cpp
     std::string generateToken() {
         srand((unsigned int)time(0) + rand());
         std::ostringstream ss;
         for (int i = 0; i < 8; i++) {
             ss << std::hex << std::setw(4) << std::setfill('0') << (rand() % 0xFFFF);
         }
         return ss.str();
     }
     ```

2. **HttpOnly Cookies**:
   - When a session is initialized, the server responds with a `Set-Cookie` header containing `fs_session=<token>; Path=/; HttpOnly`.
   - The `HttpOnly` flag prevents client-side cross-site scripting (XSS) attacks from reading the session token via `document.cookie`.

3. **Memory Store**:
   - The backend maintains two standard Hash Maps to store session metadata:
     - `std::map<std::string, int> sessionToTeacher` (resolves session token -> `teacher_id`)
     - `std::map<std::string, std::string> sessionToName` (resolves session token -> teacher name)
   - Lookup, creation, and deletion operations run in $O(\log S)$ time, where $S$ is the number of active logged-in sessions.

4. **Security Profile**:
   - Password checks are executed using prepared SQLite statements (`sqlite3_prepare_v2` and `sqlite3_bind_text`), protecting the system against SQL injection attacks.

---

## 8. Frontend Interface & UI Layouts

The frontend views use **Vanilla CSS** and **TailwindCSS** to build a modern, high-performance UI:

- **Glassmorphism Theme**: Main cards feature semi-transparent glass styles with backdrop blur:
  ```css
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  ```
- **Dark Mode Aesthetic**: A color palette of deep slates and indigo accents (`#0f172a`, `#1e293b`, `#6366f1`) provides high contrast and reduces eye strain.
- **Dynamic Asynchronous UI**: Pages use the native Javascript `fetch` API to retrieve JSON data from the backend. The DOM is updated dynamically without full page reloads, providing a smooth user experience.
