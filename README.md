# CampusIQ

CampusIQ is an AI-powered campus intelligence platform built with React,
TypeScript, FastAPI, SQLAlchemy and SQLite for local development (PostgreSQL is
also supported).

## Prerequisites

- Node.js and npm
- Python 3.11 or newer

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

The default `DATABASE_URL` uses a local SQLite file at
`backend/campusiq.db`; no external database server is required. Configure
`DATABASE_URL`, `JWT_SECRET_KEY`, CORS origins and bootstrap variables in
`.env`. Never commit `.env`.

Create or update the SQLite schema through Alembic:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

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

## Demo dataset import

The backend defaults to SQLite at `backend/campusiq.db`. From the backend
directory, create the database and all tables with the existing Alembic
migrations:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Import the supplied fictional CSV dataset:

```powershell
.\.venv\Scripts\python.exe -m app.import_demo_dataset `
  --dataset "C:\Users\prajval\Downloads\CampusIQ_Demo_Student_Faculty_Dataset"
```

The importer accepts only a SQLite database named `campusiq.db`, marks
imported entities with `is_demo`, skips conflicting existing records, and can
be rerun without creating duplicates. It creates DEMO enrollments, academic
marks, 30 days of attendance, and suppressed shortage alerts. No email is sent;
reserved `@example.com` recipients are always routed to a configured test
inbox or suppressed. Imported accounts receive random, undisclosed passwords
because the dataset does not provide credentials.

## Optional PostgreSQL setup

The app remains portable: set `DATABASE_URL` in `backend/.env` to a
PostgreSQL SQLAlchemy URL when an instance is available. If Docker is
available:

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

The browser keeps short-lived access tokens in memory and refresh tokens in an
HttpOnly cookie; the backend stores only a SHA-256 hash of each refresh token.
Logout revokes the refresh token and clears the cookie. Set
`AUTH_REFRESH_COOKIE_SECURE=true` when serving the API over HTTPS.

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
GET  /api/v1/attendance/me/history
GET  /api/v1/attendance/me/summary
GET  /api/v1/attendance/class/{class_id}
GET  /api/v1/attendance/class/{class_id}/summary
GET  /api/v1/attendance/class/{class_id}/sessions
GET  /api/v1/attendance/class/{class_id}/emails
GET  /api/v1/attendance/alerts/me
POST /api/v1/attendance/sessions
POST /api/v1/attendance/sessions/{session_id}/records
PUT  /api/v1/attendance/sessions/{session_id}/records
POST /api/v1/attendance/class/{class_id}/emails
GET  /api/v1/attendance/emails/me
GET  /api/v1/attendance/reports

GET /api/v1/students/me/parent-contact
PUT /api/v1/students/me/parent-contact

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
GET    /api/v1/admin/attendance-alerts
GET    /api/v1/admin/attendance-alerts/config
PUT    /api/v1/admin/attendance-alerts/config
GET    /api/v1/admin/attendance-summary
GET    /api/v1/admin/attendance-emails
GET    /api/v1/admin/students/{user_id}/parent-contact
PUT    /api/v1/admin/students/{user_id}/parent-contact

POST /api/v1/career/assessments
GET  /api/v1/career/assessments/me
GET  /api/v1/career/results/me

GET  /api/v1/announcements
POST /api/v1/announcements
GET  /api/v1/notifications
```

### Attendance tracking and email notifications

Apply the current database migrations before running the API:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Attendance summaries are calculated server-side from recorded sessions. Admins
can set a global required percentage and optional per-subject overrides.
Students can manage their own guardian contact; administrators can manage any
student's contact. Only the owning student and administrators can access a
guardian email, and faculty summaries contain attendance only.
The admin attendance page at `/admin/attendance` displays alert history and
lets administrators configure the global threshold and inspect notification
history. Faculty attendance tools at `/faculty/attendance` use assigned
class/subject pairs, scope student rosters to enrollments, save or edit dated
attendance sessions, and show student-level attendance analytics. Student,
faculty, and admin dashboards visualize data from persisted attendance records.
Faculty email attempts are saved with intended/delivery recipients, status,
timestamps, and error details; students can view their own delivery status.
Faculty can only work with assigned classes, and unauthorized rosters are not
returned.

Alert checks run after attendance records are saved and periodically through
APScheduler. Periodic scheduling is disabled by default; enable it on a single
API process to avoid running duplicate schedulers:

```text
ATTENDANCE_ALERT_SCHEDULER_ENABLED=true
ATTENDANCE_ALERT_SCHEDULE_MINUTES=60
```

Configure SMTP on the backend only. For development, keep live delivery off
and route every message to an institution-controlled test mailbox:

```text
ATTENDANCE_ALERT_LIVE_DELIVERY=false
ATTENDANCE_ALERT_POLICY_CONFIRMED=false
ATTENDANCE_ALERT_TEST_RECIPIENT=attendance-test@example.org
SMTP_HOST=smtp.example.org
SMTP_PORT=587
SMTP_USERNAME=...
SMTP_PASSWORD=...
SMTP_FROM_EMAIL=campusiq@example.org
SMTP_USE_TLS=true
```

With live delivery disabled and no test recipient, alerts are recorded as
`SUPPRESSED`; no email is sent. Live guardian delivery requires both
`ATTENDANCE_ALERT_LIVE_DELIVERY=true` and
`ATTENDANCE_ALERT_POLICY_CONFIRMED=true`, after the institution has approved
the policy and verified guardian recipients. Alert history, delivery attempts, and retry
timestamps are available to administrators at
`GET /api/v1/admin/attendance-alerts`. SMTP retries use bounded exponential
backoff and stop after `ATTENDANCE_ALERT_MAX_ATTEMPTS`.

Faculty-initiated guardian emails have separate safe-by-default settings:

```text
FACULTY_ATTENDANCE_EMAIL_LIVE_DELIVERY=false
FACULTY_ATTENDANCE_EMAIL_POLICY_CONFIRMED=false
FACULTY_ATTENDANCE_EMAIL_TEST_RECIPIENT=attendance-test@example.org
```

With live delivery disabled, messages are routed to this test inbox when SMTP
is configured. Reserved `@example.com` demo addresses are never delivered
directly; without a test inbox or provider, attempts are stored as
`SUPPRESSED`. To enable live sending, the institution must explicitly confirm
policy and enable the faculty live-delivery setting. A message is marked
`SENT` only after the SMTP server accepts the recipient. SMTP credentials
remain backend-only.

## Tests

Run the backend tests and frontend type-check/build with:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
cd ..\frontend
npm run build
```

Attendance alert tests cover backend threshold calculations, subject shortages,
contact validation and access control, duplicate prevention, SMTP failure and
retry, safe test-recipient routing, attendance-write evaluation, and scheduler
registration. Faculty workflow tests cover roster scoping, idempotent attendance
sessions, record updates, email validation, provider failure, test routing, and
admin attendance analytics. Test configuration explicitly disables live
delivery.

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