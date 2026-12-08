/**
 * Placeholder Supabase Database type definition for Phase 1 Foundation.
 * Replaced by `supabase gen types typescript --local > src/types/database.ts`
 * starting in Phase 2 migrations (001..008).
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: Record<string, never>
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

