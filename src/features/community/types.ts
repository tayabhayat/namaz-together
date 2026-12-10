import type { PrayerName } from '@/features/prayers/domain/prayer-analytics'

export type ReactionKind = 'dua' | 'mashallah' | 'keep_going' | 'encouragement'

export const REACTION_LABELS: Record<ReactionKind, string> = {
  dua: 'Dua',
  mashallah: 'MashaAllah',
  keep_going: 'Keep going',
  encouragement: 'Encouragement',
}

/**
 * Strictly opt-in fields returned by server-side build_authorized_progress().
 * Absent fields mean either unshared or not applicable — NEVER imply missed or excused.
 */
export interface SharedProgressPayload {
  daily_completed_count?: number
  completed_prayers?: PrayerName[]
  weekly_completed_total?: number
  monthly_completed_total?: number
  current_streak?: number
}

export interface DirectoryMember {
  username: string
  display_name: string
  avatar_path: string | null
  is_following: boolean
  shared_progress: SharedProgressPayload
}

export interface MemberProfileSummary {
  username: string
  display_name: string
  avatar_path: string | null
  is_self: boolean
  is_following: boolean
  shared_progress: SharedProgressPayload
}

export interface BlockedMember {
  username: string
  display_name: string
  blocked_at: string
}

export interface ReceivedReaction {
  id: string
  sender_username: string
  sender_display_name: string
  local_date: string
  kind: ReactionKind
  created_at: string
}

export function hasAnySharedProgress(progress: SharedProgressPayload | null | undefined): boolean {
  if (!progress) return false
  return (
    progress.daily_completed_count !== undefined ||
    progress.completed_prayers !== undefined ||
    progress.weekly_completed_total !== undefined ||
    progress.monthly_completed_total !== undefined ||
    progress.current_streak !== undefined
  )
}

