# Windows SLA evaluator

The Urban Affairs backend includes the MySQL-backed `evaluate_sla` management command. Run it periodically so warning and breach notifications are created without requiring a user to open the application.

## One-time setup

1. Confirm the backend virtual environment exists at `backend/.venv`.
2. Confirm `backend/.env` contains the MySQL connection settings.
3. Run the seed command once if SLA policies have not been created:

```powershell
cd C:\Users\hegde\OneDrive\Desktop\urban-affairs-main\backend
.\.venv\Scripts\python.exe manage.py seed_reference_data
```

## Create the scheduled task

The repository includes an installer that creates the task automatically. Run it from an
elevated PowerShell prompt:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\install_sla_task.ps1
```

It runs the evaluator every 15 minutes and ignores overlapping runs.

Alternatively, create it manually:

Open **Task Scheduler** → **Create Basic Task**:

- **Name:** `Urban Affairs - SLA evaluator`
- **Trigger:** Daily
- **Repeat:** every 15 minutes
- **Action:** Start a program
- **Program:** `powershell.exe`
- **Arguments:**

```text
-NoProfile -ExecutionPolicy Bypass -File "C:\Users\hegde\OneDrive\Desktop\urban-affairs-main\scripts\run_sla_evaluator.ps1"
```

- **Start in:** `C:\Users\hegde\OneDrive\Desktop\urban-affairs-main\scripts`

In the task properties, enable **Run whether user is logged on or not** if this should continue when the desktop session is closed. Use a Windows account that can read the project and access the local MySQL server.

## Verify

Run the script manually first:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\hegde\OneDrive\Desktop\urban-affairs-main\scripts\run_sla_evaluator.ps1"
```

Then inspect [backend/logs/sla-evaluator.log](../../backend/logs/sla-evaluator.log) and the MySQL Workbench tables `grievance_events`, `notifications`, and `audit_logs`.
