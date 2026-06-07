import type { Venue } from "../types";

export const venues: Venue[] = [
  {
    id: "1",
    name: "LT-101",
    type: "Lecture Theatre",
    capacity: 120,
    features: ["Projector", "Smart Board", "AC"],
  },
  {
    id: "2",
    name: "LT-205",
    type: "Lecture Theatre",
    capacity: 150,
    features: ["Projector", "Smart Board", "AC", "Audio System"],
  },
  {
    id: "3",
    name: "Computer Lab 1",
    type: "Lab",
    capacity: 45,
    features: ["Computers", "Projector", "AC"],
  },
  {
    id: "4",
    name: "Computer Lab 3",
    type: "Lab",
    capacity: 60,
    features: ["Computers", "Projector", "Whiteboard", "AC"],
  },
  {
    id: "5",
    name: "Physics Lab 1",
    type: "Lab",
    capacity: 30,
    features: ["Lab Equipment", "Projector"],
  },
  {
    id: "6",
    name: "Seminar Hall A",
    type: "Seminar Hall",
    capacity: 200,
    features: ["Projector", "Audio System", "AC"],
  },
  {
    id: "7",
    name: "Room 305",
    type: "Classroom",
    capacity: 60,
    features: ["Projector", "Whiteboard", "AC"],
  },
  {
    id: "8",
    name: "Room 402",
    type: "Classroom",
    capacity: 40,
    features: ["Whiteboard", "AC"],
  },
  {
    id: "9",
    name: "Workshop Room B",
    type: "Workshop Room",
    capacity: 50,
    features: ["Tools", "Benches", "High Voltage Power"],
  },
  {
    id: "10",
    name: "Room 102",
    type: "Classroom",
    capacity: 50,
    features: ["Whiteboard", "AC"],
  }
];
