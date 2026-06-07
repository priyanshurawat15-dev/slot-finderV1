import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, Monitor, Projector } from "lucide-react";
import { Link } from "react-router-dom";

import type { Venue } from "@/types";

export default function RoomCard({ id, name, type, capacity, features }: Venue) {
  return (
    <Card className="flex flex-col overflow-hidden transition-all hover:shadow-md">
      <div className="h-40 bg-muted flex items-center justify-center">
        {/* Placeholder for room image */}
        <span className="text-muted-foreground">Room Image</span>
      </div>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl">{name}</CardTitle>
          <Badge variant="secondary">{type}</Badge>
        </div>
        <CardDescription className="flex items-center gap-1 mt-1">
          <Users className="h-4 w-4" /> Capacity: {capacity}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <div className="flex flex-wrap gap-2">
          {features.map((feature, i) => (
            <Badge key={i} variant="outline" className="text-xs font-normal">
              {feature.includes('Projector') && <Projector className="h-3 w-3 mr-1" />}
              {feature.includes('Computers') && <Monitor className="h-3 w-3 mr-1" />}
              {feature}
            </Badge>
          ))}
        </div>
      </CardContent>
      <CardFooter>
        <Button className="w-full" asChild>
          <Link to={`/book-venue?venueId=${id}`}>Book Venue</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
