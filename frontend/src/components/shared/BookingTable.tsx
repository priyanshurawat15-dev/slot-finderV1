import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import type { Booking } from "@/types";
import { venues } from "@/data/venues";

interface BookingTableProps {
  bookings: Booking[];
}

export default function BookingTable({ bookings }: BookingTableProps) {
  const statusColor = (status: Booking["status"]) => {
    switch (status) {
      case "Confirmed":
        return "bg-green-500/10 text-green-700 hover:bg-green-500/20";
      case "Pending":
        return "bg-yellow-500/10 text-yellow-700 hover:bg-yellow-500/20";
      case "Cancelled":
        return "bg-red-500/10 text-red-700 hover:bg-red-500/20";
      default:
        return "";
    }
  };

  return (
    <div className="rounded-md border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Venue</TableHead>
            <TableHead>Purpose</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookings.map((booking) => {
            const venue = venues.find(v => v.id === booking.venueId);
            return (
            <TableRow key={booking.id}>
              <TableCell className="font-medium">{venue?.name || "Unknown Venue"}</TableCell>
              <TableCell>{booking.purpose}</TableCell>
              <TableCell>{booking.date}</TableCell>
              <TableCell>{booking.startTime} - {booking.endTime}</TableCell>
              <TableCell>
                <Badge className={statusColor(booking.status)} variant="outline">
                  {booking.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <Button variant="ghost" size="sm">Details</Button>
              </TableCell>
            </TableRow>
          )})}
          {bookings.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                No bookings found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
