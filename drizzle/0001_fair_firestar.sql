DROP INDEX `messages_sender_idx`;--> statement-breakpoint
CREATE INDEX `messages_sender_created_idx` ON `messages` (`sender_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `matches` ADD `ended_at` integer;--> statement-breakpoint
ALTER TABLE `profiles` ADD `style_tags` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE INDEX `reports_pair_created_idx` ON `reports` (`reporter_id`,`reported_id`,`created_at`);