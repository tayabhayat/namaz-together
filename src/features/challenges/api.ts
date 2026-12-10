import type { LocalDate } from '@/features/prayers/domain/date-utils'
import { getSupabaseClient } from '@/lib/supabase'

export interface ChallengeRow {
  id: string
  title: string
  description: string
  circle_id: string | null
  circle_name: string | null
  start_date: LocalDate
  end_date: LocalDate
  participant_count: number
  is_joined: boolean
  my_prayed_count: number
}

export async function listChallenges(): Promise<ChallengeRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_challenges')
  if (error) throw error
  return (data ?? []) as unknown as ChallengeRow[]
}

export async function createChallenge(input: {
  title: string
  description: string
  startDate: LocalDate
  endDate: LocalDate
  circleId?: string | null
}): Promise<string> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('create_challenge', {
    p_title: input.title,
    p_description: input.description,
    p_start_date: input.startDate,
    p_end_date: input.endDate,
    p_circle_id: input.circleId || undefined,
  })
  if (error) throw error
  return data as string
}

export async function joinChallenge(challengeId: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('join_challenge', { p_challenge_id: challengeId })
  if (error) throw error
}

export async function leaveChallenge(challengeId: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('leave_challenge', { p_challenge_id: challengeId })
  if (error) throw error
}

