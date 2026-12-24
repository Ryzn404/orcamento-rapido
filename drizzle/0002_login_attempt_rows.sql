DROP TABLE `login_attempt`;
--> statement-breakpoint
CREATE TABLE `login_attempt` (
	`id` text PRIMARY KEY NOT NULL,
	`email_hash` text NOT NULL,
	`address_hash` text NOT NULL,
	`wrong` integer NOT NULL,
	`until` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `login_attempt_email_idx` ON `login_attempt` (`email_hash`);