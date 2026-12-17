# CampusIQ PostgreSQL Database

The initial relational schema is created by the Alembic migration in `backend/alembic/versions/20261217_0001_initial_campusiq.py`.

Required environment setting:

```text
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@localhost:5432/campusiq
```

Apply:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

The schema includes users, roles, profile tables, academic tables, attendance sessions and records, documents and permissions, career assessment tables, announcements, notifications and audit logs.