import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Search } from "lucide-react";

interface SearchFiltersProps {
  date: string;
  setDate: (val: string) => void;
  startTime: string;
  setStartTime: (val: string) => void;
  endTime: string;
  setEndTime: (val: string) => void;
  venueType: string;
  setVenueType: (val: string) => void;
  onSearch: () => void;
}

export default function SearchFilters({
  date, setDate,
  startTime, setStartTime,
  endTime, setEndTime,
  venueType, setVenueType,
  onSearch
}: SearchFiltersProps) {
  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="start-time">Start Time</Label>
            <Input id="start-time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="end-time">End Time</Label>
            <Input id="end-time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="venue-type">Venue Type</Label>
            <Select value={venueType} onValueChange={setVenueType}>
              <SelectTrigger id="venue-type">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="Classroom">Classroom</SelectItem>
                <SelectItem value="Lab">Lab</SelectItem>
                <SelectItem value="Lecture Theatre">Lecture Theatre (LT)</SelectItem>
                <SelectItem value="Seminar Hall">Seminar Hall</SelectItem>
                <SelectItem value="Workshop Room">Workshop Room</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button className="w-full" onClick={onSearch}>
            <Search className="mr-2 h-4 w-4" />
            Search Slots
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
