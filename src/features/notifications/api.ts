import { getSupabaseClient } from '@/lib/supabase'

export interface NotificationRow {
  id: string
  kind: string
  title: string
  body: string
  link_path: string | null
  read_at: string | null
  created_at: string
}

export interface ReminderPreferences {
  in_site_enabled: boolean
  browser_enabled: boolean
  prayers: {
    fajr: boolean
    dhuhr: boolean
    asr: boolean
    maghrib: boolean
    isha: boolean
  }
}

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  in_site_enabled: true,
  browser_enabled: false,
  prayers: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
}

export async function listMyNotifications(): Promise<NotificationRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('notifications')
    .select('id, kind, title, body, link_path, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return (data ?? []) as NotificationRow[]
}

export async function markNotificationRead(id: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('mark_notification_read', { p_notification_id: id })
  if (error) throw error
}

export async function markAllNotificationsRead(): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('mark_all_notifications_read')
  if (error) throw error
}

export async function fetchReminderPreferences(): Promise<ReminderPreferences> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return DEFAULT_REMINDER_PREFERENCES

  const { data, error } = await supabase
    .from('user_settings')
    .select('reminder_preferences')
    .eq('user_id', user.id)
    .single()
  if (error || !data?.reminder_preferences) return DEFAULT_REMINDER_PREFERENCES

  const raw = data.reminder_preferences as Partial<ReminderPreferences>
  return {
    in_site_enabled: raw.in_site_enabled ?? true,
    browser_enabled: raw.browser_enabled ?? false,
    prayers: {
      fajr: raw.prayers?.fajr ?? true,
      dhuhr: raw.prayers?.dhuhr ?? true,
      asr: raw.prayers?.asr ?? true,
      maghrib: raw.prayers?.maghrib ?? true,
      isha: raw.prayers?.isha ?? true,
    },
  }
}

export async function saveReminderPreferences(prefs: ReminderPreferences): Promise<void> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  const { error } = await supabase
    .from('user_settings')
    .update({ reminder_preferences: prefs as unknown as Record<string, never> })
    .eq('user_id', user.id)
  if (error) throw error
}

