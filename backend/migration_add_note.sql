-- Migration: Add note column to commits table
-- Run this in your Supabase SQL Editor

ALTER TABLE public.commits ADD COLUMN IF NOT EXISTS note text;
