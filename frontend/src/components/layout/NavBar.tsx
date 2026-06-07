import { NavLink, Link } from "react-router-dom";
import { BookOpen, Search, User, Calendar, LayoutDashboard } from "lucide-react";
import { cn } from "@/lib/utils";

export default function NavBar() {
  const linkClass = "flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors text-muted-foreground hover:bg-accent hover:text-accent-foreground";
  const activeClass = "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground";

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center px-4">
        <Link to="/" className="mr-6 flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary" />
          <span className="hidden font-bold sm:inline-block">Free Slot Finder</span>
        </Link>
        <div className="flex flex-1 items-center space-x-2">
          <NavLink to="/" className={({ isActive }) => cn(linkClass, isActive && activeClass)}>
            <LayoutDashboard className="h-4 w-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </NavLink>
          <NavLink to="/find-slot" className={({ isActive }) => cn(linkClass, isActive && activeClass)}>
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Find Slot</span>
          </NavLink>
          <NavLink to="/book-venue" className={({ isActive }) => cn(linkClass, isActive && activeClass)}>
            <BookOpen className="h-4 w-4" />
            <span className="hidden sm:inline">Book Venue</span>
          </NavLink>
          <NavLink to="/my-bookings" className={({ isActive }) => cn(linkClass, isActive && activeClass)}>
            <Calendar className="h-4 w-4" />
            <span className="hidden sm:inline">My Bookings</span>
          </NavLink>
        </div>
        <div className="ml-auto flex items-center space-x-2">
          <NavLink to="/profile" className={({ isActive }) => cn(linkClass, isActive && activeClass)}>
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">Profile</span>
          </NavLink>
        </div>
      </div>
    </nav>
  );
}
