-- Migration 004: Add postcode and payment_method to businesses
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS postcode TEXT,
  ADD COLUMN IF NOT EXISTS payment_method TEXT;
