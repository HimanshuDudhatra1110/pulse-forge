CREATE TABLE `incidents` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`monitor_id` int unsigned NOT NULL,
	`started_at` datetime(3) NOT NULL,
	`resolved_at` datetime(3),
	`cause` varchar(300) NOT NULL,
	CONSTRAINT `incidents_id` PRIMARY KEY(`id`),
	CONSTRAINT `incidents_pid_unique` UNIQUE(`pid`)
);
--> statement-breakpoint
CREATE TABLE `monitor_checks` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`monitor_id` int unsigned NOT NULL,
	`checked_at` datetime(3) NOT NULL,
	`ok` boolean NOT NULL,
	`status_code` int,
	`latency_ms` int,
	`error` varchar(300),
	CONSTRAINT `monitor_checks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitors` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`project_id` int unsigned NOT NULL,
	`kind` enum('http','heartbeat') NOT NULL,
	`name` varchar(100) NOT NULL,
	`status` enum('active','paused') NOT NULL DEFAULT 'active',
	`url` varchar(2000),
	`method` enum('GET','HEAD','POST') NOT NULL DEFAULT 'GET',
	`expected_status` int,
	`keyword` varchar(200),
	`timeout_ms` int NOT NULL DEFAULT 10000,
	`token` char(32),
	`grace_seconds` int NOT NULL DEFAULT 0,
	`interval_seconds` int NOT NULL,
	`failure_threshold` int NOT NULL DEFAULT 1,
	`alert_emails` json NOT NULL,
	`state` enum('pending','up','down') NOT NULL DEFAULT 'pending',
	`failures` int NOT NULL DEFAULT 0,
	`next_check_at` datetime(3),
	`locked_until` datetime(3),
	`last_checked_at` datetime(3),
	`last_latency_ms` int,
	`last_error` varchar(300),
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `monitors_id` PRIMARY KEY(`id`),
	CONSTRAINT `monitors_pid_unique` UNIQUE(`pid`),
	CONSTRAINT `monitors_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `alerts` MODIFY COLUMN `server_id` int unsigned;--> statement-breakpoint
ALTER TABLE `alerts` ADD `monitor_id` int unsigned;--> statement-breakpoint
ALTER TABLE `incidents` ADD CONSTRAINT `incidents_monitor_id_monitors_id_fk` FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `monitor_checks` ADD CONSTRAINT `monitor_checks_monitor_id_monitors_id_fk` FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `monitors` ADD CONSTRAINT `monitors_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `incidents_monitor_idx` ON `incidents` (`monitor_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `monitor_checks_time_idx` ON `monitor_checks` (`monitor_id`,`checked_at`);--> statement-breakpoint
CREATE INDEX `monitor_checks_age_idx` ON `monitor_checks` (`checked_at`);--> statement-breakpoint
CREATE INDEX `monitors_due_idx` ON `monitors` (`status`,`next_check_at`);--> statement-breakpoint
CREATE INDEX `monitors_project_idx` ON `monitors` (`project_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `alerts` ADD CONSTRAINT `alerts_monitor_id_monitors_id_fk` FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `alerts_monitor_idx` ON `alerts` (`monitor_id`);