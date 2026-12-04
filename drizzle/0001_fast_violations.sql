CREATE TABLE `sticker_limits` (
	`key` varchar(80) NOT NULL,
	`day` date NOT NULL,
	`count` int unsigned NOT NULL,
	CONSTRAINT `sticker_limits_key_day_pk` PRIMARY KEY(`key`,`day`)
);
--> statement-breakpoint
CREATE TABLE `stickers` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`lat` double NOT NULL,
	`lng` double NOT NULL,
	`design` varchar(32) NOT NULL,
	`tilt` tinyint NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `stickers_id` PRIMARY KEY(`id`)
);
