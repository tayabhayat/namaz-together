import type { LocalDate } from '@/features/prayers/domain/date-utils'
import type {
  PrayerLogRecord,
  PrayerName,
  PrayerStatus,
} from '@/features/prayers/domain/prayer-analytics'
import { getSupabaseClient } from '@/lib/supabase'

export async function listMyPrayers(
  startDate: LocalDate,
  endDate: LocalDate,
): Promise<PrayerLogRecord[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_prayers', {
    p_start_date: startDate,
    p_end_date: endDate,
  })
  if (error) throw error
  return (data ?? []) as PrayerLogRecord[]
}

export async function upsertMyPrayer(input: {
  localDate: LocalDate
  prayer: PrayerName
  status: PrayerStatus
}): Promise<PrayerLogRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('upsert_my_prayer', {
    p_local_date: input.localDate,
    p_prayer: input.prayer,
    p_status: input.status,
  })
  if (error) throw error
  return data as PrayerLogRecord
}

export async function clearMyPrayer(input: {
  localDate: LocalDate
  prayer: PrayerName
}): Promise<boolean> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('clear_my_prayer', {
    p_local_date: input.localDate,
    p_prayer: input.prayer,
  })
  if (error) throw error
  return Boolean(data)
}

export async function markDayExcused(
  localDate: LocalDate,
  overwriteExisting = false,
): Promise<number> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('mark_day_excused', {
    p_local_date: localDate,
    p_overwrite_existing: overwriteExisting,
  })
  if (error) throw error
  return Number(data ?? 0)
}

