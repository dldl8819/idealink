CREATE TABLE `blocks` (
	`blocker_id` text NOT NULL,
	`blocked_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`blocker_id`, `blocked_id`),
	FOREIGN KEY (`blocker_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`blocked_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "blocks_not_self_check" CHECK("blocks"."blocker_id" != "blocks"."blocked_id")
);
--> statement-breakpoint
CREATE INDEX `blocks_blocked_idx` ON `blocks` (`blocked_id`);--> statement-breakpoint
CREATE TABLE `matches` (
	`id` text PRIMARY KEY NOT NULL,
	`user_a_id` text NOT NULL,
	`user_b_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`last_message_at` integer,
	FOREIGN KEY (`user_a_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_b_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "matches_canonical_pair_check" CHECK("matches"."user_a_id" < "matches"."user_b_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `matches_pair_unique` ON `matches` (`user_a_id`,`user_b_id`);--> statement-breakpoint
CREATE INDEX `matches_user_a_idx` ON `matches` (`user_a_id`,`last_message_at`);--> statement-breakpoint
CREATE INDEX `matches_user_b_idx` ON `matches` (`user_b_id`,`last_message_at`);--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`match_id` text NOT NULL,
	`sender_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`read_at` integer,
	FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sender_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `messages_match_created_idx` ON `messages` (`match_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `messages_sender_idx` ON `messages` (`sender_id`);--> statement-breakpoint
CREATE TABLE `preferences` (
	`user_id` text PRIMARY KEY NOT NULL,
	`preferred_genders` text NOT NULL,
	`preferred_relationship_goals` text NOT NULL,
	`min_age` integer NOT NULL,
	`max_age` integer NOT NULL,
	`min_height_cm` integer NOT NULL,
	`max_height_cm` integer NOT NULL,
	`preferred_residences` text NOT NULL,
	`preferred_smoking` text NOT NULL,
	`preferred_drinking` text NOT NULL,
	`preferred_religions` text NOT NULL,
	`desired_appearance` text NOT NULL,
	`dealbreakers` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`public_id` text NOT NULL,
	`nickname` text NOT NULL,
	`birth_year` integer NOT NULL,
	`gender` text NOT NULL,
	`relationship_goal` text NOT NULL,
	`height_cm` integer NOT NULL,
	`residence` text NOT NULL,
	`smoking` text NOT NULL,
	`drinking` text NOT NULL,
	`religion` text NOT NULL,
	`appearance` text NOT NULL,
	`bio` text NOT NULL,
	`interests` text NOT NULL,
	`visible_fields` text NOT NULL,
	`onboarding_complete` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT "profiles_birth_year_check" CHECK("profiles"."birth_year" >= 1900 AND "profiles"."birth_year" <= 2100),
	CONSTRAINT "profiles_height_check" CHECK("profiles"."height_cm" >= 120 AND "profiles"."height_cm" <= 230),
	CONSTRAINT "profiles_relationship_goal_check" CHECK("profiles"."relationship_goal" IN ('long_term', 'marriage', 'casual', 'friendship', 'not_sure')),
	CONSTRAINT "profiles_residence_check" CHECK("profiles"."residence" IN ('서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_public_id_unique` ON `profiles` (`public_id`);--> statement-breakpoint
CREATE INDEX `profiles_discovery_idx` ON `profiles` (`onboarding_complete`,`updated_at`);--> statement-breakpoint
CREATE TABLE `reactions` (
	`id` text PRIMARY KEY NOT NULL,
	`from_user_id` text NOT NULL,
	`to_user_id` text NOT NULL,
	`type` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`from_user_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`to_user_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "reactions_not_self_check" CHECK("reactions"."from_user_id" != "reactions"."to_user_id"),
	CONSTRAINT "reactions_type_check" CHECK("reactions"."type" IN ('like', 'pass'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reactions_pair_unique` ON `reactions` (`from_user_id`,`to_user_id`);--> statement-breakpoint
CREATE INDEX `reactions_to_type_idx` ON `reactions` (`to_user_id`,`type`);--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`reporter_id` text NOT NULL,
	`reported_id` text NOT NULL,
	`reason` text NOT NULL,
	`details` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`reporter_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reported_id`) REFERENCES `profiles`(`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "reports_not_self_check" CHECK("reports"."reporter_id" != "reports"."reported_id"),
	CONSTRAINT "reports_reason_check" CHECK("reports"."reason" IN ('spam', 'harassment', 'impersonation', 'inappropriate', 'other'))
);
--> statement-breakpoint
CREATE INDEX `reports_reported_created_idx` ON `reports` (`reported_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reports_reporter_created_idx` ON `reports` (`reporter_id`,`created_at`);