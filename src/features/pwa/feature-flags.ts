import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase'

export interface AppFeatureFlags {
  pwa_install_prompts_enabled: boolean
  push_notifications_enabled: boolean
  push_scheduler_enabled: boolean
  circle_progress_v2_enabled: boolean
  friends_feed_enabled: boolean
  motivational_features_enabled: boolean
}

export const DEFAULT_FEATURE_FLAGS: AppFeatureFlags = {
  pwa_install_prompts_enabled: true,
  push_notifications_enabled: true,
  push_scheduler_enabled: false,
  circle_progress_v2_enabled: true,
  friends_feed_enabled: true,
  motivational_features_enabled: true,
}

export async function fetchFeatureFlags(): Promise<AppFeatureFlags> {
  if (!isSupabaseConfigured) return DEFAULT_FEATURE_FLAGS
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_feature_flags')
  if (error || !data || typeof data !== 'object') return DEFAULT_FEATURE_FLAGS
  const raw = data as Partial<AppFeatureFlags>
  return {
    pwa_install_prompts_enabled: raw.pwa_install_prompts_enabled ?? true,
    push_notifications_enabled: raw.push_notifications_enabled ?? true,
    push_scheduler_enabled: raw.push_scheduler_enabled ?? false,
    circle_progress_v2_enabled: raw.circle_progress_v2_enabled ?? true,
    friends_feed_enabled: raw.friends_feed_enabled ?? true,
    motivational_features_enabled: raw.motivational_features_enabled ?? true,
  }
}

