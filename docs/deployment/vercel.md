# Vercel deployment

This repository can be deployed as two Vercel projects from the same repository:

1. **Frontend project**: set the project root to `frontend`.
2. **Backend project**: set the project root to `backend`.

The backend project uses Vercel's Django/Python detection and the `backend/vercel.json` Cron definition. Configure all values from [backend/.env.production.example](../../backend/.env.production.example) in the Vercel backend project's Environment Variables settings.

Required backend variables include the MySQL connection, Django security values, SMTP values, S3-compatible storage values, CORS/CSRF origins, and `CRON_SECRET`.

The frontend project must define `VITE_API_BASE_URL` as the deployed backend URL ending in `/api/v1`, and set `VITE_ENABLE_DEMO_MODE=false`.

The SLA Cron calls `/api/v1/internal/sla/evaluate/`. Vercel supplies the configured `CRON_SECRET` as a bearer token; requests without the matching secret receive `401`.

Vercel does not provide MySQL, SMTP, or object storage. Those services remain external and must be configured before production deployment.
