CREATE TABLE `accessAccounts` (
	`userId` int NOT NULL,
	`keyHash` varchar(64) NOT NULL,
	`profile` enum('admin','operator','viewer') NOT NULL,
	CONSTRAINT `accessAccounts_userId` PRIMARY KEY(`userId`),
	CONSTRAINT `accessAccounts_keyHash_unique` UNIQUE(`keyHash`)
);
--> statement-breakpoint
CREATE TABLE `accessSessions` (
	`tokenHash` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`expiresMs` bigint NOT NULL,
	CONSTRAINT `accessSessions_tokenHash` PRIMARY KEY(`tokenHash`)
);
--> statement-breakpoint
ALTER TABLE `accessAccounts` ADD CONSTRAINT `accessAccounts_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `accessSessions` ADD CONSTRAINT `accessSessions_userId_accessAccounts_userId_fk` FOREIGN KEY (`userId`) REFERENCES `accessAccounts`(`userId`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `access_sessions_expiry` ON `accessSessions` (`expiresMs`);