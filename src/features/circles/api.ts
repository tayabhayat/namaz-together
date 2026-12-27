import type { SharedProgressPayload } from '@/features/community/types'
import type { LocalDate } from '@/features/prayers/domain/date-utils'
import { getSupabaseClient } from '@/lib/supabase'

export interface CircleSummary {
  id: string
  name: string
  description: string
  my_role: 'owner' | 'member'
  my_share_progress: boolean
  member_count: number
  created_at: string
}

export interface CircleSharingFlags {
  share_daily_count: boolean
  share_prayer_indicators: boolean
  share_weekly_summary: boolean
  share_monthly_summary: boolean
  share_current_streak: boolean
}

export interface CircleMemberSummary {
  username: string
  display_name: string
  avatar_path: string | null
  role: 'owner' | 'member'
  is_self: boolean
  circle_sharing_enabled: boolean
  sharing_flags?: CircleSharingFlags
  shared_progress: SharedProgressPayload
}

export interface CircleDetail {
  id: string
  name: string
  description: string
  my_role: 'owner' | 'member'
  my_share_progress: boolean
  my_sharing_flags?: CircleSharingFlags
  members: CircleMemberSummary[]
}

export interface CircleInviteRow {
  id: string
  expires_at: string
  used_at: string | null
  revoked_at: string | null
  created_at: string
}

export async function listMyCircles(): Promise<CircleSummary[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_circles')
  if (error) throw error
  return (data ?? []) as unknown as CircleSummary[]
}

export async function createCircle(name: string, description: string): Promise<{ id: string }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('create_circle', {
    p_name: name,
    p_description: description,
  })
  if (error) throw error
  return data as unknown as { id: string }
}

export async function updateCircle(
  circleId: string,
  name: string,
  description: string,
): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('update_circle', {
    p_circle_id: circleId,
    p_name: name,
    p_description: description,
  })
  if (error) throw error
}

export async function deleteCircle(circleId: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('delete_circle', { p_circle_id: circleId })
  if (error) throw error
}

export async function setMyCircleSharing(
  circleId: string,
  shareProgress: boolean,
): Promise<boolean> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('set_my_circle_sharing', {
    p_circle_id: circleId,
    p_share_progress: shareProgress,
  })
  if (error) throw error
  return Boolean(data)
}

export async function issueCircleInvite(
  circleId: string,
  expiresInHours = 168,
): Promise<{ invite_id: string; token: string; expires_at: string }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('issue_circle_invite', {
    p_circle_id: circleId,
    p_expires_in_hours: expiresInHours,
  })
  if (error) throw error
  return data as unknown as { invite_id: string; token: string; expires_at: string }
}

export async function listCircleInvites(circleId: string): Promise<CircleInviteRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_circle_invites', { p_circle_id: circleId })
  if (error) throw error
  return (data ?? []) as unknown as CircleInviteRow[]
}

export async function revokeCircleInvite(inviteId: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('revoke_circle_invite', { p_invite_id: inviteId })
  if (error) throw error
}

export async function acceptCircleInvite(token: string): Promise<{ circle_id: string }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('accept_circle_invite', { p_token: token })
  if (error) throw error
  const payload = data as { ok?: boolean; error?: string; circle_id?: string } | null
  if (!payload || payload.ok === false || !payload.circle_id) {
    throw new Error(payload?.error ?? 'invite_invalid')
  }
  return { circle_id: payload.circle_id }
}

export async function listCircleProgress(
  circleId: string,
  localDate: LocalDate,
): Promise<CircleDetail> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_circle_progress', {
    p_circle_id: circleId,
    p_local_date: localDate,
  })
  if (error) throw error
  return data as unknown as CircleDetail
}

export async function transferCircleOwnership(
  circleId: string,
  newOwnerUsername: string,
): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('transfer_circle_ownership', {
    p_circle_id: circleId,
    p_new_owner_username: newOwnerUsername,
  })
  if (error) throw error
}

export async function leaveOrRemoveCircleMember(
  circleId: string,
  targetUsername?: string,
): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('leave_or_remove_circle_member', {
    p_circle_id: circleId,
    p_target_username: targetUsername ?? undefined,
  })
  if (error) throw error
}

export async function setMyCircleSharingV2(
  circleId: string,
  flags: CircleSharingFlags,
): Promise<CircleSharingFlags> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('set_my_circle_sharing_v2', {
    p_circle_id: circleId,
    p_share_daily_count: flags.share_daily_count,
    p_share_prayer_indicators: flags.share_prayer_indicators,
    p_share_weekly_summary: flags.share_weekly_summary,
    p_share_monthly_summary: flags.share_monthly_summary,
    p_share_current_streak: flags.share_current_streak,
  })
  if (error) throw error
  return data as unknown as CircleSharingFlags
}

export async function issueCircleInviteV2(
  circleId: string,
  expiresInHours = 168,
  maxUses = 1,
): Promise<{ id: string; token: string; expires_at: string; max_uses: number }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('issue_circle_invite_v2', {
    p_circle_id: circleId,
    p_expires_in_hours: expiresInHours,
    p_max_uses: maxUses,
  })
  if (error) throw error
  return data as unknown as { id: string; token: string; expires_at: string; max_uses: number }
}

export async function joinCircleWithInviteV2(
  token: string,
  flags?: Partial<CircleSharingFlags>,
): Promise<{ circle_id: string; circle_name: string }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('join_circle_with_invite_v2', {
    p_token: token,
    p_share_daily_count: flags?.share_daily_count ?? false,
    p_share_prayer_indicators: flags?.share_prayer_indicators ?? false,
    p_share_weekly_summary: flags?.share_weekly_summary ?? false,
    p_share_monthly_summary: flags?.share_monthly_summary ?? false,
    p_share_current_streak: flags?.share_current_streak ?? false,
  })
  if (error) throw error
  return data as unknown as { circle_id: string; circle_name: string }
}

export interface PendingCircleMemberInvite {
  id: string
  circle_id: string
  circle_name: string
  circle_description: string
  inviter_username: string
  inviter_display_name: string
  expires_at: string
  created_at: string
}

export async function sendCircleMemberInvite(
  circleId: string,
  targetUsername: string,
): Promise<string> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('send_circle_member_invite', {
    p_circle_id: circleId,
    p_target_username: targetUsername.trim(),
  })
  if (error) throw error
  return data as string
}

export async function listMyPendingCircleInvites(): Promise<PendingCircleMemberInvite[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_pending_circle_invites')
  if (error) throw error
  return (data ?? []) as unknown as PendingCircleMemberInvite[]
}

export async function respondCircleMemberInvite(params: {
  inviteId: string
  accept: boolean
  flags?: Partial<CircleSharingFlags>
}): Promise<{ accepted: boolean; circle_id: string; circle_name?: string }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('respond_circle_member_invite', {
    p_invite_id: params.inviteId,
    p_accept: params.accept,
    p_share_daily_count: params.flags?.share_daily_count ?? false,
    p_share_prayer_indicators: params.flags?.share_prayer_indicators ?? false,
    p_share_weekly_summary: params.flags?.share_weekly_summary ?? false,
    p_share_monthly_summary: params.flags?.share_monthly_summary ?? false,
    p_share_current_streak: params.flags?.share_current_streak ?? false,
  })
  if (error) throw error
  return data as unknown as { accepted: boolean; circle_id: string; circle_name?: string }
}

