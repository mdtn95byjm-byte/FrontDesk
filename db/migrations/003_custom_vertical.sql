-- Migration 003: Convert business_vertical enum to TEXT
-- Supports custom business verticals typed by users in onboarding.

-- 1. businesses table: convert vertical from enum to TEXT
ALTER TABLE businesses ADD COLUMN vertical_new TEXT;
UPDATE businesses SET vertical_new = vertical::text;
ALTER TABLE businesses DROP COLUMN vertical;
ALTER TABLE businesses RENAME COLUMN vertical_new TO vertical;

-- 2. system_prompts table: convert vertical from enum to TEXT
ALTER TABLE system_prompts ADD COLUMN vertical_new TEXT;
UPDATE system_prompts SET vertical_new = vertical::text;
ALTER TABLE system_prompts DROP COLUMN vertical;
ALTER TABLE system_prompts RENAME COLUMN vertical_new TO vertical;
