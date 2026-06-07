export type VenueType = 'Classroom' | 'Lab' | 'Lecture Theatre' | 'Seminar Hall' | 'Workshop Room';

export interface Venue {
  id: string;
  name: string;
  type: VenueType;
  capacity: number;
  features: string[];
  imageUrl?: string;
}

export type BookingStatus = 'Confirmed' | 'Pending' | 'Cancelled';

export interface Booking {
  id: string;
  venueId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  purpose: string;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
}
