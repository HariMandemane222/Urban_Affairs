# Urban Affairs — Django Backend

This directory contains the Django REST backend for the Urban Affairs civic grievance platform.

## Current setup

- Python 3.14+
- Django 5.2+
- Django REST Framework
- MySQL 8.0+ database: `urban_affairs`
- MySQL Workbench design: `../docs/database/urban_affairs_schema.sql`

## Local setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Update `.env` with the local MySQL password. Do not commit `.env`.

Seed the initial reference data after the database schema exists:

```powershell
python manage.py seed_reference_data
```

## Current API slice

```text
GET  /api/v1/health/
GET  /api/v1/categories/
GET  /api/v1/departments/
GET  /api/v1/service-areas/
POST /api/v1/auth/register/
POST /api/v1/auth/login/
GET  /api/v1/auth/me/
PATCH /api/v1/auth/me/
POST /api/v1/auth/password-change/
POST /api/v1/auth/contact/
GET  /api/v1/grievances/
POST /api/v1/grievances/
GET  /api/v1/grievances/{id}/
GET  /api/v1/internal/sla/evaluate/  (Vercel Cron; requires CRON_SECRET)
```

Workflow endpoints are also available for the role portals:

```text
POST /api/v1/admin/grievances/{id}/review/
POST /api/v1/admin/grievances/{id}/assign/
GET  /api/v1/worker/tasks/
POST /api/v1/worker/tasks/{assignment_id}/progress/
POST /api/v1/worker/tasks/{assignment_id}/submit-resolution/
POST /api/v1/officer/grievances/{assignment_id}/approve/
POST /api/v1/officer/grievances/{assignment_id}/rework/
POST /api/v1/grievances/{id}/confirm/
POST /api/v1/grievances/{id}/reopen/
POST /api/v1/grievances/{id}/feedback/
GET  /api/v1/admin/settings/
PUT  /api/v1/admin/settings/
GET  /api/v1/admin/categories/
PUT  /api/v1/admin/categories/
```

Grievance list, detail, and create endpoints require a JWT. Citizens can only read and create their own grievances. Every new grievance creates an initial `grievance_events` record.

## Database safety

The MySQL schema was created and reviewed in MySQL Workbench. Do not run destructive migrations or drop the `urban_affairs` database. The Django model mapping and migration strategy must be reviewed before the first migration is applied. Keep the `resolution_submission_attachments.id` surrogate key and its unique `(submission_id, attachment_id)` constraint aligned with the Workbench schema.

## Frontend

The React frontend is in `../frontend/`. Local development uses `http://localhost:8000/api/v1/`; production must configure the frontend API URL and Django origin/security environment variables for the deployed hosts.

## Deployment status and prerequisites

- Set `DJANGO_DEBUG=False`, a unique `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `FRONTEND_ORIGIN` (or `CORS_ALLOWED_ORIGINS`), and `CSRF_TRUSTED_ORIGINS` in the production environment.
- Set `VITE_API_BASE_URL` in the frontend build environment. Production builds do not default to localhost.
- Production media storage is S3-compatible. Install the backend requirements and configure the `AWS_*` values from [.env.production.example](.env.production.example); local filesystem storage is development-only.
- Configure `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, and `DEFAULT_FROM_EMAIL`; production startup fails if required SMTP settings are missing.
- Department-level staff authorization uses the persisted `user_departments` relationship.
- The Workbench schema now includes `user_departments`; execute the updated schema in MySQL Workbench before seeding users so department-admin access is scoped.
- Execute [upgrade_v2_user_profiles.sql](../docs/database/upgrade_v2_user_profiles.sql) in MySQL Workbench before restarting the API; it adds persistent city, address, and notification-preference fields.
- Citizen profile details, notification preferences, password changes, contact enquiries, and password recovery are API-backed once SMTP is configured.
- Install the Windows SLA task with [install_sla_task.ps1](../scripts/install_sla_task.ps1); it runs the evaluator every 15 minutes.
- For the deployed Render service, configure the GitHub Actions workflow at [sla-evaluator.yml](../.github/workflows/sla-evaluator.yml). Add repository variable `BACKEND_URL=https://urban-affairs-api.onrender.com` and repository secret `CRON_SECRET` matching the backend value, then manually run the workflow once to verify it. The workflow sends the secret in `X-Cron-Secret` so Django JWT authentication does not interpret it as an access token.
- `DEMO_USER_PASSWORD` is optional. If omitted, seeded demo accounts use `Demo@1234`; users can change their password from the Profile page. For a public production deployment, set `DEMO_USER_PASSWORD` to a private value when possible.
- Before deploying, copy the production templates to `backend/.env.production` and `frontend/.env.production`, fill in real provider values, and run [validate_production_env.ps1](../scripts/validate_production_env.ps1). The validator never prints secret values.
