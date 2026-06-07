# Classroom & Room Reservation Platform

## Overview
save the folder and push in github

A production‑ready, multi‑tenant SaaS solution for managing classroom schedules, room reservations, and teacher timetables. Built with a modern web stack:

- **Frontend** – React, TypeScript, Vite, TailwindCSS, and Shadcn UI for a responsive, accessible UI.
- **Backend** – NestJS (Node.js) with Prisma ORM, PostgreSQL for reliable data storage, JWT‑based authentication, and role‑based access control.
- **Architecture** – Simple folder layout (`/frontend`, `/backend`, `/docs`) that separates concerns while remaining easy to develop, test, and deploy.

The platform supports:
- Conflict‑free room booking with real‑time free‑slot discovery.
- Teacher‑centric timetables and weekly schedule management.
- Multi‑tenant isolation, allowing multiple institutions to operate independently.
- Secure authentication (local credentials, Google OAuth) and fine‑grained permissions.

## Repository Structure

```
/ (root)
├─ frontend/      # React SPA (Vite, Tailwind, Shadcn UI)
├─ backend/       # NestJS API + Prisma ORM
├─ docs/          # Architecture, specifications, and design documents
├─ .gitignore
├─ README.md
└─ (future root scripts and configs)
```

## Prerequisites

- **Node.js** (v20 or later) with npm or pnpm
- **PostgreSQL** (v15+) – a database instance for the backend
- **Git** – to clone the repository
- **Docker** (optional) – for running PostgreSQL in a container during development

## Setup & Development

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd daa-project-3-main
   ```
2. **Install root dependencies**
   ```bash
   npm install   # or pnpm install
   ```
3. **Configure environment variables**
   - Copy the example file and fill in your values:
     ```bash
     cp .env.example .env
     ```
   - Required keys include `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and Google OAuth credentials.

### Running the Application

- **Backend**
  ```bash
  cd backend
  npm run start:dev   # starts NestJS with hot‑reloading
  ```
- **Frontend**
  ```bash
  cd frontend
  npm run dev         # starts Vite dev server (http://localhost:5173)
  ```
- The frontend is configured to proxy API requests to the backend (default `http://localhost:3000/api`). Adjust the proxy in `vite.config.ts` if needed.

### Building for Production

- **Backend**
  ```bash
  cd backend
  npm run build       # compiles TypeScript to the /dist folder
  ```
- **Frontend**
  ```bash
  cd frontend
  npm run build       # generates optimized static assets in /dist
  ```
- Deploy the backend (e.g., to a cloud provider) and serve the built frontend assets via a CDN or static‑file server.

## Portfolio & Production Readiness

- **Scalable architecture** – Clean separation of concerns, easy to containerise and scale horizontally.
- **Security best practices** – JWT authentication, HTTP‑only refresh cookies, role‑based guards, and input validation.
- **Maintainable codebase** – TypeScript strict mode, shared type definitions, and well‑documented modules.
- **CI/CD ready** – Scripts for linting, testing, and building fit seamlessly into automated pipelines.

---

*This repository is intended as a showcase of a real‑world SaaS application, demonstrating modern full‑stack development practices.*
