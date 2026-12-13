# BugTrack — IT Issue & Bug Tracking System

A MERN stack web application for reporting, assigning, prioritizing, searching, filtering, and resolving software issues in a shared engineering workspace.

## Features

- User registration and login with bcrypt password hashing and 8-hour JWT authentication
- Protected REST APIs with role-based issue permissions (reporters can edit, reassign, and delete; assignees can edit without reassigning)
- Live dashboard statistics aggregated directly from MongoDB (`Total issues`, `Open`, `In Progress`, `Resolved`, `Closed`)
- Issue creation, editing, deletion, and user assignment
- Backend-powered search by title, status/priority filtering, and a `My issues` view
- Clean session handling (auto-sign-out on expired/invalid JWTs) and responsive UI

## Architecture

- **Frontend** (`frontend/`): React 19, Vite 6, Lucide icons, and plain CSS (`src/App.jsx`, `src/api.js`, `src/style.css`)
- **Backend** (`backend/`): Node.js + Express (`app.js`, `server.js`), Mongoose (`config/db.js`, `models/User.js`, `models/Issue.js`), JWT middleware (`middleware/auth.js`), and REST routes (`routes/auth.js`, `routes/issues.js`)
- **Database**: MongoDB (MongoDB Atlas or local MongoDB instance)

## Setup (Windows PowerShell)

### Prerequisites

- Node.js 22+ and npm
- A MongoDB Atlas cluster (with a Database Access user having read/write permissions on `bugtrack` and your current IP added to Network Access) **or** a local MongoDB server

### 1. Configure and start the backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edit `backend/.env`:
- `PORT=5000`
- `MONGO_URI`: Your MongoDB Atlas connection string (include the `/bugtrack` database name and URL-encode any special characters in the password) or `mongodb://127.0.0.1:27017/bugtrack` for local MongoDB
- `JWT_SECRET`: Paste the 64-character random hex string generated above (must be at least 32 characters and not start with `replace_`)
- `CLIENT_URL=http://localhost:5173`

> **Never commit `backend/.env` or expose credentials.** `.gitignore` excludes `.env` and `.env.*` (except `.env.example`).

Start the backend API:

```powershell
npm run dev
```

Or for a standard run:

```powershell
npm start
```

### 2. Install and start the frontend

In a second terminal from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Register two accounts to test issue assignment, assignee editing permissions, and reporter-only delete/reassign rules. The Vite dev server proxies `/api` requests to `http://localhost:5000`. For separate frontend/backend deployments, set `VITE_API_URL` on the frontend and `CLIENT_URL` on the backend.

### Troubleshooting MongoDB Atlas

- **`MongoDB authentication failed (bad auth)`**: Confirm the Database Access username and password in MongoDB Atlas match `backend/.env`, and URL-encode special characters (`@`, `:`, `/`, `?`, `#`, `%`, `!`) in the password.
- **`Could not reach MongoDB server`**: Verify your internet connection and confirm your current public IP address is allowed in MongoDB Atlas **Network Access**.

## API Endpoints

- `GET /api/health` — Public health and database connection status
- `POST /api/auth/register` — Register user (`name`, `email`, `password` 8–72 bytes)
- `POST /api/auth/login` — Authenticate and receive JWT (`email`, `password`)
- `GET /api/users` — List workspace users (`Authorization: Bearer <token>`)
- `GET /api/issues` — List issues with optional `?search=`, `?status=`, `?priority=`, `?assignedTo=me|<userId>|unassigned` (max 500 results)
- `GET /api/issues/stats` — Real-time MongoDB issue counts by status and total
- `POST /api/issues` — Create issue (`title`, `description`, `priority`, `status`, `assignedTo`)
- `GET /api/issues/:id` — Get single issue by ID
- `PUT /api/issues/:id` — Update issue (reporter or assignee; only reporter may change `assignedTo`)
- `DELETE /api/issues/:id` — Delete issue (reporter only)

## Verification

- **Backend unit/smoke tests** (database-independent):
  ```powershell
  cd backend
  npm test
  ```
- **Frontend production build**:
  ```powershell
  cd frontend
  npm run build
  ```
- See `TESTING.md` for manual end-to-end verification scenarios.

## Screenshots / Demonstration

### Login Page
![Login Page](screenshots/login.png)

### Registration Page
![Registration Page](screenshots/register.png)

### Dashboard
![Dashboard](screenshots/dashboard.png)

### All Issues
![All Issues](screenshots/all%20issue%20page.png)

### Create Issue
![Create Issue](screenshots/create%20issue.png)

### My Issues
![My Issues](screenshots/my%20issue%20page.png)

### CodeZero Completed Task
![CodeZero Task](screenshots/codezero-task.png)

### Backend Test Results
![Backend Tests](screenshots/backend-tests.png)

### Activity 2: Issues API Improvements

- Improved issue validation and API security.
- Enhanced search, filtering and pagination.
- Strengthened issue ownership protection.
- Verified existing backend tests: 5 passed, 0 failed.

![Issues API Tests](screenshots/issues-hardening-tests.png)

### Completed Activity
- Backend authentication security review.
- Password hashing and verification improvements.
- Authentication middleware improvements.
- Backend testing and application verification.

### Results
- 3 backend files improved.
- 5 automated tests passed.
- 0 test failures.
- MongoDB connection verified.
- Application dashboard verified.

For detailed AI development activities and verification
evidence, refer to [CODE0.md](CODE0.md).


## Known Limitations

- **Single shared workspace**: All registered users share one workspace and can view all issues.
- **Open registration & no admin roles**: Anyone can register; there is no role hierarchy beyond per-issue `reportedBy` / `assignedTo` checks.
- **No password reset or email verification**: Account recovery is not implemented.
- **No attachments, comments, or audit log**: Issues track core metadata and timestamps only.
- **Default query limit**: The issues API returns up to 500 matching issues by default and supports explicit pagination.
- **No login rate limiting**: Repeated failed login attempts are not throttled.
- **Browser storage**: JWTs are stored in `sessionStorage` rather than `HttpOnly` cookies; production deployments should add HTTPS, rate limiting, and stronger session hardening.


## Activity 3: Frontend Usability Improvements

- Improved client-side issue form validation.
- Added title and description character counters.
- Improved API error handling.
- Enhanced search and filtering usability.
- Successfully verified the frontend production build.

![Frontend Build](screenshots/frontend-build.png)