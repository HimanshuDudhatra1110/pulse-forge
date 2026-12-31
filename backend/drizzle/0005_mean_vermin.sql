CREATE TABLE `maintenance_windows` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`project_id` int unsigned,
	`server_id` int unsigned,
	`title` varchar(150) NOT NULL,
	`starts_at` datetime(3) NOT NULL,
	`ends_at` datetime(3) NOT NULL,
	CONSTRAINT `maintenance_windows_id` PRIMARY KEY(`id`),
	CONSTRAINT `maintenance_windows_pid_unique` UNIQUE(`pid`)
);
--> statement-breakpoint
CREATE TABLE `incident_notes` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`incident_id` int unsigned NOT NULL,
	`user_id` int unsigned,
	`body` text NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `incident_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_tokens` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`user_id` int unsigned NOT NULL,
	`kind` enum('verify','reset') NOT NULL,
	`token_hash` char(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	CONSTRAINT `user_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_tokens_token_hash_unique` UNIQUE(`token_hash`),
	CONSTRAINT `user_tokens_user_kind_unique` UNIQUE(`user_id`,`kind`)
);
--> statement-breakpoint
ALTER TABLE `incidents` ADD `acknowledged_by` int unsigned;--> statement-breakpoint
ALTER TABLE `incidents` ADD `acknowledged_at` datetime(3);--> statement-breakpoint
ALTER TABLE `monitors` ADD `expiry_alerts` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `monitors` ADD `ssl_expires_at` datetime(3);--> statement-breakpoint
ALTER TABLE `monitors` ADD `domain_expires_at` datetime(3);--> statement-breakpoint
ALTER TABLE `monitors` ADD `expiry_checked_at` datetime(3);--> statement-breakpoint
ALTER TABLE `monitors` ADD `ssl_warned_days` int;--> statement-breakpoint
ALTER TABLE `monitors` ADD `domain_warned_days` int;--> statement-breakpoint
ALTER TABLE `maintenance_windows` ADD CONSTRAINT `maintenance_windows_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `maintenance_windows` ADD CONSTRAINT `maintenance_windows_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_notes` ADD CONSTRAINT `incident_notes_incident_id_incidents_id_fk` FOREIGN KEY (`incident_id`) REFERENCES `incidents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_notes` ADD CONSTRAINT `incident_notes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_tokens` ADD CONSTRAINT `user_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `maintenance_project_idx` ON `maintenance_windows` (`project_id`,`ends_at`);--> statement-breakpoint
CREATE INDEX `maintenance_server_idx` ON `maintenance_windows` (`server_id`,`ends_at`);--> statement-breakpoint
CREATE INDEX `incident_notes_incident_idx` ON `incident_notes` (`incident_id`);--> statement-breakpoint
ALTER TABLE `incidents` ADD CONSTRAINT `incidents_acknowledged_by_users_id_fk` FOREIGN KEY (`acknowledged_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Accounts made before addresses were checked stay usable.
UPDATE `users` SET `is_email_verified` = true;
