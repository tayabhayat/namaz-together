import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Heart, Search, UserCheck, UserPlus, Users, Volume2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { fetchMySettings } from '@/features/auth/api'
import {
  followMember,
  listCommunityDirectory,
  listMyBlocks,
  listMyFollowing,
  listMyReceivedReactions,
  sendReaction,
  unblockMember,
  unfollowMember,
} from '@/features/community/api'
import { MemberAvatar } from '@/features/community/components/MemberAvatar'
import { SharedProgressView } from '@/features/community/components/SharedProgressView'
import {
  hasAnySharedProgress,
  REACTION_LABELS,
  type DirectoryMember,
  type ReactionKind,
} from '@/features/community/types'
import {
  getLocalDateInTimeZone,
  resolveTimeZone,
} from '@/features/prayers/domain/date-utils'
import { fetchFeatureFlags } from '@/features/pwa/feature-flags'
import { cn } from '@/lib/cn'
import { toSafeErrorMessage } from '@/lib/errors'
import { getSupabaseClient } from '@/lib/supabase'

type TabKey = 'following' | 'find' | 'blocked'

interface AnnouncementRow {
  id: string
  title: string
  body: string
  published_at: string
}

async function fetchAnnouncements(): Promise<AnnouncementRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_announcements')
  if (error) return []
  return (data ?? []) as AnnouncementRow[]
}

const QUICK_REACTIONS: ReactionKind[] = ['mashallah', 'dua', 'keep_going', 'encouragement']

