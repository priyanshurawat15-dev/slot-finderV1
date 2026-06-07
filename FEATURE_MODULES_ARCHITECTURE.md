# Phase 4: Core Feature Modules Specification (Feature Architecture)

This document specifies the technical architecture, domain rules, API designs, database transactions, and error handling for the core business features of the SaaS platform: **RoomsModule**, **TimetableModule**, **BookingsModule**, and **DashboardModule**.

---

## 1. RoomsModule Specification

### 1.1 Responsibilities
* Manages classroom and laboratory inventories (names, capacity thresholds, room categories).
* Exposes read operations to fetch available rooms.

### 1.2 Endpoints & Controllers
* **`GET /api/rooms`**: Returns a list of all rooms registered to the tenant.
* **`GET /api/rooms/:id`**: Fetches details for a specific classroom.
* **`POST /api/rooms`** (Admin): Creates a new classroom.
* **`PATCH /api/rooms/:id`** (Admin): Updates classroom configurations.

### 1.3 DTOs & Validation Rules
* **`CreateRoomDto`**:
  * `name`: String, required, non-empty (e.g. `"CR 101"`).
  * `type`: Enum `RoomType` (default `"CLASSROOM"`).
  * `capacity`: Integer, required, minimum value of 1.

### 1.4 Business Logic & Prisma Mappings
* **Prisma Read**:
  ```typescript
  // Fetching tenant isolated classrooms
  this.prisma.room.findMany({
    where: { institutionId: tenant.id },
    orderBy: { name: 'asc' }
  });
  ```
* **Error Scenarios**:
  * **Duplicate Room Name**: Creating a room with a duplicate name throws a unique constraint exception (`P2002`), which is mapped to `HTTP 409 Conflict`.
  * **Entity Not Found**: Requesting a non-existent room ID triggers `P2025`, mapped to `HTTP 404 Not Found`.

---

## 2. TimetableModule Specification

### 2.1 Responsibilities
* Stores the permanent weekly schedule (timetable baseline).
* Supports importing repeating timetables via CSV/JSON files.

### 2.2 Endpoints & Controllers
* **`GET /api/timetable/teacher/:id`**: Gets the full weekly timetable grid for a specific teacher.
* **`POST /api/timetable/import`** (Admin): Imports baseline repeating schedules.

### 2.3 DTOs & Validation Rules
* **`CreateTimetableDto`**:
  * `roomId`: UUID, required.
  * `teacherId`: UUID, required.
  * `day`: Enum `DayOfWeek` (`MON` through `SAT`).
  * `slot`: Integer, required, range 1 to 10.
  * `subject`: String, required, non-empty.
  * `section`: String, required.
* **`ImportTimetableDto`**:
  * Array of `CreateTimetableDto`, required.

### 2.4 Business Logic & Prisma Mappings
* **Overlapping Conflict Protection**:
  Prisma constraints block double-booking classrooms or teachers in the master schedule:
  ```prisma
  @@unique([roomId, day, slot])
  @@unique([teacherId, day, slot])
  ```
* **Error Scenarios**:
  * **Import Collisions**: If any schedule in the imported array violates unique slots, the transaction rolls back, returning `HTTP 409 Conflict`.
  * **Invalid Foreign Keys**: Importing schedules with non-existent `roomId` or `teacherId` triggers foreign key errors, returning `HTTP 400 Bad Request`.

---

## 3. BookingsModule (Special Focus Architecture)

### 3.1 Responsibilities
* Manages dynamic room reservations on exact calendar dates.
* Enforces real-time conflict checking against both the weekly schedule and active reservations.
* Manages the LIFO undo transaction stack.

### 3.2 Endpoints & Controllers
* **`POST /api/bookings`**: Submits a room reservation request.
* **`POST /api/bookings/undo`**: Reverts the teacher's most recent booking.
* **`GET /api/bookings/history/:roomId`**: Retrieves the reservation log history for a specific room.

### 3.3 DTOs & Validation Rules
* **`CreateBookingDto`**:
  * `roomId`: UUID, required.
  * `bookingDate`: ISO Date string (e.g. `"2026-05-29"`), required. Coerced to a JavaScript `Date` by the global pipe and written to PostgreSQL as a `DATE` type (`yyyy-mm-dd`).
  * `slot`: Integer, required, range 1 to 10.

---

### 3.4 Core Booking Algorithmic Flows

#### A. Room Availability Checking Flow
The check verifies if a classroom is occupied by comparing the requested date and slot against both standard schedules and dynamic bookings:

```typescript
// Pseudocode inside bookings.service.ts
async checkAvailability(roomId: string, teacherId: string, date: Date, slot: number, dayName: DayOfWeek) {
  // 1. Conflict Check: Is the Room occupied by a repeating class in the weekly timetable?
  const isRoomOccupiedInTimetable = await this.prisma.timetable.findUnique({
    where: { roomId_day_slot: { roomId, day: dayName, slot } }
  });
  if (isRoomOccupiedInTimetable) throw new ConflictException('Room is occupied by a scheduled class.');

  // 2. Conflict Check: Is the Teacher busy teaching a repeating class in the weekly timetable?
  const isTeacherOccupiedInTimetable = await this.prisma.timetable.findUnique({
    where: { teacherId_day_slot: { teacherId, day: dayName, slot } }
  });
  if (isTeacherOccupiedInTimetable) throw new ConflictException('Teacher has a scheduled class.');

  // 3. Conflict Check: Is the Room already reserved by another booking at this date/slot?
  const isRoomReserved = await this.prisma.booking.findUnique({
    where: { roomId_bookingDate_slot: { roomId, bookingDate: date, slot } }
  });
  if (isRoomReserved) throw new ConflictException('Room is already reserved.');

  // 4. Conflict Check: Has the Teacher already booked another room at this date/slot?
  const isTeacherReserved = await this.prisma.booking.findUnique({
    where: { teacherId_bookingDate_slot: { teacherId, bookingDate: date, slot } }
  });
  if (isTeacherReserved) throw new ConflictException('Teacher has an active reservation.');
}
```

