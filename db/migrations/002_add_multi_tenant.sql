-- Migration 002: Add multi-tenant fields to businesses table
-- Adds Clerk user linking and trial/subscription tracking.

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS clerk_user_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'trialing',
  ADD COLUMN IF NOT EXISTS subscription_tier TEXT;

-- Index on clerk_user_id for fast lookups
CREATE INDEX IF NOT EXISTS idx_businesses_clerk_user_id ON businesses(clerk_user_id);
