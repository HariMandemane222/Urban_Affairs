# Urban Affairs database design

This folder contains the MySQL Workbench-ready database blueprint for the Urban Affairs project. It follows the CityCare Professional System Design & Flowcharts PDF and the 12-stage grievance lifecycle.

## Files

- `urban_affairs_schema.sql` — MySQL 8.0+ schema script.
- `urban_affairs.mwb` — create this Workbench model by reverse-engineering the SQL script after review.

## Upgrade scripts

For an existing database, execute `upgrade_v1_user_departments.sql` and then
`upgrade_v2_user_profiles.sql` in MySQL Workbench before restarting Django.

## How to use in MySQL Workbench

1. Open MySQL Workbench and connect to the local MySQL Server.
2. Open `urban_affairs_schema.sql` in a SQL tab.
3. Execute it to create the `urban_affairs` database and tables.
4. Select **Database → Reverse Engineer**.
5. Select the `urban_affairs` schema.
6. Save the resulting model as `urban_affairs.mwb` in this folder.
7. Review the EER diagram with the backend and QA team before writing Django migrations.

## Design rules

- `grievance_events` is append-only history; status changes must not erase earlier events.
- Reassignments create new `assignments` rows; the old assignment remains in history.
- Resolution resubmissions use a new `submission_number`.
- Backend permissions must enforce ownership and role access; frontend checks are not security.
- Uploaded files belong in media/object storage; the database stores their metadata and path.
- Django migrations must remain synchronized with this approved MySQL design.
