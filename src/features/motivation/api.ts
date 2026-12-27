import { getSupabaseClient } from '@/lib/supabase'
import type { MilestoneKey } from '@/features/motivation/milestones'

export interface UserMilestoneRow {
  milestone_key: MilestoneKey
  achieved_at: string
}

export async function listMyMilestones(): Promise<UserMilestoneRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_milestones')
  if (error) throw error
  return (data ?? []) as UserMilestoneRow[]
}

export async function recordMyMilestones(keys: MilestoneKey[]): Promise<MilestoneKey[]> {
  if (keys.length === 0) return []
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('record_my_milestones', { p_keys: keys })
  if (error) throw error
  return (data ?? []) as MilestoneKey[]
}

