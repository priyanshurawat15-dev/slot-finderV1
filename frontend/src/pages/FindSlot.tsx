import { useState } from "react";
import SearchFilters from "@/components/shared/SearchFilters";
import RoomCard from "@/components/shared/RoomCard";
import { venues } from "@/data/venues";
import type { Venue } from "@/types";

export default function FindSlot() {
  // Filter state
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [venueType, setVenueType] = useState("all");

  // Resulting venues after applying filters
  const [filteredVenues, setFilteredVenues] = useState<Venue[]>(venues);

  const onSearch = () => {
    // Simple filtering based on venue type; date/time could be used later when schedule data is added.
    const filtered = venues.filter((v) => {
      if (venueType && venueType !== "all") {
        return v.type === venueType;
      }
      return true;
    });
    setFilteredVenues(filtered);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Find a Slot</h1>
        <p className="text-muted-foreground mt-1">
          Search available classrooms, labs, and venues across the campus.
        </p>
      </div>

      <SearchFilters
        date={date}
        setDate={setDate}
        startTime={startTime}
        setStartTime={setStartTime}
        endTime={endTime}
        setEndTime={setEndTime}
        venueType={venueType}
        setVenueType={setVenueType}
        onSearch={onSearch}
      />

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Available Venues</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVenues.map((venue) => (
            <RoomCard
              key={venue.id}
              id={venue.id}
              name={venue.name}
              type={venue.type}
              capacity={venue.capacity}
              features={venue.features}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
