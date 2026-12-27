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

export interface PushNotificationPreferences {
  push_enabled: boolean
  prayers: {
    fajr: boolean
    dhuhr: boolean
    asr: boolean
    maghrib: boolean
    isha: boolean
  }
  offset_minutes: 0 | 5 | 10 | 15 | 30
  follow_up_enabled: boolean
  follow_up_minutes: 15 | 30 | 45 | 60
  daily_logging_reminder_enabled: boolean
  daily_logging_reminder_hour: number
  community_enabled: boolean
  milestones_enabled: boolean
  weekly_recap_enabled: boolean
  celebrations_enabled: boolean
  quiet_hours_enabled: boolean
  quiet_hours_start: number
  quiet_hours_end: number
  updated_at?: string
}

export interface PushDeviceRow {
  id: string
  device_label: string
  created_at: string
  last_success_at: string | null
  is_current: boolean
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

export const DEFAULT_PUSH_PREFERENCES: PushNotificationPreferences = {
  push_enabled: false,
  prayers: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
  offset_minutes: 0,
  follow_up_enabled: false,
  follow_up_minutes: 30,
  daily_logging_reminder_enabled: false,
  daily_logging_reminder_hour: 21,
  community_enabled: true,
  milestones_enabled: true,
  weekly_recap_enabled: true,
  celebrations_enabled: true,
  quiet_hours_enabled: false,
  quiet_hours_start: 23,
  quiet_hours_end: 5,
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

export async function fetchPushPreferences(): Promise<PushNotificationPreferences> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_my_notification_preferences')
  if (error || !data) return DEFAULT_PUSH_PREFERENCES
  const raw = data as Partial<PushNotificationPreferences>
  return {
    ...DEFAULT_PUSH_PREFERENCES,
    ...raw,
    prayers: {
      fajr: raw.prayers?.fajr ?? true,
      dhuhr: raw.prayers?.dhuhr ?? true,
      asr: raw.prayers?.asr ?? true,
      maghrib: raw.prayers?.maghrib ?? true,
      isha: raw.prayers?.isha ?? true,
    },
  }
}

export async function updatePushPreferences(
  prefs: Partial<PushNotificationPreferences>,
): Promise<PushNotificationPreferences> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('update_my_notification_preferences', {
    p_push_enabled: prefs.push_enabled ?? undefined,
    p_prayers: prefs.prayers ?? undefined,
    p_offset_minutes: prefs.offset_minutes ?? undefined,
    p_follow_up_enabled: prefs.follow_up_enabled ?? undefined,
    p_follow_up_minutes: prefs.follow_up_minutes ?? undefined,
    p_daily_logging_reminder_enabled: prefs.daily_logging_reminder_enabled ?? undefined,
    p_daily_logging_reminder_hour: prefs.daily_logging_reminder_hour ?? undefined,
    p_community_enabled: prefs.community_enabled ?? undefined,
    p_milestones_enabled: prefs.milestones_enabled ?? undefined,
    p_weekly_recap_enabled: prefs.weekly_recap_enabled ?? undefined,
    p_celebrations_enabled: prefs.celebrations_enabled ?? undefined,
    p_quiet_hours_enabled: prefs.quiet_hours_enabled ?? undefined,
    p_quiet_hours_start: prefs.quiet_hours_start ?? undefined,
    p_quiet_hours_end: prefs.quiet_hours_end ?? undefined,
  })
  if (error) throw error
  return data as unknown as PushNotificationPreferences
}

export async function registerPushDevice(input: {
  endpoint: string
  p256dh: string
  auth: string
  deviceLabel: string
}): Promise<string> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('register_push_subscription', {
    p_endpoint: input.endpoint,
    p_p256dh: input.p256dh,
    p_auth: input.auth,
    p_device_label: input.deviceLabel,
  })
  if (error) throw error
  return data as string
}

export async function listMyPushDevices(
  currentEndpoint: string | null,
): Promise<PushDeviceRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_push_devices', {
    p_current_endpoint: currentEndpoint ?? undefined,
  })
  if (error) throw error
  return (data ?? []) as PushDeviceRow[]
}

export async function revokePushDevice(id: string): Promise<boolean> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('revoke_push_subscription', {
    p_subscription_id: id,
  })
  if (error) throw error
  return Boolean(data)
}

export async function sendTestPush(): Promise<{ sent: number; total?: number }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.functions.invoke('push-dispatch', {
    body: { action: 'send_test' },
  })
  if (error) throw error
  return data as { sent: number; total?: number }
}
