CREATE TABLE `contacts` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`owner_id` int unsigned NOT NULL,
	`email` varchar(255) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `contacts_id` PRIMARY KEY(`id`),
	CONSTRAINT `contacts_pid_unique` UNIQUE(`pid`),
	CONSTRAINT `contacts_owner_email_unique` UNIQUE(`owner_id`,`email`)
);
--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`pid` varchar(8) NOT NULL,
	`scope` varchar(20) NOT NULL,
	`email` varchar(255) NOT NULL,
	`invited_by` int unsigned NOT NULL,
	`project_id` int unsigned,
	`server_id` int unsigned,
	`role` enum('owner','member') NOT NULL DEFAULT 'member',
	`token_hash` char(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `invitations_id` PRIMARY KEY(`id`),
	CONSTRAINT `invitations_pid_unique` UNIQUE(`pid`),
	CONSTRAINT `invitations_token_hash_unique` UNIQUE(`token_hash`),
	CONSTRAINT `invitations_scope_email_unique` UNIQUE(`scope`,`email`)
);
--> statement-breakpoint
ALTER TABLE `contacts` ADD CONSTRAINT `contacts_owner_id_users_id_fk` FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_invited_by_users_id_fk` FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_server_id_servers_id_fk` FOREIGN KEY (`server_id`) REFERENCES `servers`(`id`) ON DELETE cascade ON UPDATE no action;