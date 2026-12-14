-- Urban Affairs schema upgrade v2
-- Run this script once in MySQL Workbench against urban_affairs.
-- It adds persistent citizen profile and notification-preference fields.

USE urban_affairs;

SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE users ADD COLUMN city VARCHAR(100) NULL AFTER phone',
    'SELECT 1'
  )
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'city'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE users ADD COLUMN address VARCHAR(300) NULL AFTER city',
    'SELECT 1'
  )
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'address'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE users ADD COLUMN notification_preferences JSON NULL AFTER address',
    'SELECT 1'
  )
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'notification_preferences'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE users
SET notification_preferences = JSON_OBJECT(
  'statusUpdates', TRUE,
  'verification', TRUE,
  'email', TRUE,
  'sms', FALSE
)
WHERE notification_preferences IS NULL
  AND id >= 1;
