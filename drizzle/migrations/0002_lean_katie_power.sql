CREATE TABLE `service_worksheets` (
	`id` text PRIMARY KEY NOT NULL,
	`service_order_id` text NOT NULL,
	`ac_unit_id` text NOT NULL,
	`worksheet_type` text NOT NULL,
	`data_json` text NOT NULL,
	`completed_count` integer DEFAULT 0 NOT NULL,
	`total_count` integer DEFAULT 0 NOT NULL,
	`updated_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`service_order_id`) REFERENCES `service_orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ac_unit_id`) REFERENCES `ac_units`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
