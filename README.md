# CampusIQ

CampusIQ is an AI-powered campus intelligence platform built with React,
TypeScript, FastAPI and PostgreSQL.

## Prerequisites

- Node.js and npm
- Python 3.11 or newer
- PostgreSQL 16 or Docker with Docker Compose

## Frontend

```powershell
cd frontend
npm install
npm run dev
```

Vite development URL: `http://localhost:5173`

Student and Faculty accounts can register and sign in through the backend.
Admin accounts require the secure bootstrap process. Dashboard sections with
unavailable backend data are labeled as sample or demo data.

- STUDENT
- FACULTY
- ADMIN

Frontend role values are not authentication. The FastAPI backend verifies roles from database records on every protected endpoint.

The frontend API base is configured through:

```text
VITE_API_BASE_URL=http://localhost:8000/api
```

## Backend setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
```

Configure `DATABASE_URL`, `JWT_SECRET_KEY`, CORS origins and bootstrap variables in `.env`. Never commit `.env`.

Start the API:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Health endpoint:

```text
GET http://localhost:8000/health
```

API prefix:

```text
http://localhost:8000/api/v1
```

Interactive API documentation:

```text
http://localhost:8000/docs
```

## PostgreSQL setup

If Docker is available:

```powershell
docker compose up -d postgres
```

The provided Docker service creates the `campusiq` database and `campusiq` user using the placeholder password in `docker-compose.yml`. Change that password before deployment.

For a local PostgreSQL installation, create a database and use:

```text
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@localhost:5432/campusiq
```

Apply migrations:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Check migration status:

```powershell
.\.venv\Scripts\python.exe -m alembic current
```

Rollback one migration:

```powershell
.\.venv\Scripts\python.exe -m alembic downgrade -1
```

## Initial admin account

Set these values in `backend/.env`:

```text
BOOTSTRAP_ADMIN_NAME=Campus Administrator
BOOTSTRAP_ADMIN_EMAIL=admin@example.com
BOOTSTRAP_ADMIN_PASSWORD=use-a-strong-random-password
```

Create or update the bootstrap administrator:

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.core.bootstrap
```

No administrator credentials are hardcoded in source code.

## Authentication API

```text
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout
GET  /api/v1/auth/me
```

Access tokens are JWT bearer tokens. Refresh tokens are stored as SHA-256 hashes and revoked on refresh or logout.

Public registration permits STUDENT and FACULTY but rejects ADMIN.

## API areas

```text
GET  /api/v1/students
GET  /api/v1/students/me
GET  /api/v1/students/{id}

GET  /api/v1/faculty
GET  /api/v1/faculty/me
GET  /api/v1/faculty/{id}

GET  /api/v1/academics/semesters
GET  /api/v1/academics/subjects
GET  /api/v1/academics/records
POST /api/v1/academics/records
PUT  /api/v1/academics/records/{id}

GET  /api/v1/attendance/me
GET  /api/v1/attendance/class/{class_id}
POST /api/v1/attendance/sessions
POST /api/v1/attendance/sessions/{session_id}/records
GET  /api/v1/attendance/reports

GET    /api/v1/documents
POST   /api/v1/documents/upload
GET    /api/v1/documents/{id}
DELETE /api/v1/documents/{id}

GET    /api/v1/admin/dashboard
GET    /api/v1/admin/users
POST   /api/v1/admin/users
PUT    /api/v1/admin/users/{id}
DELETE /api/v1/admin/users/{id}
GET    /api/v1/admin/reports

POST /api/v1/career/assessments
GET  /api/v1/career/assessments/me
GET  /api/v1/career/results/me

GET  /api/v1/announcements
POST /api/v1/announcements
GET  /api/v1/notifications
```

## Tests

## Gemini and Sheru Bhai

Configure Gemini on the backend only:

```text
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TIMEOUT_SECONDS=20
AI_RATE_LIMIT_PER_MINUTE=20
```

Set these values in the ignored `backend/.env` file. Current Google AI Studio key
formats, including AQ-prefixed authorization keys, are accepted without prefix
validation. The official `google-genai` SDK sends the key in the
`x-goog-api-key` header; it is not sent as a bearer token. Never place the
Gemini key in `frontend`, `VITE_*` variables or source control.

Sheru chat endpoints:

```text
POST   /api/v1/ai/chat
POST   /api/v1/ai/conversations
GET    /api/v1/ai/conversations
GET    /api/v1/ai/conversations/{id}
DELETE /api/v1/ai/conversations/{id}
```

Sheru uses authenticated user context from the backend. It does not accept a student ID from chat and does not expose cross-user conversation history.

The test suite uses a separate in-memory SQLite database:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
```

Tests cover password hashing, registration, login, refresh, logout, role restrictions, and duplicate attendance prevention.

## Run frontend and backend together

Terminal 1:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Terminal 2:

```powershell
cd frontend
npm run dev
```

The frontend uses the FastAPI authentication and API service layers. Empty
datasets may still display clearly labeled sample content where applicable.