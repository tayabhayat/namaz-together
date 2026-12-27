import type {
  BlockedMember,
  DirectoryMember,
  MemberProfileSummary,
  ReactionKind,
  ReceivedReaction,
} from '@/features/community/types'
import type { LocalDate } from '@/features/prayers/domain/date-utils'
import { clearSensitiveCaches } from '@/lib/query-client'
import { getSupabaseClient } from '@/lib/supabase'

export async function listCommunityDirectory(params: {
  localDate: LocalDate
  search?: string
  cursorUsername?: string | null
  limit?: number
}): Promise<DirectoryMember[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_community_directory', {
    p_local_date: params.localDate,
    p_search: params.search?.trim() || undefined,
    p_cursor_username: params.cursorUsername || undefined,
    p_limit: params.limit ?? 25,
  })
  if (error) throw error
  return (data ?? []) as unknown as DirectoryMember[]
}

export async function getMemberProfile(
  username: string,
  localDate: LocalDate,
): Promise<MemberProfileSummary> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_member_profile', {
    p_username: username,
    p_local_date: localDate,
  })
  if (error) throw error
  return data as unknown as MemberProfileSummary
}

export async function listMyFollowing(localDate: LocalDate): Promise<DirectoryMember[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_following', {
    p_local_date: localDate,
  })
  if (error) throw error
  return ((data ?? []) as unknown as Omit<DirectoryMember, 'is_following'>[]).map((row) => ({
    ...row,
    is_following: true,
  }))
}

export async function followMember(username: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('follow_member', { p_username: username })
  if (error) throw error
}

export async function unfollowMember(username: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('unfollow_member', { p_username: username })
  if (error) throw error
}

export async function blockMember(username: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('block_member', { p_username: username })
  if (error) throw error
  clearSensitiveCaches()
}

export async function unblockMember(username: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('unblock_member', { p_username: username })
  if (error) throw error
  clearSensitiveCaches()
}

export async function listMyBlocks(): Promise<BlockedMember[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_blocks')
  if (error) throw error
  return (data ?? []) as unknown as BlockedMember[]
}

export async function sendReaction(params: {
  recipientUsername: string
  localDate: LocalDate
  kind: ReactionKind
}): Promise<void> {
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('send_reaction', {
    p_recipient_username: params.recipientUsername,
    p_local_date: params.localDate,
    p_kind: params.kind,
  })
  if (error) throw error
}

export async function listMySentReactions(
  recipientUsername: string,
  localDate: LocalDate,
): Promise<ReactionKind[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_sent_reactions', {
    p_recipient_username: recipientUsername,
    p_local_date: localDate,
  })
  if (error) throw error
  return (data ?? []) as ReactionKind[]
}

export async function listMyReceivedReactions(limit = 20): Promise<ReceivedReaction[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_my_received_reactions', { p_limit: limit })
  if (error) throw error
  return (data ?? []) as unknown as ReceivedReaction[]
}

export async function submitReport(targetUsername: string, reason: string): Promise<string> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('submit_report', {
    p_target_username: targetUsername,
    p_reason: reason,
  })
  if (error) throw error
  return data as string
}

export interface FriendsFeedItem {
  username: string
  display_name: string
  avatar_path: string | null
  shared_progress: DirectoryMember['shared_progress']
}

export async function listFriendsActivityFeed(
  localDate: LocalDate,
  limit = 20,
  offset = 0,
): Promise<FriendsFeedItem[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_friends_activity_feed', {
    p_local_date: localDate,
    p_limit: limit,
    p_offset: offset,
  })
  if (error) throw error
  return (data ?? []) as unknown as FriendsFeedItem[]
}

