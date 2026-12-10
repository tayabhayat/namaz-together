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

export interface CircleMemberSummary {
  username: string
  display_name: string
  avatar_path: string | null
  role: 'owner' | 'member'
  is_self: boolean
  circle_sharing_enabled: boolean
  shared_progress: SharedProgressPayload
}

export interface CircleDetail {
  id: string
  name: string
  description: string
  my_role: 'owner' | 'member'
  my_share_progress: boolean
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

