-- Urban Affairs / CityCare database blueprint
-- MySQL 8.0+ | Designed from CityCare workflow PDF v2.0
-- Use this script in MySQL Workbench after reviewing the data dictionary.

CREATE DATABASE IF NOT EXISTS urban_affairs
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE urban_affairs;

CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30),
  city VARCHAR(100),
  address VARCHAR(300),
  notification_preferences JSON,
  role ENUM('citizen','department_admin','officer','field_worker','super_admin') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;

CREATE TABLE departments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;

CREATE TABLE user_departments (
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

CREATE TABLE service_areas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  city VARCHAR(100) NOT NULL,
  zone VARCHAR(100),
  ward_code VARCHAR(50),
  ward_name VARCHAR(150),
  locality VARCHAR(150),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY uq_service_area (city, zone, ward_code, locality)
) ENGINE=InnoDB;

CREATE TABLE department_service_areas (
  department_id BIGINT UNSIGNED NOT NULL,
  service_area_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (department_id, service_area_id),
  CONSTRAINT fk_dsa_department FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_dsa_service_area FOREIGN KEY (service_area_id) REFERENCES service_areas(id)
) ENGINE=InnoDB;

CREATE TABLE categories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  default_department_id BIGINT UNSIGNED,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_category_department FOREIGN KEY (default_department_id) REFERENCES departments(id)
) ENGINE=InnoDB;

CREATE TABLE grievances (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_reference VARCHAR(30) NOT NULL UNIQUE,
  citizen_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  service_area_id BIGINT UNSIGNED,
  department_id BIGINT UNSIGNED,
  city VARCHAR(100) NOT NULL,
  locality VARCHAR(150),
  address TEXT NOT NULL,
  latitude DECIMAL(10,7),
  longitude DECIMAL(10,7),
  citizen_urgency ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  system_priority ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  status VARCHAR(50) NOT NULL DEFAULT 'submitted',
  duplicate_of_id BIGINT UNSIGNED,
  submitted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  closed_at DATETIME(6),
  CONSTRAINT fk_grievance_citizen FOREIGN KEY (citizen_id) REFERENCES users(id),
  CONSTRAINT fk_grievance_category FOREIGN KEY (category_id) REFERENCES categories(id),
  CONSTRAINT fk_grievance_area FOREIGN KEY (service_area_id) REFERENCES service_areas(id),
  CONSTRAINT fk_grievance_department FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_grievance_duplicate FOREIGN KEY (duplicate_of_id) REFERENCES grievances(id),
  INDEX ix_grievance_citizen (citizen_id),
  INDEX ix_grievance_status (status),
  INDEX ix_grievance_department_status (department_id, status),
  INDEX ix_grievance_submitted (submitted_at)
) ENGINE=InnoDB;

