import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { MapPin, Users, Info } from "lucide-react";
import { useState } from "react";

export default function BookVenue() {
  const [date, setDate] = useState<Date | undefined>(new Date());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Book Venue</h1>
        <p className="text-muted-foreground mt-1">
          Reserve a classroom, lab, or seminar hall for your session.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Booking Details</CardTitle>
              <CardDescription>Fill in the details for your session.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="purpose">Purpose / Subject</Label>
                <Input id="purpose" placeholder="e.g. Data Structures Lab" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start-time">Start Time</Label>
                  <Input id="start-time" type="time" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-time">End Time</Label>
                  <Input id="end-time" type="time" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="attendees">Expected Attendees</Label>
                <Input id="attendees" type="number" placeholder="e.g. 60" />
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <div className="border rounded-md p-2 w-fit">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    className="rounded-md"
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button className="w-full">Confirm Booking</Button>
            </CardFooter>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Selected Venue</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md bg-muted h-32 flex items-center justify-center">
                <span className="text-muted-foreground">Venue Image</span>
              </div>
              <div>
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  Computer Lab 3
                </h3>
                <p className="text-sm text-muted-foreground">Lab</p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4" /> Capacity: 60
              </div>
              <div className="bg-primary/10 p-3 rounded-md text-sm text-primary flex gap-2">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <p>This lab is equipped with 60 PCs, a projector, and central AC.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
