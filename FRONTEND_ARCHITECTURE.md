# Frontend Architecture (SaaS MVP)

## Tech Stack
- **Framework:** React + TypeScript (Vite)
- **Styling:** TailwindCSS + Shadcn/UI
- **Data Fetching & Caching:** React Query
- **State Management:** Zustand
- **Routing:** React Router

---

## 1. Folder Structure
A feature-based module structure will be used to ensure scalability and maintainability as the MVP grows.

```
src/
├── assets/         # Static assets (images, icons, fonts)
├── components/     # Reusable UI components (Shadcn UI, buttons, inputs, modals)
├── config/         # Global configurations (environment variables, constants)
├── features/       # Feature-based modules (each contains its own components, hooks, api, etc.)
│   ├── auth/
│   ├── dashboard/
│   ├── rooms/
│   ├── timetable/
│   ├── free-slot-finder/
│   ├── bookings/
│   └── profile/
├── hooks/          # Global custom hooks
├── layouts/        # Page layouts (Main, Auth, Dashboard)
├── lib/            # Utility configurations (axios instance, tailwind merge, utils)
├── pages/          # Route components (compose features and layouts)
├── routes/         # Routing configurations and guards
├── services/       # Global API services or third-party integrations
├── store/          # Global Zustand stores (UI state, auth state)
├── types/          # Global TypeScript interfaces and types
└── utils/          # Helper functions and formatters
```

---

## 2. Routing Architecture
Routing is handled by **React Router**, utilizing nested routes and route guards.

- **Public Routes:** Login.
- **Protected Routes:** Dashboard, Rooms, Timetable, Free Slot Finder, Bookings, Profile.

```text
/                   -> Redirects to /dashboard or /login based on auth status
/login              -> Login Page
/dashboard          -> Dashboard Page
/rooms              -> Rooms List & Details
/timetable          -> Timetable View
/free-slot-finder   -> Free Slot Finder Interface
/bookings           -> User's Bookings
/profile            -> User Profile & Settings
```

- **Route Guards:** A `ProtectedRoute` wrapper component will verify the authentication state and redirect unauthenticated users to `/login`.

---

## 3. Authentication Flow
Authentication will rely on JWT (JSON Web Tokens) or session cookies.

1. **Login:** User submits credentials via the Login form.
2. **API Call:** Credentials sent to backend. On success, backend returns a token.
3. **Storage:** Token is stored securely (HttpOnly cookies preferred, or in localStorage for MVP).
4. **State Update:** Zustand `useAuthStore` updates the user state (`isAuthenticated: true`, `user: UserProfile`).
5. **Redirection:** User is redirected to `/dashboard`.
6. **Persistence:** On app load, a global hook validates the token/session to persist the auth state.
7. **Logout:** Clears tokens/cookies, resets Zustand state, and redirects to `/login`.

---

## 4. API Integration Strategy
- **Client:** `axios` instance configured in `src/lib/axios.ts`.
- **Interceptors:**
  - **Request Interceptor:** Attaches Authorization headers (Bearer token).
  - **Response Interceptor:** Handles global error responses (e.g., 401 Unauthorized for token refresh or automated logout).
- **Endpoint Structure:** API calls are organized per feature (e.g., `src/features/rooms/api/`).

---

## 5. React Query Usage Strategy
**React Query** will be used for all asynchronous server state management, data fetching, and caching.

- **Queries (`useQuery`):** For fetching data (e.g., getting rooms, timetable, bookings). Data is cached, re-fetched on window focus, and deduplicated.
- **Mutations (`useMutation`):** For modifying data (e.g., creating a booking, updating profile).
- **Invalidation:** After successful mutations, relevant queries are invalidated using `queryClient.invalidateQueries()` to trigger automatic refetches.
- **Custom Hooks:** React Query logic is abstracted into custom hooks within feature directories (e.g., `useGetRooms`, `useCreateBooking`).

---

## 6. Zustand State Management Strategy
**Zustand** will handle minimal global client state (UI state and Auth state). Server state is left entirely to React Query.

- **Auth Store (`useAuthStore`):** Stores current user details, roles, and auth status.
- **UI Store (`useUIStore`):** Manages global UI elements like sidebar toggles, theme preferences (light/dark mode), or global modal states.
- **Form/Local State:** Handled locally within components using `useState` or `useForm`.

---

## 7. Page Architecture
Pages act as structural containers that compose layouts, fetch required data, and render feature components.

- **Structure:** `src/pages/PageName.tsx`
- **Responsibility:**
  - Define the page layout.
  - Utilize React Query hooks to fetch page-level data.
  - Pass data and callbacks as props to feature-specific presentational components.
  - Handle page-level loading and error states.

---

## 8. Component Architecture
Components are divided into two main categories:

- **UI Components (`src/components/`):** Dumb, reusable, and stateless components heavily utilizing Shadcn/UI and TailwindCSS (e.g., `Button`, `Card`, `Dialog`).
- **Feature Components (`src/features/{feature}/components/`):** Smart components specific to a domain. They encapsulate their own logic, utilize domain-specific React Query hooks, and compose UI components.

---

## 9. Layout Architecture
Layouts define the outer shell of the application to prevent redundant code across pages.

- **AuthLayout:** Minimal layout for the Login page (e.g., centered form, background graphic).
- **DashboardLayout:** Main layout for protected routes. Includes:
  - **Sidebar/Navigation:** Links to Dashboard, Rooms, Timetable, Slot Finder, Bookings, Profile.
  - **Header/Topbar:** User avatar, global actions, breadcrumbs.
  - **Main Content Area:** Renders nested route components via React Router's `<Outlet />`.

---

## 10. Form Validation Strategy
- **Library:** `react-hook-form` integrated with `zod` for schema validation.
- **Approach:**
  - Define Zod schemas for every form (e.g., `loginSchema`, `bookingSchema`).
  - Use the `zodResolver` to connect the schema to `react-hook-form`.
  - Display validation errors using Shadcn/UI form components.
  - Keeps form state performant and prevents unnecessary re-renders.

---

## 11. Error Handling Strategy
- **Global Error Boundary:** Catches unhandled React rendering errors and displays a generic fallback UI.
- **API Errors:**
  - Axios interceptors catch global HTTP errors (e.g., toast notification for 500 errors, redirect on 401).
  - React Query's `onError` callbacks handle specific request errors, displaying targeted toast notifications (using Shadcn/UI toast).
- **Form Errors:** Validated via Zod and displayed inline beneath input fields.

---

## 12. Loading and Skeleton States
- **Initial Load:** A global fallback loader while authenticating or fetching core data.
- **Component Level:**
  - Use **Skeleton** components (Shadcn/UI skeleton) reflecting the layout of the content being fetched.
  - Display skeletons conditionally based on React Query's `isLoading` state.
  - Disable buttons and show spinner icons during mutations (`isPending` state).
