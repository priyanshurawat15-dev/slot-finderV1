import type { Booking } from "../types";

export const bookings: Booking[] = [
  {
    id: "b1",
    venueId: "4", // Computer Lab 3
    date: "2026-06-01",
    startTime: "10:00",
    endTime: "12:00",
    status: "Confirmed",
    purpose: "Data Structures Lab"
  },
  {
    id: "b2",
    venueId: "1", // LT-101
    date: "2026-06-02",
    startTime: "14:00",
    endTime: "16:00",
    status: "Pending",
    purpose: "Algorithms Guest Lecture"
  },
  {
    id: "b3",
    venueId: "8", // Room 402
    date: "2026-05-25",
    startTime: "09:00",
    endTime: "10:00",
    status: "Confirmed",
    purpose: "Math Tutorial"
  },
  {
    id: "b4",
    venueId: "6", // Seminar Hall A
    date: "2026-05-20",
    startTime: "11:00",
    endTime: "13:00",
    status: "Cancelled",
    purpose: "Faculty Meeting"
  },
  {
    id: "b5",
    venueId: "3", // Computer Lab 1
    date: "2026-06-01",
    startTime: "09:00",
    endTime: "11:00",
    status: "Confirmed",
    purpose: "Database Systems Lab"
  }
];
