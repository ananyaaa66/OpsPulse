# OpsPulse

MERN-stack service, deployment, and production incident management application.

## Architecture

- **`server/`** — Node.js, Express (CommonJS), Mongoose/MongoDB, Zod, JWT (HTTP-only cookies), `bcrypt`, `helmet`, `express-rate-limit`, Jest + Supertest.
- **`client/`** — React, Vite, Tailwind CSS, React Router, Axios (`withCredentials: true`), TanStack Query, React Hook Form + Zod, Lucide React, Recharts, Vitest + React Testing Library.

## Backend Setup (`server/`)

1. Copy `server/.env.example` to `server/.env` and configure `MONGODB_URI`, `JWT_SECRET` (at least 32 characters), and `CLIENT_ORIGIN`.
2. Install dependencies:
   ```bash
   cd server
   npm install
   ```
3. Run development server:
   ```bash
   npm run dev
   ```
4. Run production server:
   ```bash
   npm start
   ```
5. Run backend unit and integration tests:
   ```bash
   npm test
   ```
6. Health check:
   `GET http://localhost:5000/api/health`

## Frontend Setup (`client/`)

1. Optionally copy `client/.env.example` to `client/.env` (leave `VITE_API_BASE_URL` empty in local dev so Vite proxies `/api` to `http://localhost:5000`).
2. Install dependencies:
   ```bash
   cd client
   npm install
   ```
3. Run development server (`http://localhost:5173`):
   ```bash
   npm run dev
   ```
4. Run frontend tests:
   ```bash
   npm test
   ```
5. Build for production:
   ```bash
   npm run build
   ```
