-- MySQL 日志表（在 fabrix_logs 库中执行）
CREATE TABLE IF NOT EXISTS `request_logs` (
  `id`          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `request_id`  VARCHAR(64),
  `method`      VARCHAR(10),
  `path`        VARCHAR(500),
  `status_code` SMALLINT UNSIGNED,
  `duration_ms` INT UNSIGNED,
  `ip`          VARCHAR(64),
  `user_id`     VARCHAR(64),
  `message`     TEXT NOT NULL,
  `level`       ENUM('debug','info','warn','error','fatal') NOT NULL DEFAULT 'info',
  `meta`        JSON,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_created_at (`created_at`),
  INDEX idx_level (`level`),
  INDEX idx_path (`path`(255))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
