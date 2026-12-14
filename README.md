# Urban Affairs

Monorepo layout:

- `frontend/` — React + Vite + JavaScript/JSX frontend.
- `backend/` — Django REST API and MySQL integration.

## Local workflow

1. Open [docs/database/urban_affairs_schema.sql](docs/database/urban_affairs_schema.sql) in MySQL Workbench and execute it against the `urban_affairs` schema.
2. Configure `backend/.env` with the local MySQL credentials.
3. Seed reference data:

   ```powershell
   cd backend
   .\.venv\Scripts\python.exe manage.py seed_reference_data
   ```

4. Start Django on `http://127.0.0.1:8000` and the frontend from `frontend/`.
5. Use the role portals to verify the workflow: citizen report → department assignment → worker progress → resolution evidence → officer verification → citizen confirmation → feedback.

Useful validation commands:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py verify_workflow

cd ..\frontend
npm test -- --run
npm run build
```

`verify_workflow` uses a transaction and rolls its test records back.
