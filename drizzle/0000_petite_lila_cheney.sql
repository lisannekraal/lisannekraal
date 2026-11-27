CREATE TABLE `counters` (
	`name` varchar(32) NOT NULL,
	`value` bigint unsigned NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `counters_name` PRIMARY KEY(`name`)
);
