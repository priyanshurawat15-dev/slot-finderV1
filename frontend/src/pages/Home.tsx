import StatsCard from "@/components/shared/StatsCard";
import RoomCard from "@/components/shared/RoomCard";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { BookOpen, Monitor, Calendar, Users } from "lucide-react";

export default function Home() {
  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="bg-primary text-primary-foreground rounded-xl p-8 md:p-12 text-center md:text-left flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-4 max-w-2xl">
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
            Find the Perfect Space for Your Next Class
          </h1>
          <p className="text-primary-foreground/80 text-lg">
            Easily locate and book available classrooms, labs, seminar halls, and workshop venues across the campus.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 justify-center md:justify-start">
            <Button size="lg" variant="secondary" asChild>
              <Link to="/find-slot">Find a Slot Now</Link>
            </Button>
            <Button size="lg" variant="outline" className="bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary" asChild>
              <Link to="/my-bookings">View My Bookings</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Available Classrooms" value="24" icon={BookOpen} description="Free right now" />
        <StatsCard title="Available Labs" value="8" icon={Monitor} description="Free right now" />
        <StatsCard title="Available Seminar Halls" value="3" icon={Users} description="Free right now" />
        <StatsCard title="Today's Bookings" value="12" icon={Calendar} description="Scheduled for today" />
      </section>

      {/* Featured Venues Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Popular Venues Available</h2>
          <Button variant="ghost" asChild>
            <Link to="/find-slot">View all</Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <RoomCard 
            id="1" 
            name="LT-101" 
            type="Lecture Theatre" 
            capacity={120} 
            features={["Projector", "Smart Board", "AC"]} 
          />
          <RoomCard 
            id="2" 
            name="Computer Lab 3" 
            type="Lab" 
            capacity={60} 
            features={["Computers", "Projector", "Whiteboard"]} 
          />
          <RoomCard 
            id="3" 
            name="Seminar Hall A" 
            type="Seminar Hall" 
            capacity={200} 
            features={["Projector", "Audio System", "AC"]} 
          />
        </div>
      </section>
    </div>
  );
}
