import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BookingTable from "@/components/shared/BookingTable";
import { bookings as allBookings } from "@/data/bookings";

export default function MyBookings() {
  const now = new Date();
  const upcomingBookings = allBookings.filter(b => new Date(b.date) >= now);
  const pastBookings = allBookings.filter(b => new Date(b.date) < now);


  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Bookings</h1>
        <p className="text-muted-foreground mt-1">
          View and manage your faculty bookings.
        </p>
      </div>

      <Tabs defaultValue="upcoming" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming">
          <BookingTable bookings={upcomingBookings} />
        </TabsContent>
        <TabsContent value="past">
          <BookingTable bookings={pastBookings} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
