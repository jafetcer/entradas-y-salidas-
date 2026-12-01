CREATE TABLE `equipment` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(40) NOT NULL,
	`name` varchar(250) NOT NULL,
	`normalizedName` varchar(250) NOT NULL,
	`category` varchar(120) NOT NULL,
	`state` enum('unknown','warehouse','outside') NOT NULL DEFAULT 'unknown',
	`departureMs` bigint,
	`destination` varchar(200),
	`technician` varchar(200),
	`version` int NOT NULL DEFAULT 0,
	`createdMs` bigint NOT NULL,
	CONSTRAINT `equipment_id` PRIMARY KEY(`id`),
	CONSTRAINT `equipment_code_unique` UNIQUE(`code`),
	CONSTRAINT `equipment_normalizedName_unique` UNIQUE(`normalizedName`)
);
--> statement-breakpoint
CREATE TABLE `movements` (
	`id` varchar(36) NOT NULL,
	`equipmentId` int NOT NULL,
	`equipmentName` varchar(250) NOT NULL,
	`equipmentCode` varchar(40) NOT NULL,
	`direction` enum('SALIDA','ENTRADA') NOT NULL,
	`occurredMs` bigint NOT NULL,
	`destination` varchar(200) NOT NULL,
	`technician` varchar(200) NOT NULL,
	`notes` text NOT NULL,
	`source` enum('scanner','camera','photo','manual') NOT NULL,
	`actorOpenId` varchar(64) NOT NULL,
	`actorName` varchar(200) NOT NULL,
	`fingerprint` varchar(64) NOT NULL,
	CONSTRAINT `movements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `operationOptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` enum('destination','technician') NOT NULL,
	`name` varchar(200) NOT NULL,
	`normalizedName` varchar(200) NOT NULL,
	CONSTRAINT `operationOptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `option_kind_name` UNIQUE(`kind`,`normalizedName`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`name` text,
	`email` varchar(320),
	`loginMethod` varchar(64),
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_openId_unique` UNIQUE(`openId`)
);
