-- Urban Affairs schema upgrade v1
-- Run this once in MySQL Workbench against the existing urban_affairs database.
-- The table is required for department-admin access scoping.

USE urban_affairs;

CREATE TABLE IF NOT EXISTS user_departments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uq_user_department (user_id, department_id),
  CONSTRAINT fk_ud_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_ud_department FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX ix_ud_department (department_id)
) ENGINE=InnoDB;

-- If user_departments already existed before this upgrade, run these two
-- statements once before running seed_reference_data:
-- ALTER TABLE user_departments ADD COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE FIRST;
-- ALTER TABLE user_departments DROP PRIMARY KEY, ADD PRIMARY KEY (id);

-- After this script, run:
--   python manage.py seed_reference_data
