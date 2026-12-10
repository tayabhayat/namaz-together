import type { LocalDate } from '@/features/prayers/domain/date-utils'
import type { PrayerName } from '@/features/prayers/domain/prayer-analytics'
import { getSupabaseClient } from '@/lib/supabase'

export interface QazaRecord {
  id: string
  prayer: PrayerName
  original_date: LocalDate | null
  completed_at: string | null
  note: string
  created_at: string
}

export async function listMyQaza(): Promise<QazaRecord[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('qaza_records')
    .select('id, prayer, original_date, completed_at, note, created_at')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as QazaRecord[]
}

export async function addMyQaza(input: {
  prayer: PrayerName
  originalDate?: LocalDate | null
  note?: string
}): Promise<QazaRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('add_my_qaza', {
    p_prayer: input.prayer,
    p_original_date: input.originalDate || undefined,
    p_note: input.note ?? '',
  })
  if (error) throw error
  return data as unknown as QazaRecord
}

export async function setMyQazaCompleted(qazaId: string, completed: boolean): Promise<QazaRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('set_my_qaza_completed', {
    p_qaza_id: qazaId,
    p_completed: completed,
  })
  if (error) throw error
  return data as unknown as QazaRecord
}

export async function deleteMyQaza(qazaId: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('delete_my_qaza', { p_qaza_id: qazaId })
  if (error) throw error
}

