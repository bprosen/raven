-- Carry-over is stored as the month it starts from, not an on/off flag, so
-- turning it on never pulls in years of past leftovers. No category had the
-- flag set yet (it shipped in the same change), so nothing is lost.
ALTER TABLE `categories` ADD `rollover_from` text;
--> statement-breakpoint
ALTER TABLE `categories` DROP COLUMN `rollover`;
