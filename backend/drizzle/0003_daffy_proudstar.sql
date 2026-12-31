ALTER TABLE `alerts` MODIFY COLUMN `status` enum('pending','sent','failed','skipped') NOT NULL;--> statement-breakpoint
ALTER TABLE `alerts` ADD `attempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `alerts` ADD `next_attempt_at` datetime(3);--> statement-breakpoint
CREATE INDEX `alerts_due_idx` ON `alerts` (`status`,`next_attempt_at`);