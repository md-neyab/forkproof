/**
 * Forkproof — Supabase Client
 * Initializes the Supabase JS client with env vars from Vite.
 * Defensive: if keys are missing, logs a warning but doesn't crash.
 */

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "[Forkproof] VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY not set — auth will not work.\n" +
    "Add these to your .env file:\n" +
    "  VITE_SUPABASE_URL=https://your-project.supabase.co\n" +
    "  VITE_SUPABASE_ANON_KEY=your-anon-key"
  );
}

// Use placeholder values so createClient doesn't throw — auth calls will still fail gracefully
export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key"
);
