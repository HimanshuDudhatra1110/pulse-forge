CREATE TABLE `alerts` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`server_id` int unsigned NOT NULL,
	`type` enum('down','reminder','recovery','alert') NOT NULL,
	`rule` varchar(40),
	`recipients` json NOT NULL,
	`subject` varchar(255) NOT NULL,
	`status` enum('sent','failed','skipped') NOT NULL,
	`error` varchar(500),
	`body` mediumtext,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`),
	CONSTRAINT `alerts_pid_unique` UNIQUE(`pid`)
);
--> statement-breakpoint
CREATE TABLE `server_alert_rules` (
	`server_id` int unsigned NOT NULL,
	`rule` varchar(40) NOT NULL,
	`enabled` boolean,
	`threshold` double,
	`duration_min` int,
	`repeat_min` int,
	`threshold_crit` double,
	`repeat_crit_min` int,
	`notify_recovery` boolean,
	CONSTRAINT `server_alert_rules_server_id_rule_pk` PRIMARY KEY(`server_id`,`rule`)
);
--> statement-breakpoint
CREATE TABLE `alert_states` (
	`server_id` int unsigned NOT NULL,
	`rule` varchar(40) NOT NULL,
	`subject` varchar(190) NOT NULL DEFAULT '',
	`state` enum('ok','firing','warning','critical') NOT NULL,
	`since` datetime(3),
	`last_notified_at` datetime(3),
	`last_value` double,
	CONSTRAINT `alert_states_server_id_rule_subject_pk` PRIMARY KEY(`server_id`,`rule`,`subject`)
);
--> statement-breakpoint
CREATE TABLE `email_templates` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`slug` varchar(80) NOT NULL,
	`event` varchar(40) NOT NULL,
	`rule` varchar(40) NOT NULL DEFAULT '',
	`name` varchar(150) NOT NULL,
	`subject` varchar(255) NOT NULL DEFAULT '',
	`body` mediumtext NOT NULL,
	`status` enum('active','inactive') NOT NULL DEFAULT 'active',
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `email_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_templates_pid_unique` UNIQUE(`pid`),
	CONSTRAINT `email_templates_slug_unique` UNIQUE(`slug`),
	CONSTRAINT `email_templates_event_rule_unique` UNIQUE(`event`,`rule`)
);
--> statement-breakpoint
CREATE TABLE `server_file_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`server_id` int unsigned NOT NULL,
	`report_id` bigint unsigned NOT NULL,
	`event_at` datetime(3) NOT NULL,
	`event` varchar(80) NOT NULL,
	`path` varchar(1000) NOT NULL,
	`code_like` boolean NOT NULL DEFAULT false,
	`monitor_mode` varchar(40),
	CONSTRAINT `server_file_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `server_reports` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(64) NOT NULL,
	`server_id` int unsigned NOT NULL,
	`collected_at` datetime(3) NOT NULL,
	`received_at` datetime(3) NOT NULL,
	`ip` varchar(64),
	`schema_version` int,
	`uptime_seconds` bigint unsigned,
	`cpu_usage` double,
	`cpu_iowait` double,
	`cpu_cores` int,
	`load1` double,
	`load5` double,
	`load15` double,
	`mem_total_kb` bigint unsigned,
	`mem_available_kb` bigint unsigned,
	`mem_used_pct` double,
	`swap_total_kb` bigint unsigned,
	`swap_used_kb` bigint unsigned,
	`disk_max_pct` double,
	`disk_max_mount` varchar(255),
	`net_rx_bytes` bigint unsigned,
	`net_tx_bytes` bigint unsigned,
	`net_rx_bps` double,
	`net_tx_bps` double,
	`tcp_established` int,
	`logged_in_sessions` int,
	`services_inactive` int,
	`failed_services` varchar(500),
	`mysql_threads_connected` int,
	`mysql_threads_running` int,
	`mysql_conn_pct` double,
	`mysql_slow_queries` bigint unsigned,
	`mysql_aborted_connects` bigint unsigned,
	`apache_busy_workers` int,
	`apache_idle_workers` int,
	`apache_total_accesses` bigint unsigned,
	`apache_req_per_min` double,
	`apache_cpu_load` double,
	`file_event_count` int NOT NULL DEFAULT 0,
	`file_changes` boolean NOT NULL DEFAULT false,
	`watcher_running` boolean,
	`payload_gz` mediumblob NOT NULL,
	CONSTRAINT `server_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `server_reports_server_pid_unique` UNIQUE(`server_id`,`pid`)
);
--> statement-breakpoint
CREATE TABLE `servers` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`name` varchar(150) NOT NULL,
	`hostname` varchar(190),
	`ip_address` varchar(45),
	`description` varchar(500),
	`status` enum('active','disabled') NOT NULL DEFAULT 'active',
	`timezone` varchar(64) NOT NULL DEFAULT 'UTC',
	`alert_emails` json NOT NULL,
	`api_token_hash` char(64) NOT NULL,
	`api_secret` varchar(200) NOT NULL,
	`last_seen_at` datetime(3),
	`last_ip` varchar(64),
	`agent_hostname` varchar(190),
	`os` varchar(150),
	`kernel` varchar(100),
	`cpu_cores` int,
	`uptime_seconds` bigint unsigned,
	`last_cpu` double,
	`last_mem` double,
	`last_disk` double,
	`mysql_seen_at` datetime(3),
	`alert_state` enum('ok','down') NOT NULL DEFAULT 'ok',
	`down_since` datetime(3),
	`last_alert_at` datetime(3),
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `servers_id` PRIMARY KEY(`id`),
	CONSTRAINT `servers_pid_unique` UNIQUE(`pid`)
);
--> statement-breakpoint
CREATE TABLE `server_members` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`server_id` int unsigned NOT NULL,
	`user_id` int unsigned NOT NULL,
	`role` enum('owner','member') NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `server_members_id` PRIMARY KEY(`id`),
	CONSTRAINT `server_members_server_user_unique` UNIQUE(`server_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `server_ssh_logins` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`server_id` int unsigned NOT NULL,
	`report_id` bigint unsigned NOT NULL,
	`login_at` datetime(3) NOT NULL,
	`username` varchar(64) NOT NULL,
	`source_ip` varchar(45) NOT NULL,
	`source_port` int NOT NULL DEFAULT 0,
	`auth_method` varchar(40),
	`status` varchar(20) NOT NULL DEFAULT 'accepted',
	CONSTRAINT `server_ssh_logins_id` PRIMARY KEY(`id`),
	CONSTRAINT `server_ssh_logins_connection_unique` UNIQUE(`server_id`,`login_at`,`username`,`source_ip`,`source_port`,`status`)
);
--> statement-breakpoint
ALTER TABLE `projects` ADD `server_id` int unsigned;--> statement-breakpoint
ALTER TABLE `alerts` ADD CONSTRAINT `alerts_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `server_alert_rules` ADD CONSTRAINT `server_alert_rules_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `alert_states` ADD CONSTRAINT `alert_states_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `server_file_events` ADD CONSTRAINT `server_file_events_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `server_reports` ADD CONSTRAINT `server_reports_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `server_members` ADD CONSTRAINT `server_members_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `server_members` ADD CONSTRAINT `server_members_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `server_ssh_logins` ADD CONSTRAINT `server_ssh_logins_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `alerts_server_time_idx` ON `alerts` (`server_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `alerts_time_idx` ON `alerts` (`created_at`);--> statement-breakpoint
CREATE INDEX `server_file_events_server_time_idx` ON `server_file_events` (`server_id`,`event_at`);--> statement-breakpoint
CREATE INDEX `server_file_events_time_idx` ON `server_file_events` (`event_at`);--> statement-breakpoint
CREATE INDEX `server_reports_server_collected_idx` ON `server_reports` (`server_id`,`collected_at`);--> statement-breakpoint
CREATE INDEX `server_reports_server_received_idx` ON `server_reports` (`server_id`,`received_at`);--> statement-breakpoint
CREATE INDEX `server_reports_collected_idx` ON `server_reports` (`collected_at`);--> statement-breakpoint
CREATE INDEX `server_ssh_logins_time_idx` ON `server_ssh_logins` (`login_at`);--> statement-breakpoint
ALTER TABLE `projects` ADD CONSTRAINT `projects_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE set null ON UPDATE no action;