CREATE TABLE grievance_attachments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grievance_id BIGINT UNSIGNED NOT NULL,
  uploaded_by BIGINT UNSIGNED NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_type VARCHAR(100),
  caption VARCHAR(255),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_attachment_grievance FOREIGN KEY (grievance_id) REFERENCES grievances(id),
  CONSTRAINT fk_attachment_user FOREIGN KEY (uploaded_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE grievance_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grievance_id BIGINT UNSIGNED NOT NULL,
  actor_id BIGINT UNSIGNED,
  event_type VARCHAR(100) NOT NULL,
  from_status VARCHAR(50),
  to_status VARCHAR(50),
  note TEXT,
  metadata JSON,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_event_grievance FOREIGN KEY (grievance_id) REFERENCES grievances(id),
  CONSTRAINT fk_event_actor FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX ix_event_grievance_created (grievance_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE assignments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grievance_id BIGINT UNSIGNED NOT NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  officer_id BIGINT UNSIGNED,
  field_worker_id BIGINT UNSIGNED,
  assigned_by BIGINT UNSIGNED NOT NULL,
  service_area_id BIGINT UNSIGNED,
  assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  accepted_at DATETIME(6),
  ended_at DATETIME(6),
  notes TEXT,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_assignment_grievance FOREIGN KEY (grievance_id) REFERENCES grievances(id),
  CONSTRAINT fk_assignment_department FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_assignment_officer FOREIGN KEY (officer_id) REFERENCES users(id),
  CONSTRAINT fk_assignment_worker FOREIGN KEY (field_worker_id) REFERENCES users(id),
  CONSTRAINT fk_assignment_assigner FOREIGN KEY (assigned_by) REFERENCES users(id),
  CONSTRAINT fk_assignment_area FOREIGN KEY (service_area_id) REFERENCES service_areas(id),
  INDEX ix_assignment_current (grievance_id, is_current)
) ENGINE=InnoDB;

CREATE TABLE field_task_updates (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id BIGINT UNSIGNED NOT NULL,
  worker_id BIGINT UNSIGNED NOT NULL,
  update_type VARCHAR(50) NOT NULL,
  note TEXT,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_task_update_assignment FOREIGN KEY (assignment_id) REFERENCES assignments(id),
  CONSTRAINT fk_task_update_worker FOREIGN KEY (worker_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE resolution_submissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id BIGINT UNSIGNED NOT NULL,
  submitted_by BIGINT UNSIGNED NOT NULL,
  work_performed TEXT NOT NULL,
  resolution_summary TEXT NOT NULL,
  materials_used TEXT,
  completion_date DATE,
  remarks TEXT,
  submission_number INT UNSIGNED NOT NULL,
  status ENUM('submitted','rework_required','verified','rejected') NOT NULL DEFAULT 'submitted',
  submitted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_resolution_assignment FOREIGN KEY (assignment_id) REFERENCES assignments(id),
  CONSTRAINT fk_resolution_submitter FOREIGN KEY (submitted_by) REFERENCES users(id),
  UNIQUE KEY uq_resolution_attempt (assignment_id, submission_number)
) ENGINE=InnoDB;

CREATE TABLE resolution_submission_attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  submission_id BIGINT UNSIGNED NOT NULL,
  attachment_id BIGINT UNSIGNED NOT NULL,
  evidence_kind VARCHAR(50) NOT NULL,
  UNIQUE KEY uq_rsa_submission_attachment (submission_id, attachment_id),
  CONSTRAINT fk_rsa_submission FOREIGN KEY (submission_id) REFERENCES resolution_submissions(id),
  CONSTRAINT fk_rsa_attachment FOREIGN KEY (attachment_id) REFERENCES grievance_attachments(id)
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  recipient_id BIGINT UNSIGNED NOT NULL,
  grievance_id BIGINT UNSIGNED,
  notification_type VARCHAR(100) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  read_at DATETIME(6),
  CONSTRAINT fk_notification_recipient FOREIGN KEY (recipient_id) REFERENCES users(id),
  CONSTRAINT fk_notification_grievance FOREIGN KEY (grievance_id) REFERENCES grievances(id),
  INDEX ix_notification_recipient_read (recipient_id, is_read)
) ENGINE=InnoDB;

CREATE TABLE citizen_feedback (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grievance_id BIGINT UNSIGNED NOT NULL UNIQUE,
  citizen_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT chk_feedback_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_feedback_grievance FOREIGN KEY (grievance_id) REFERENCES grievances(id),
  CONSTRAINT fk_feedback_citizen FOREIGN KEY (citizen_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE sla_policies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  department_id BIGINT UNSIGNED,
  category_id BIGINT UNSIGNED,
  priority ENUM('low','medium','high','critical') NOT NULL,
  response_hours INT UNSIGNED NOT NULL,
  resolution_hours INT UNSIGNED NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from DATE NOT NULL,
  CONSTRAINT fk_sla_department FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_sla_category FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB;

CREATE TABLE escalation_rules (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sla_policy_id BIGINT UNSIGNED NOT NULL,
  trigger_type VARCHAR(50) NOT NULL,
  threshold_hours INT UNSIGNED NOT NULL,
  target_role ENUM('department_admin','officer','super_admin') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_escalation_sla FOREIGN KEY (sla_policy_id) REFERENCES sla_policies(id)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT UNSIGNED,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id BIGINT UNSIGNED NOT NULL,
  before_data JSON,
  after_data JSON,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX ix_audit_entity (entity_type, entity_id),
  INDEX ix_audit_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE platform_settings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(100) NOT NULL UNIQUE,
  setting_value JSON NOT NULL,
  updated_by BIGINT UNSIGNED,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_setting_updater FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB;
