import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Clock, MapPin } from "lucide-react";

import type { Booking } from "@/types";

export default function BookingCard({ venueId, date, startTime, endTime, status, purpose }: Booking) {
  const statusColor = {
    Confirmed: "bg-green-500/10 text-green-700 hover:bg-green-500/20",
    Pending: "bg-yellow-500/10 text-yellow-700 hover:bg-yellow-500/20",
    Cancelled: "bg-red-500/10 text-red-700 hover:bg-red-500/20",
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <CardTitle className="text-lg flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            Venue ID: {venueId}
          </CardTitle>
          <Badge className={statusColor[status]} variant="outline">{status}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-2 text-sm text-muted-foreground">
          <div className="flex items-center gap-2 font-medium text-foreground">
            {purpose}
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" /> {date}
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" /> {startTime} - {endTime}
          </div>
        </div>
      </CardContent>
      <CardFooter className="pt-0">
        <Button variant="outline" className="w-full">View Details</Button>
      </CardFooter>
    </Card>
  );
}
