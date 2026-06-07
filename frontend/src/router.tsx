import { createBrowserRouter, RouterProvider } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import Home from "./pages/Home";
import FindSlot from "./pages/FindSlot";
import BookVenue from "./pages/BookVenue";
import MyBookings from "./pages/MyBookings";
import Profile from "./pages/Profile";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />, // includes NavBar and Outlet
    children: [
      { index: true, element: <Home /> },
      { path: "find-slot", element: <FindSlot /> },
      { path: "book-venue", element: <BookVenue /> },
      { path: "my-bookings", element: <MyBookings /> },
      { path: "profile", element: <Profile /> },
    ],
  },
]);

// Exporting a component for convenience if needed elsewhere
export default function AppRouter() {
  return <RouterProvider router={router} />;
}
