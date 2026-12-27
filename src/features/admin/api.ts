import type { MembershipStatus, RegistrationMode } from '@/features/auth/types'
import type { AppFeatureFlags } from '@/features/pwa/feature-flags'
import { getSupabaseClient } from '@/lib/supabase'

export interface AdminMetrics {
  registration_mode: RegistrationMode
  active_members: number
  pending_onboarding: number
  suspended_members: number
  open_reports: number
  active_circles: number
  active_announcements: number
}

export interface AdminMemberRow {
  user_id: string
  username: string
  display_name: string
  status: MembershipStatus
  is_admin: boolean
  created_at: string
}

export interface AdminInviteRow {
  id: string
  expires_at: string
  used_at: string | null
  revoked_at: string | null
  created_at: string
}

export interface AdminReportRow {
  id: string
  reporter_username: string
  target_username: string
  target_user_id: string | null
  reason: string
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed'
  resolution_note: string
  created_at: string
}

export interface AdminAuditRow {
  id: string
  actor_username: string
  action: string
  target_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface AdminAnnouncementRow {
  id: string
  title: string
  body: string
  published_at: string
  expires_at: string | null
}

export async function adminGetMetrics(): Promise<AdminMetrics> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_get_aggregate_metrics')
  if (error) throw error
  return data as unknown as AdminMetrics
}

export async function adminSetRegistrationMode(mode: RegistrationMode): Promise<RegistrationMode> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_set_registration_mode', { p_mode: mode })
  if (error) throw error
  return data as RegistrationMode
}

export async function adminIssueInvite(
  expiresInHours = 168,
): Promise<{ invite_id: string; token: string; expires_at: string }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('issue_registration_invite', {
    p_expires_in_hours: expiresInHours,
  })
  if (error) throw error
  return data as unknown as { invite_id: string; token: string; expires_at: string }
}

export async function adminListInvites(): Promise<AdminInviteRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_list_registration_invites')
  if (error) throw error
  return (data ?? []) as unknown as AdminInviteRow[]
}

export async function adminRevokeInvite(inviteId: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('admin_revoke_registration_invite', {
    p_invite_id: inviteId,
  })
  if (error) throw error
}

export async function adminListMembers(search?: string): Promise<AdminMemberRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_list_members', {
    p_search: search?.trim() || undefined,
    p_limit: 50,
  })
  if (error) throw error
  return (data ?? []) as unknown as AdminMemberRow[]
}

export async function adminSetMembershipStatus(
  userId: string,
  status: MembershipStatus,
): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('admin_set_membership_status', {
    p_target_user_id: userId,
    p_status: status,
  })
  if (error) throw error
}

export async function adminListReports(): Promise<AdminReportRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_list_reports')
  if (error) throw error
  return (data ?? []) as unknown as AdminReportRow[]
}

export async function adminResolveReport(
  reportId: string,
  status: 'reviewed' | 'resolved' | 'dismissed',
  resolutionNote: string,
): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('admin_resolve_report', {
    p_report_id: reportId,
    p_status: status,
    p_resolution_note: resolutionNote,
  })
  if (error) throw error
}

export async function adminListAnnouncements(): Promise<AdminAnnouncementRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_announcements')
  if (error) throw error
  return (data ?? []) as unknown as AdminAnnouncementRow[]
}

export async function adminPublishAnnouncement(title: string, body: string): Promise<string> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_publish_announcement', {
    p_title: title,
    p_body: body,
  })
  if (error) throw error
  return data as string
}

export async function adminArchiveAnnouncement(id: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('admin_archive_announcement', { p_id: id })
  if (error) throw error
}

export async function adminListAuditLogs(): Promise<AdminAuditRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_list_audit_logs', { p_limit: 30 })
  if (error) throw error
  return (data ?? []) as unknown as AdminAuditRow[]
}

export async function adminSetFeatureFlags(
  flags: Partial<AppFeatureFlags>,
): Promise<AppFeatureFlags> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('admin_set_feature_flags', {
    p_pwa_install_prompts_enabled: flags.pwa_install_prompts_enabled ?? undefined,
    p_push_notifications_enabled: flags.push_notifications_enabled ?? undefined,
    p_push_scheduler_enabled: flags.push_scheduler_enabled ?? undefined,
    p_circle_progress_v2_enabled: flags.circle_progress_v2_enabled ?? undefined,
    p_friends_feed_enabled: flags.friends_feed_enabled ?? undefined,
    p_motivational_features_enabled: flags.motivational_features_enabled ?? undefined,
  })
  if (error) throw error
  return data as unknown as AppFeatureFlags
}

