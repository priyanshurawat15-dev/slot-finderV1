import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="container mx-auto flex flex-col md:flex-row items-center justify-between p-6 gap-4">
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} College Free Slot Finder. All rights reserved.
        </p>
        <nav className="flex items-center gap-6 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground transition-colors">Help</Link>
          <Link to="/" className="hover:text-foreground transition-colors">Privacy</Link>
          <Link to="/" className="hover:text-foreground transition-colors">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