export function CommunityPage() {
  const qc = useQueryClient()
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const flagsQuery = useQuery({
    queryKey: ['feature-flags'],
    queryFn: fetchFeatureFlags,
    staleTime: 120_000,
  })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])

  const [activeTab, setActiveTab] = useState<TabKey>('following')
  const [searchInput, setSearchInput] = useState('')
  const [cursorHistory, setCursorHistory] = useState<(string | null)[]>([null])
  const [busyUser, setBusyUser] = useState<string | null>(null)
  const [sendingReaction, setSendingReaction] = useState<string | null>(null)
  const [sentReactions, setSentReactions] = useState<Record<string, boolean>>({})

  const currentCursor = cursorHistory[cursorHistory.length - 1] ?? null
  const normalizedSearch = searchInput.trim().slice(0, 64)

  const directoryQuery = useQuery({
    queryKey: ['community-directory', today, normalizedSearch, currentCursor],
    queryFn: () =>
      listCommunityDirectory({
        localDate: today,
        search: normalizedSearch,
        cursorUsername: currentCursor,
        limit: 20,
      }),
    enabled: activeTab === 'find',
  })

  const followingQuery = useQuery({
    queryKey: ['community-following', today],
    queryFn: () => listMyFollowing(today),
    enabled: activeTab === 'following',
  })

  const blocksQuery = useQuery({
    queryKey: ['community-blocks'],
    queryFn: listMyBlocks,
    enabled: activeTab === 'blocked',
  })

  const receivedReactionsQuery = useQuery({
    queryKey: ['received-reactions'],
    queryFn: () => listMyReceivedReactions(10),
  })

  const announcementsQuery = useQuery({
    queryKey: ['community-announcements'],
    queryFn: fetchAnnouncements,
  })

  const feedEnabled = flagsQuery.data?.friends_feed_enabled ?? true

  async function handleToggleFollow(member: DirectoryMember) {
    setBusyUser(member.username)
    try {
      if (member.is_following) {
        await unfollowMember(member.username)
        toast.success(`Unfollowed @${member.username}`)
      } else {
        await followMember(member.username)
        toast.success(`Following @${member.username}`)
      }
      await qc.invalidateQueries({ queryKey: ['community-directory'] })
      await qc.invalidateQueries({ queryKey: ['community-following'] })
      await qc.invalidateQueries({ queryKey: ['friends-activity-feed'] })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyUser(null)
    }
  }

  async function handleQuickReaction(username: string, kind: ReactionKind) {
    const key = `${username}:${kind}`
    if (sentReactions[key]) return
    setSendingReaction(key)
    try {
      await sendReaction({ recipientUsername: username, localDate: today, kind })
      setSentReactions((prev) => ({ ...prev, [key]: true }))
      toast.success(`Sent ${REACTION_LABELS[kind]} to @${username}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSendingReaction(null)
    }
  }

  async function handleUnblock(username: string) {
    setBusyUser(username)
    try {
      await unblockMember(username)
      toast.success(`Unblocked @${username}`)
      await qc.invalidateQueries({ queryKey: ['community-blocks'] })
      await qc.invalidateQueries({ queryKey: ['community-directory'] })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyUser(null)
    }
  }

  const members = activeTab === 'find' ? (directoryQuery.data ?? []) : (followingQuery.data ?? [])
  const hasMore = activeTab === 'find' && members.length === 20

  return (
    <AppShell
      title="Friends"
      subtitle="Consented progress from friends you follow, plus Find Friends for opted-in members."
    >
      <div className="space-y-5">
        {(announcementsQuery.data?.length ?? 0) > 0 ? (
          <section aria-label="Community announcements" className="space-y-2.5">
            {announcementsQuery.data?.slice(0, 2).map((ann) => (
              <div
                key={ann.id}
                className="flex items-start gap-3 rounded-[var(--radius-card)] border border-primary/25 bg-primary-subtle/50 px-4 py-3 text-sm"
              >
                <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-text">{ann.title}</p>
                  <p className="text-xs text-text-muted whitespace-pre-line">{ann.body}</p>
                </div>
              </div>
            ))}
          </section>
        ) : null}

        {/* Touch-friendly Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="Friends views"
            className="flex max-w-full overflow-x-auto rounded-[var(--radius-control)] border border-border bg-surface p-1"
          >
            {(
              [
                ['following', 'Following'],
                ['find', 'Find Friends'],
                ['blocked', 'Blocked'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                onClick={() => setActiveTab(key)}
                className={cn(
                  'min-h-11 shrink-0 rounded-[6px] px-3.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-9 cursor-pointer',
                  activeTab === key
                    ? 'bg-primary text-primary-foreground'
                    : 'text-text-muted hover:bg-surface-subtle hover:text-text',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/circles">
                <Users className="h-4 w-4" aria-hidden="true" />
                Prayer Circles
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/settings/privacy">Sharing</Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-8">
            {activeTab === 'find' ? (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <Input
                  aria-label="Search registered members by name or username"
                  placeholder="Find friends by display name or @username…"
                  value={searchInput}
                  maxLength={64}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setSearchInput(e.target.value)
                    setCursorHistory([null])
                  }}
                  className="pl-10"
                />
              </div>
            ) : null}

            {activeTab === 'blocked' ? (
              blocksQuery.isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : blocksQuery.isError ? (
                <ErrorState
                  description="Couldn't load your blocked accounts list."
                  onRetry={() => void blocksQuery.refetch()}
                />
              ) : (blocksQuery.data?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No blocked accounts"
                  description="Blocking hides both accounts from each other across profiles, shared progress, circles, and reactions."
                />
              ) : (
                <div className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
                  {blocksQuery.data?.map((b) => (
                    <div
                      key={b.username}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                    >
                      <div>
                        <p className="text-sm font-medium text-text">{b.display_name}</p>
                        <p className="text-xs text-text-muted">@{b.username}</p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyUser === b.username}
                        onClick={() => void handleUnblock(b.username)}
                      >
                        Unblock
                      </Button>
                    </div>
                  ))}
                </div>
              )
            ) : (activeTab === 'find' ? directoryQuery.isLoading : followingQuery.isLoading) ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (activeTab === 'find' ? directoryQuery.isError : followingQuery.isError) ? (
              <ErrorState
                description="Couldn't load members right now."
                onRetry={() =>
                  void (activeTab === 'find' ? directoryQuery.refetch() : followingQuery.refetch())
                }
              />
            ) : members.length === 0 ? (
              <EmptyState
                title={
                  activeTab === 'following'
                    ? "You're not following anyone yet"
                    : normalizedSearch
                      ? 'No matching members'
                      : 'No members in Find Friends yet'
                }
                description={
                  activeTab === 'following'
                    ? 'Switch to Find Friends to follow family or friends who opted into discovery.'
                    : 'Only active members who turn on directory visibility appear here.'
                }
                action={
                  activeTab === 'following' ? (
                    <Button type="button" size="sm" onClick={() => setActiveTab('find')}>
                      Find Friends
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <section aria-label={activeTab === 'following' ? 'Following feed' : 'Find Friends'}>
                <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
                  {members.map((member) => {
                    const memberSharesAny = hasAnySharedProgress(member.shared_progress)
                    return (
                      <li key={member.username} className="space-y-3 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <Link
                            to={`/u/${encodeURIComponent(member.username)}`}
                            className="flex min-h-11 min-w-0 items-center gap-3 rounded-[var(--radius-control)] focus-visible:outline-2 focus-visible:outline-focus-ring"
                          >
                            <MemberAvatar
                              avatarPath={member.avatar_path}
                              displayName={member.display_name}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-text hover:underline">
                                {member.display_name}
                              </p>
                              <p className="truncate text-xs text-text-muted">@{member.username}</p>
                            </div>
                          </Link>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`/u/${encodeURIComponent(member.username)}`}>
                                View profile
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              variant={member.is_following ? 'secondary' : 'outline'}
                              size="sm"
                              disabled={busyUser === member.username}
                              onClick={() => void handleToggleFollow(member)}
                            >
                              {member.is_following ? (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                  Following
                                </>
                              ) : (
                                <>
                                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                  Follow
                                </>
                              )}
                            </Button>
                          </div>
                        </div>

                        {feedEnabled || activeTab === 'find' ? (
                          <SharedProgressView progress={member.shared_progress} compact />
                        ) : null}

                        {activeTab === 'following' && feedEnabled && memberSharesAny ? (
                          <div
                            role="group"
                            aria-label={`Send encouragement to ${member.display_name}`}
                            className="flex flex-wrap items-center gap-1.5 pt-0.5"
                          >
                            {QUICK_REACTIONS.map((kind) => {
                              const reactionKey = `${member.username}:${kind}`
                              const alreadySent = Boolean(sentReactions[reactionKey])
                              return (
                                <Button
                                  key={kind}
                                  type="button"
                                  variant={alreadySent ? 'secondary' : 'outline'}
                                  size="sm"
                                  disabled={alreadySent || sendingReaction === reactionKey}
                                  onClick={() => void handleQuickReaction(member.username, kind)}
                                  className="text-xs"
                                >
                                  <Heart
                                    className="h-3.5 w-3.5 text-primary-text"
                                    aria-hidden="true"
                                  />
                                  {alreadySent
                                    ? `${REACTION_LABELS[kind]} (Sent)`
                                    : REACTION_LABELS[kind]}
                                </Button>
                              )
                            })}
                          </div>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>

                {activeTab === 'find' && (cursorHistory.length > 1 || hasMore) ? (
                  <div className="flex items-center justify-between pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={cursorHistory.length <= 1}
                      onClick={() => setCursorHistory((prev) => prev.slice(0, -1))}
                    >
                      Previous page
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!hasMore}
                      onClick={() => {
                        const last = members[members.length - 1]
                        if (last) setCursorHistory((prev) => [...prev, last.username])
                      }}
                    >
                      Next page
                    </Button>
                  </div>
                ) : null}
              </section>
            )}
          </div>

          {/* Right Sidebar: Recent Encouragement */}
          <aside className="lg:col-span-4" aria-label="Recent encouragement">
            <Card>
              <CardHeader>
                <CardTitle>Encouragement Received</CardTitle>
                <CardDescription className="text-xs">
                  Duas and notes from friends and family.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {receivedReactionsQuery.isLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : (receivedReactionsQuery.data?.length ?? 0) === 0 ? (
                  <p className="text-xs leading-relaxed text-text-muted">
                    None yet. Turn on progress sharing in Privacy settings if you want family or
                    friends to send duas.
                  </p>
                ) : (
                  <ul className="divide-y divide-border text-sm">
                    {receivedReactionsQuery.data?.map((r) => (
                      <li key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-text">{r.sender_display_name}</span>
                          <Badge variant="completed">{REACTION_LABELS[r.kind]}</Badge>
                        </div>
                        <p className="mt-0.5 tabular-nums text-xs text-text-muted">
                          @{r.sender_username} &middot; {r.local_date}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}