#### B. Free Slot Finding Algorithm
Calculates available classrooms for a specific slot on a given date by subtracting busy rooms from the institutional inventory:

```
[Input: bookingDate (Date), slot (1-10), dayName (DayOfWeek)]
                     │
                     ▼
  1. Fetch all rooms in the institution
     └── SQL: SELECT id, name FROM rooms WHERE institution_id = ?
     └── Store in Map: allRooms[roomId] = roomName (O(N) mapping)
                     │
                     ▼
  2. Query occupied rooms in Timetable for day/slot
     └── SQL: SELECT room_id FROM timetable WHERE day = ? AND slot = ?
     └── Store in Set: busyRooms (O(log M) insertions)
                     │
                     ▼
  3. Query active bookings for date/slot
     └── SQL: SELECT room_id FROM bookings WHERE booking_date = ? AND slot = ?
     └── Insert into Set: busyRooms
                     │
                     ▼
  4. Subtract busy rooms from all rooms:
     For each room in allRooms Map:
       └── If roomId is NOT in busyRooms Set (O(1) average lookup)
             └── Add room to freeList array
                     │
                     ▼
[Output: Return freeList array] (Sub-millisecond query execution)
```

#### C. Booking Creation (ACID Transaction)
Executes within a secure database transaction (`prisma.$transaction`), ensuring reservation logs and audit histories are committed atomically:

```typescript
async createBooking(teacherId: string, roomId: string, date: Date, slot: number, tenantId: string) {
  const dayName = getDayOfWeekShortName(date); // Helper converting date to "MON", "TUE" etc.

  // Run availability check
  await this.checkAvailability(roomId, teacherId, date, slot, dayName);

  return this.prisma.$transaction(async (tx) => {
    // 1. Create the booking entry
    const booking = await tx.booking.create({
      data: {
        institutionId: tenantId,
        teacherId,
        roomId,
        bookingDate: date,
        slot,
        status: 'APPROVED'
      }
    });

    // 2. Append action log to BookingHistory (Audit Log)
    await tx.bookingHistory.create({
      data: {
        institutionId: tenantId,
        roomId,
        teacherId,
        action: 'CREATED',
        details: `Reserved Room ID ${roomId} for date ${date.toDateString()} at Slot ${slot}`
      }
    });

    return booking;
  });
}
```

#### D. LIFO Booking Cancellation (Undo Action)
Enables teachers to revert their most recent booking within a 30-minute window, updating database logs atomically:

```typescript
async undoLastBooking(teacherId: string, tenantId: string) {
  const timeLimit = new Date(Date.now() - 30 * 60 * 1000); // 30-minute expiration window

  // 1. Fetch the most recent booking made by the teacher within the time limit
  const lastBooking = await this.prisma.booking.findFirst({
    where: {
      teacherId,
      institutionId: tenantId,
      createdAt: { gte: timeLimit }
    },
    orderBy: { createdAt: 'desc' }
  });

  if (!lastBooking) throw new BadRequestException('No eligible bookings found to undo.');

  // 2. Delete the booking and log the cancellation in a transaction
  return this.prisma.$transaction(async (tx) => {
    // Delete the booking record (cascading deletes clean up dependent tables)
    await tx.booking.delete({ where: { id: lastBooking.id } });

    // Append "UNDONE" action to BookingHistory
    await tx.bookingHistory.create({
      data: {
        institutionId: tenantId,
        roomId: lastBooking.roomId,
        teacherId,
        action: 'UNDONE',
        details: `Cancelled reservation for room ${lastBooking.roomId} on date ${lastBooking.bookingDate.toDateString()} at Slot ${lastBooking.slot}`
      }
    });
  });
}
```

---

## 4. DashboardModule (Special Focus Architecture)

### 4.1 Responsibilities
* Provides consolidated summaries, daily schedules, upcoming bookings, and stats cards for the authenticated teacher.

### 4.2 Endpoints & Controllers
* **`GET /api/dashboard/teacher`** (Protected): Retrieves personalized statistics, schedule timelines, and reservation details.

### 4.3 Services & Aggregations

#### A. Today's Classes List
* Gets the teacher's scheduled classes for the current calendar day:
  ```typescript
  const today = getDayOfWeekShortName(new Date()); // e.g. "MON"
  const classes = await this.prisma.timetable.findMany({
    where: { teacherId, day: today },
    include: { room: true },
    orderBy: { slot: 'asc' }
  });
  ```

#### B. Upcoming Reservations
* Gets the teacher's active reservations scheduled for today or future dates:
  ```typescript
  const startOfToday = getStartOfTodayDate(); // Extracts midnight time boundary
  const reservations = await this.prisma.booking.findMany({
    where: {
      teacherId,
      bookingDate: { gte: startOfToday },
      status: 'APPROVED'
    },
    include: { room: true },
    orderBy: { bookingDate: 'asc', slot: 'asc' }
  });
  ```

#### C. Statistics Metrics
* Aggregates statistics metrics:
  1. **Classes Today**: Count of `timetable` rows where `teacherId` matches and `day` is today.
  2. **My Active Bookings**: Count of future approved reservations booked by the teacher.
  3. **Vacant Classrooms Now**: Count of unoccupied classrooms for the current calendar day's active slot.
