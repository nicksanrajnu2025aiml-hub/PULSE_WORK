# PulseWorks AI

PulseWorks AI is a production-oriented full-stack task management and AI document intelligence workspace built with **React + Vite + Tailwind CSS** on the frontend and **Node.js + Express + MongoDB (Mongoose)** on the backend.

---

## Folder Structure

```text
pulseworks-ai/
  server/
    config/          # Environment loader & MongoDB connection
    controllers/     # Auth, Tasks, Attachments, AI, and Admin business logic
    middleware/      # JWT auth, RBAC, Multer PNG/JPG & document uploads, error handler
    models/          # Mongoose User & Task schemas
    routes/          # Versioned REST API (/api/v1)
    tests/           # End-to-end API & security integration test suite
    uploads/         # Local server-side storage for attachments & documents
    utils/           # AppError, JWT helpers, file cleanup, text extractor, AI service
    index.js         # Express app & server entrypoint
    .env.example
    package.json
  client/
    src/
      assets/
      components/    # Reusable UI cards, modals, badges, attachment & AI panels
      context/       # AuthContext, ToastContext, SearchContext
      hooks/         # useDebounce
      layouts/       # PublicLayout & AppLayout
      pages/         # Login, Signup, Tasks, TaskDetails, Analytics, Settings, Admin
      routes/        # ProtectedRoute, AdminRoute, PublicRoute
      services/      # Axios API client & domain services
      utils/         # dd-mm-yyyy date formatting & file size helpers
      App.jsx
      main.jsx
    .env.example
    package.json
  README.md
```

---

## Prerequisites

- **Node.js** 18+ (tested with Node v24)
- **MongoDB** 6+ running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

---

## Environment Setup

### 1. Backend (`server/.env`)

Copy `server/.env.example` to `server/.env` and configure values:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/pulseworks_ai
JWT_SECRET=replace_with_a_strong_random_64_char_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# Optional AI provider keys (if empty, clearly-labeled extractive fallback is used)
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash

# Optional admin seed script credentials
ADMIN_NAME=PulseWorks Admin
ADMIN_EMAIL=admin@pulseworks.ai
ADMIN_PASSWORD=ChangeMeStrong!123
```

### 2. Frontend (`client/.env`)

Copy `client/.env.example` to `client/.env` if you need a custom API URL (by default Vite proxies `/api` to `http://localhost:5000`):

```env
VITE_API_URL=/api/v1
VITE_APP_ENV=development
```

---

## Installation & Running

### Install Dependencies

```bash
cd pulseworks-ai/server
npm install

cd ../client
npm install
```

### Seed an Admin Account (Optional, Secure CLI)

Admin privileges cannot be claimed via public signup. Use the server-side seed script:

```bash
cd pulseworks-ai/server
npm run seed:admin
```

### Run Backend Server

```bash
cd pulseworks-ai/server
npm run dev
# Or for production start:
npm start
```

Backend runs at `http://localhost:5000`.

### Run Frontend Development Server

```bash
cd pulseworks-ai/client
npm run dev
```

Frontend runs at `http://localhost:5173`.

### Run Backend API Integration Tests

```bash
cd pulseworks-ai/server
npm test
```

### Build Frontend for Production

```bash
cd pulseworks-ai/client
npm run build
```

---

## API Endpoints (`/api/v1`)

### Auth
- `POST /api/v1/auth/signup` — Register new member (`role` forced to `member`)
- `POST /api/v1/auth/login` — Authenticate and set HTTP-only `pw_token` cookie
- `POST /api/v1/auth/logout` — Clear authentication cookie
- `GET /api/v1/auth/me` — Fetch authenticated user profile
- `PATCH /api/v1/auth/me` — Update profile name (rejects role modification with 403)
- `PATCH /api/v1/auth/password` — Change password with current password verification

### Tasks
- `GET /api/v1/tasks` — List user tasks (supports `status`, `priority`, `search`, `page`, `limit`) + dashboard stats & activity feed
- `POST /api/v1/tasks` — Create task (validates title 3–120 chars)
- `GET /api/v1/tasks/analytics` — Real-time MongoDB analytics aggregations
- `GET /api/v1/tasks/:id` — Get task details (ownership verified)
- `PATCH /api/v1/tasks/:id` — Update task and record chronological activity events
- `DELETE /api/v1/tasks/:id` — Delete task and clean up all physical files

### Attachments & AI
- `POST /api/v1/tasks/:id/attachments` — Upload PNG/JPG image (max 5 MB, MIME + magic-byte validation)
- `GET /api/v1/tasks/:id/attachments/:attachmentId` — Authenticated image stream
- `DELETE /api/v1/tasks/:id/attachments/:attachmentId` — Remove attachment and delete physical file
- `POST /api/v1/tasks/:id/ai/summary` — Generate AI Summary (uses OpenAI/Gemini when configured, or clearly-labeled extractive fallback)
- `POST /api/v1/tasks/:id/documents` — Upload TXT, MD, CSV, JSON, or PDF document for Q&A
- `DELETE /api/v1/tasks/:id/documents/:documentId` — Remove indexed document and physical file
- `POST /api/v1/tasks/:id/ai/ask` — Query uploaded documents with verified source citations

### Admin (Admin Role Only — Returns 403 for Members)
- `GET /api/v1/admin/users` — Paginated, searchable registered users directory
- `GET /api/v1/admin/users/:id` — User account details and task breakdown
