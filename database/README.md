# CampusIQ database

The backend uses SQLite by default for local development. From the `backend`
directory, the database file is `backend/campusiq.db`:

```text
DATABASE_URL=sqlite+pysqlite:///./campusiq.db
```

Create or upgrade all tables with the existing Alembic migrations:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

The database URL is configurable. To use PostgreSQL later, set
`DATABASE_URL` in `backend/.env`, for example:

```text
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@localhost:5432/campusiq
```

The SQLAlchemy models and migrations are shared by both database backends.
SQLite foreign-key checks are enabled by the backend engine.
