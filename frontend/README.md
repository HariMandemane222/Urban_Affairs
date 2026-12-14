# Urban Affairs — Frontend

JavaScript-only React frontend for the Urban Affairs civic grievance platform.

## Stack

- React 19
- Vite
- TanStack Router (client-side routing)
- TanStack Query
- Tailwind CSS v4
- JavaScript and JSX only


## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Setup

```bash
npm install
npm run dev
```

### Windows local workflow

Start the backend first, then the frontend:

```powershell
cd ..\backend
.\.venv\Scripts\Activate.ps1
python manage.py runserver 127.0.0.1:8000

# In a second terminal
cd ..\frontend
npm run dev
```

Development uses `http://127.0.0.1:8000/api/v1` by default. Set `VITE_API_BASE_URL` in the frontend build environment for deployment; production builds do not fall back to localhost.

For a production build, copy the values from [.env.production.example](.env.production.example)
into the hosting provider's environment settings. Keep `VITE_ENABLE_DEMO_MODE=false` so browser-only
demo credentials are not exposed.

## Checks

```bash
npm run lint
npm test
npm run build
```

## Production preview

```bash
npm run preview
```

## Local API integration

The citizen, department admin, officer, and field-worker portals use the Django API after a JWT login. Browser-only sample accounts are available only in development/demo builds. If live API data fails to load, authenticated portals show an error instead of presenting demo records as live data.
