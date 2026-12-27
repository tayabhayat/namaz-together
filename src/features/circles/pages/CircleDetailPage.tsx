import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Heart,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  Send,
  Share2,
  Trash2,
  UserMinus,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import { fetchMySettings } from '@/features/auth/api'
import {
  deleteCircle,
  issueCircleInviteV2,
  leaveOrRemoveCircleMember,
  listCircleInvites,
  listCircleProgress,
  revokeCircleInvite,
  sendCircleMemberInvite,
  setMyCircleSharingV2,
  transferCircleOwnership,
  type CircleMemberSummary,
  type CircleSharingFlags,
} from '@/features/circles/api'
import { sendReaction } from '@/features/community/api'
import { MemberAvatar } from '@/features/community/components/MemberAvatar'
import {
  hasAnySharedProgress,
  REACTION_LABELS,
  type ReactionKind,
} from '@/features/community/types'
import {
  formatHumanDate,
  getLocalDateInTimeZone,
  getNextDay,
  getPreviousDay,
  isFutureLocalDate,
  resolveTimeZone,
  type LocalDate,
} from '@/features/prayers/domain/date-utils'
import { PRAYER_LABELS, PRAYERS, type PrayerName } from '@/features/prayers/domain/prayer-analytics'
import { cn } from '@/lib/cn'
import { toSafeErrorMessage } from '@/lib/errors'

type ProgressPeriodTab = 'daily' | 'weekly' | 'monthly'

const ALL_CIRCLE_OFF: CircleSharingFlags = {
  share_daily_count: false,
  share_prayer_indicators: false,
  share_weekly_summary: false,
  share_monthly_summary: false,
  share_current_streak: false,
}

const SHORT_PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
}

const CIRCLE_REACTIONS: ReactionKind[] = ['mashallah', 'dua', 'keep_going']

const CIRCLE_CONSENT_OPTIONS: {
  key: keyof CircleSharingFlags
  label: string
  description: string
}[] = [
  {
    key: 'share_daily_count',
    label: 'Daily completed count',
    description: 'Shows your completed prayer count for the selected day.',
  },
  {
    key: 'share_prayer_indicators',
    label: 'Individual completed prayers',
    description: 'Shows checkmarks for completed prayers only. Unmarked prayers never imply missed.',
  },
  {
    key: 'share_weekly_summary',
    label: 'Weekly completed total',
    description: 'Shows your 7-day completed count.',
  },
  {
    key: 'share_monthly_summary',
    label: 'Monthly completed total',
    description: 'Shows your 30-day completed count.',
  },
  {
    key: 'share_current_streak',
    label: 'Current streak',
    description: 'Shows your active consistency streak.',
  },
]

function describeDailyMemberState(member: CircleMemberSummary): string {
  if (!member.circle_sharing_enabled) {
    return 'Sharing disabled for this circle'
  }
  const canIndicators = Boolean(member.sharing_flags?.share_prayer_indicators)
  const canDaily = Boolean(member.sharing_flags?.share_daily_count)
  if (!canIndicators && !canDaily) {
    return 'Daily details not shared'
  }
  const completedCount =
    member.shared_progress.daily_completed_count ??
    (member.shared_progress.completed_prayers?.length ?? 0)
  if (completedCount === 0) {
    return 'Sharing enabled · no completions shared yet'
  }
  return `${completedCount} completed`
}

export function CircleDetailPage() {
  const { id: circleId = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])
  const [selectedDate, setSelectedDate] = useState<LocalDate | null>(null)
  const activeDate = selectedDate && !isFutureLocalDate(selectedDate, today) ? selectedDate : today
  const isToday = activeDate === today

  const detailQuery = useQuery({
    queryKey: ['circle-detail', circleId, activeDate],
    queryFn: () => listCircleProgress(circleId, activeDate),
    enabled: Boolean(circleId),
    retry: false,
  })

  const isOwner = detailQuery.data?.my_role === 'owner'

  const invitesQuery = useQuery({
    queryKey: ['circle-invites', circleId],
    queryFn: () => listCircleInvites(circleId),
    enabled: Boolean(circleId) && isOwner,
  })

  const [periodTab, setPeriodTab] = useState<ProgressPeriodTab>('daily')
  const [sharingExpanded, setSharingExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reactingKey, setReactingKey] = useState<string | null>(null)
  const [issuedToken, setIssuedToken] = useState<string | null>(null)
  const [inviteMaxUses, setInviteMaxUses] = useState<1 | 10>(1)
  const [directUsername, setDirectUsername] = useState('')
  const [sendingDirect, setSendingDirect] = useState(false)
  const [sharingDraft, setSharingDraft] = useState<CircleSharingFlags>(ALL_CIRCLE_OFF)

  const detail = detailQuery.data

  useEffect(() => {
    if (detail?.my_sharing_flags) {
      setSharingDraft(detail.my_sharing_flags)
    }
  }, [detail?.my_sharing_flags])

  async function handleToggleFlag(key: keyof CircleSharingFlags, nextVal: boolean) {
    if (!detail) return
    const nextFlags: CircleSharingFlags = { ...sharingDraft, [key]: nextVal }
    setSharingDraft(nextFlags)
    setBusy(true)
    try {
      await setMyCircleSharingV2(detail.id, nextFlags)
      await qc.invalidateQueries({ queryKey: ['circle-detail', circleId] })
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success('Circle sharing updated')
    } catch (err) {
      setSharingDraft(detail.my_sharing_flags ?? ALL_CIRCLE_OFF)
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleIssueInvite() {
    if (!detail) return
    setBusy(true)
    try {
      const res = await issueCircleInviteV2(detail.id, 168, inviteMaxUses)
      setIssuedToken(res.token)
      await qc.invalidateQueries({ queryKey: ['circle-invites', circleId] })
      toast.success(
        res.max_uses > 1
          ? `Reusable invite created (up to ${res.max_uses} joins, 7 days)`
          : 'Single-use invite created (expires in 7 days)',
      )
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleSendDirectInvite(e: FormEvent) {
    e.preventDefault()
    if (!detail) return
    const cleaned = directUsername.trim().replace(/^@/, '')
    if (cleaned.length < 3) {
      toast.error('Enter a valid @username.')
      return
    }
    setSendingDirect(true)
    try {
      await sendCircleMemberInvite(detail.id, cleaned)
      setDirectUsername('')
      toast.success(`Invitation sent to @${cleaned}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSendingDirect(false)
    }
  }

  async function handleSendCircleReaction(username: string, kind: ReactionKind) {
    const key = `${username}:${kind}`
    setReactingKey(key)
    try {
      await sendReaction({ recipientUsername: username, localDate: activeDate, kind })
      toast.success(`Sent ${REACTION_LABELS[kind]} to @${username}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setReactingKey(null)
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    setBusy(true)
    try {
      await revokeCircleInvite(inviteId)
      await qc.invalidateQueries({ queryKey: ['circle-invites', circleId] })
      toast.success('Invitation revoked')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleRemoveOrLeave(targetUsername?: string) {
    if (!detail) return
    setBusy(true)
    try {
      await leaveOrRemoveCircleMember(detail.id, targetUsername)
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      if (!targetUsername) {
        toast.success('Left circle')
        navigate('/circles', { replace: true })
      } else {
        await qc.invalidateQueries({ queryKey: ['circle-detail', circleId] })
        toast.success(`Removed @${targetUsername}`)
      }
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleTransferOwnership(newOwnerUsername: string) {
    if (!detail) return
    setBusy(true)
    try {
      await transferCircleOwnership(detail.id, newOwnerUsername)
      await qc.invalidateQueries({ queryKey: ['circle-detail', circleId] })
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success(`Ownership transferred to @${newOwnerUsername}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteCircle() {
    if (!detail) return
    setBusy(true)
    try {
      await deleteCircle(detail.id)
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success('Circle deleted')
      navigate('/circles', { replace: true })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const inviteUrl = issuedToken ? `${window.location.origin}/circles#t=${issuedToken}` : null
  const enabledShareCount = Object.values(sharingDraft).filter(Boolean).length

  async function handleNativeShareInvite() {
    if (!inviteUrl || !detail) return
    const text = `Join my "${detail.name}" prayer circle on Namaz Together: ${inviteUrl}`
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ title: `Join ${detail.name}`, text, url: inviteUrl })
        return
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return
      }
    }
    void navigator.clipboard?.writeText(inviteUrl)
    toast.success('Invite link copied')
  }

  return (
    <AppShell
      title={detail ? detail.name : 'Private Circle'}
      subtitle={
        detail
          ? `${detail.members.length} ${detail.members.length === 1 ? 'member' : 'members'} · Listed alphabetically`
          : 'Members listed alphabetically, never ranked.'
      }
    >
      <div className="space-y-5">
        {/* Top Navigation & 44px Date Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Button asChild variant="ghost" size="sm">
            <Link to="/circles">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Circles
            </Link>
          </Button>

          {detail ? (
            <div
              className="inline-flex items-center rounded-[var(--radius-control)] border border-border bg-surface p-0.5"
              role="group"
              aria-label="Circle date navigation"
            >
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => setSelectedDate(getPreviousDay(activeDate))}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[6px] px-2.5 text-xs font-medium text-text-muted hover:bg-surface-subtle hover:text-text sm:min-h-9 sm:min-w-9 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={isToday}
                onClick={() => setSelectedDate(today)}
                className="inline-flex min-h-11 items-center justify-center rounded-[6px] px-3 text-xs font-medium text-text hover:bg-surface-subtle sm:min-h-9 cursor-pointer disabled:pointer-events-none disabled:text-text-muted/70"
              >
                {isToday ? 'Today' : formatHumanDate(activeDate, { month: 'short', day: 'numeric' })}
              </button>
              <button
                type="button"
                aria-label="Next day"
                disabled={isToday}
                onClick={() => setSelectedDate(getNextDay(activeDate))}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[6px] px-2.5 text-xs font-medium text-text-muted hover:bg-surface-subtle hover:text-text sm:min-h-9 sm:min-w-9 cursor-pointer disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        {detailQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : detailQuery.isError || !detail ? (
          <EmptyState
            title="Circle unavailable"
            description="You aren't a member of this circle, or it no longer exists."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/circles">Return to Circles</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <div className="space-y-5 lg:col-span-8">
              {/* Primary: Circle Progress Dashboard (Daily / Weekly / Monthly) */}
              <section
                aria-label="Circle progress dashboard"
                className="rounded-[var(--radius-card)] border border-border bg-surface"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                  <div>
                    <h2 className="text-[15px] font-semibold tracking-tight text-text">
                      Circle progress &middot;{' '}
                      {formatHumanDate(activeDate, { month: 'short', day: 'numeric' })}
                    </h2>
                    <p className="text-xs text-text-muted">
                      {detail.members.length}{' '}
                      {detail.members.length === 1 ? 'member' : 'members'} &middot; Alphabetical,
                      never ranked. Unmarked entries never imply missed prayers.
                    </p>
                  </div>

                  {/* Daily / Weekly / Monthly Tabs (44px touch targets on mobile) */}
                  <div
                    role="tablist"
                    aria-label="Circle progress view"
                    className="inline-flex rounded-[var(--radius-control)] border border-border bg-surface-subtle p-0.5"
                  >
                    {(
                      [
                        ['daily', 'Daily'],
                        ['weekly', 'Weekly'],
                        ['monthly', 'Monthly'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={periodTab === key}
                        onClick={() => setPeriodTab(key)}
                        className={cn(
                          'min-h-11 rounded-[6px] px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-8 cursor-pointer',
                          periodTab === key
                            ? 'bg-primary text-primary-foreground'
                            : 'text-text-muted hover:text-text',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Desktop Daily Prayer Matrix */}
                {periodTab === 'daily' ? (
                  <div
                    role="region"
                    aria-label="Desktop daily prayer matrix"
                    className="hidden overflow-x-auto md:block"
                  >
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-surface-subtle/60 text-text-muted">
                          <th scope="col" className="px-4 py-2.5 font-medium">
                            Member
                          </th>
                          {PRAYERS.map((p) => (
                            <th key={p} scope="col" className="px-2.5 py-2.5 text-center font-medium">
                              {PRAYER_LABELS[p]}
                            </th>
                          ))}
                          <th scope="col" className="px-4 py-2.5 text-right font-medium">
                            Shared total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detail.members.map((member) => {
                          const canIndicators = Boolean(
                            member.sharing_flags?.share_prayer_indicators,
                          )
                          const canDaily = Boolean(member.sharing_flags?.share_daily_count)
                          const completedSet = new Set(
                            member.shared_progress.completed_prayers ?? [],
                          )

                          return (
                            <tr key={member.username}>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <MemberAvatar
                                    avatarPath={member.avatar_path}
                                    displayName={member.display_name}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <Link
                                      to={`/u/${encodeURIComponent(member.username)}`}
                                      className="block truncate font-medium text-text hover:underline"
                                    >
                                      {member.display_name}
                                      {member.is_self ? ' (You)' : ''}
                                    </Link>
                                    <span className="text-[11px] text-text-muted">
                                      {describeDailyMemberState(member)}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              {PRAYERS.map((p) => {
                                const done = canIndicators && completedSet.has(p)
                                return (
                                  <td key={p} className="px-2.5 py-3 text-center">
                                    {done ? (
                                      <span
                                        aria-label={`${member.display_name} ${PRAYER_LABELS[p]} completed`}
                                        className="inline-flex size-6 items-center justify-center rounded-full bg-primary-subtle text-primary-text"
                                      >
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                      </span>
                                    ) : (
                                      <span
                                        aria-label={
                                          canIndicators ? 'Not shared' : 'Information not available'
                                        }
                                        className="text-text-muted/55"
                                      >
                                        &mdash;
                                      </span>
                                    )}
                                  </td>
                                )
                              })}
                              <td className="px-4 py-3 text-right tabular-nums font-medium text-text">
                                {!member.circle_sharing_enabled
                                  ? 'Sharing off'
                                  : canDaily
                                    ? `${member.shared_progress.daily_completed_count ?? 0}`
                                    : 'Not shared'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {/* Responsive Member Rows (always shown on mobile for Daily, and on all screens for Weekly/Monthly + actions) */}
                <ul
                  aria-label="Circle member progress"
                  className={cn(
                    'divide-y divide-border',
                    periodTab === 'daily' && 'md:border-t md:border-border',
                  )}
                >
                  {detail.members.map((member) => {
                    const canIndicators = Boolean(member.sharing_flags?.share_prayer_indicators)
                    const canDaily = Boolean(member.sharing_flags?.share_daily_count)
                    const canWeekly = Boolean(member.sharing_flags?.share_weekly_summary)
                    const canMonthly = Boolean(member.sharing_flags?.share_monthly_summary)
                    const canStreak = Boolean(member.sharing_flags?.share_current_streak)
                    const completedSet = new Set(member.shared_progress.completed_prayers ?? [])
                    const canEncourage =
                      !member.is_self && hasAnySharedProgress(member.shared_progress)

                    return (
                      <li key={member.username} className="space-y-3 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <MemberAvatar
                              avatarPath={member.avatar_path}
                              displayName={member.display_name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  to={`/u/${encodeURIComponent(member.username)}`}
                                  className="truncate text-sm font-semibold text-text hover:underline"
                                >
                                  {member.display_name}
                                </Link>
                                <Badge variant={member.role === 'owner' ? 'completed' : 'neutral'}>
                                  {member.role}
                                </Badge>
                                {member.is_self ? <Badge variant="neutral">You</Badge> : null}
                              </div>
                              <p className="text-xs text-text-muted">@{member.username}</p>
                            </div>
                          </div>

                          {isOwner && !member.is_self ? (
                            <div className="flex flex-wrap gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => void handleTransferOwnership(member.username)}
                              >
                                Make owner
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => void handleRemoveOrLeave(member.username)}
                              >
                                <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                                Remove
                              </Button>
                            </div>
                          ) : null}
                        </div>

                        {/* Period-specific shared summary with explicit neutral states */}
                        {!member.circle_sharing_enabled ? (
                          <p className="flex items-center gap-1.5 text-xs text-text-muted">
                            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Sharing disabled for this circle.</span>
                          </p>
                        ) : periodTab === 'weekly' ? (
                          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                            <span className="font-medium text-text">
                              {canWeekly
                                ? `${member.shared_progress.weekly_completed_total ?? 0} completed in last 7 days`
                                : 'Weekly summary not shared'}
                            </span>
                            {canStreak ? (
                              <span className="text-text-muted">
                                &middot; {member.shared_progress.current_streak ?? 0}d streak
                              </span>
                            ) : null}
                          </div>
                        ) : periodTab === 'monthly' ? (
                          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                            <span className="font-medium text-text">
                              {canMonthly
                                ? `${member.shared_progress.monthly_completed_total ?? 0} completed in last 30 days`
                                : 'Monthly summary not shared'}
                            </span>
                            {canStreak ? (
                              <span className="text-text-muted">
                                &middot; {member.shared_progress.current_streak ?? 0}d streak
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted tabular-nums">
                              <span className="font-medium text-text">
                                {canDaily
                                  ? `${member.shared_progress.daily_completed_count ?? 0} completed`
                                  : describeDailyMemberState(member)}
                              </span>
                              {canStreak ? (
                                <span>
                                  &middot; {member.shared_progress.current_streak ?? 0}d streak
                                </span>
                              ) : null}
                              {canWeekly ? (
                                <span>
                                  &middot; {member.shared_progress.weekly_completed_total ?? 0} this
                                  week
                                </span>
                              ) : null}
                            </div>

                            {/* Mobile compact 5-prayer status pills */}
                            {canIndicators ? (
                              <div
                                className="grid grid-cols-5 gap-1.5 md:hidden"
                                aria-label={`${member.display_name} shared prayer indicators`}
                              >
                                {PRAYERS.map((p) => {
                                  const done = completedSet.has(p)
                                  return (
                                    <span
                                      key={p}
                                      className={cn(
                                        'flex flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] border px-1 py-1.5 text-[11px]',
                                        done
                                          ? 'border-primary/30 bg-primary-subtle text-primary-text font-medium'
                                          : 'border-border bg-surface-subtle/50 text-text-muted',
                                      )}
                                    >
                                      <span>{SHORT_PRAYER_LABELS[p]}</span>
                                      <span aria-hidden="true">{done ? '✓' : '—'}</span>
                                    </span>
                                  )
                                })}
                              </div>
                            ) : (
                              <p className="text-xs text-text-muted md:hidden">
                                Individual prayer indicators not shared.
                              </p>
                            )}
                          </div>
                        )}

                        {/* Supportive Encouragement Reactions */}
                        {canEncourage ? (
                          <div
                            role="group"
                            aria-label={`Encourage ${member.display_name}`}
                            className="flex flex-wrap items-center gap-1.5 pt-0.5"
                          >
                            {CIRCLE_REACTIONS.map((kind) => (
                              <Button
                                key={kind}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={reactingKey === `${member.username}:${kind}`}
                                onClick={() =>
                                  void handleSendCircleReaction(member.username, kind)
                                }
                                className="text-xs"
                              >
                                <Heart
                                  className="h-3.5 w-3.5 text-primary-text"
                                  aria-hidden="true"
                                />
                                {REACTION_LABELS[kind]}
                              </Button>
                            ))}
                          </div>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </section>

              {/* Circle-Specific Granular Sharing Controls (Collapsible so progress stays first on mobile) */}
              <section
                aria-label="Your sharing in this circle"
                className="rounded-[var(--radius-card)] border border-border bg-surface"
              >
                <button
                  type="button"
                  aria-expanded={sharingExpanded}
                  onClick={() => setSharingExpanded((prev) => !prev)}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-subtle/60 focus-visible:outline-2 focus-visible:outline-focus-ring sm:px-5 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text">
                      What you share in {detail.name}
                    </p>
                    <p className="text-xs text-text-muted">
                      {enabledShareCount === 0
                        ? 'Joined privately (0 options shared) · Tap to choose what this circle sees'
                        : `${enabledShareCount} of 5 options shared in this circle · Independent of Find Friends`}
                    </p>
                  </div>
                  {sharingExpanded ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  )}
                </button>

                {sharingExpanded ? (
                  <ul className="divide-y divide-border border-t border-border px-4 py-3 sm:px-5">
                    {CIRCLE_CONSENT_OPTIONS.map((opt) => (
                      <li
                        key={opt.key}
                        className="flex items-start justify-between gap-4 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="min-w-0">
                          <label
                            htmlFor={`circle-${opt.key}`}
                            className="text-sm font-medium text-text"
                          >
                            {opt.label}
                          </label>
                          <p className="text-xs text-text-muted">{opt.description}</p>
                        </div>
                        <Switch
                          id={`circle-${opt.key}`}
                          checked={sharingDraft[opt.key]}
                          disabled={busy}
                          onCheckedChange={(checked) => void handleToggleFlag(opt.key, checked)}
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            </div>

            {/* Right Sidebar: Invitations (Link + WhatsApp + Direct Member Search) & Membership Actions */}
            <aside className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface lg:col-span-4">
              {isOwner ? (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="space-y-0.5">
                    <h2 className="text-[15px] font-semibold tracking-tight text-text">
                      Invite friends &amp; family
                    </h2>
                    <p className="text-xs text-text-muted">
                      Share an expiring link on WhatsApp or invite a discoverable member directly.
                    </p>
                  </div>

                  {/* Shareable Invite Link */}
                  <div className="space-y-2.5">
                    <div className="flex gap-1.5" role="group" aria-label="Invite link type">
                      <Button
                        type="button"
                        size="sm"
                        variant={inviteMaxUses === 1 ? 'secondary' : 'outline'}
                        onClick={() => setInviteMaxUses(1)}
                        className="flex-1 text-xs"
                      >
                        Single-use
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={inviteMaxUses === 10 ? 'secondary' : 'outline'}
                        onClick={() => setInviteMaxUses(10)}
                        className="flex-1 text-xs"
                      >
                        Up to 10 uses
                      </Button>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      isLoading={busy}
                      onClick={() => void handleIssueInvite()}
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      Generate invite link
                    </Button>

                    {inviteUrl ? (
                      <div className="rounded-[var(--radius-control)] border border-primary/30 bg-primary-subtle/50 p-3 space-y-2.5 text-xs">
                        <p className="font-medium text-text">Copy and share now (shown once):</p>
                        <code className="block break-all rounded bg-surface p-2 text-[11px] text-text">
                          {inviteUrl}
                        </code>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              void navigator.clipboard?.writeText(inviteUrl)
                              toast.success('Invite link copied')
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleNativeShareInvite()}
                          >
                            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Share
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const msg = `Join my "${detail.name}" prayer circle on Namaz Together: ${inviteUrl}`
                              window.open(
                                `https://wa.me/?text=${encodeURIComponent(msg)}`,
                                '_blank',
                                'noopener,noreferrer',
                              )
                            }}
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            WhatsApp
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Direct In-App Member Invitation */}
                  <form
                    onSubmit={handleSendDirectInvite}
                    noValidate
                    className="space-y-2 border-t border-border pt-3.5"
                  >
                    <label
                      htmlFor="direct-circle-invite-username"
                      className="block text-xs font-medium text-text"
                    >
                      Invite a discoverable member
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="direct-circle-invite-username"
                        value={directUsername}
                        onChange={(e) => setDirectUsername(e.target.value)}
                        placeholder="@username…"
                        autoComplete="off"
                        spellCheck={false}
                      />
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        isLoading={sendingDirect}
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Invite
                      </Button>
                    </div>
                  </form>

                  {(invitesQuery.data?.length ?? 0) > 0 ? (
                    <ul className="divide-y divide-border border-t border-border pt-2 text-xs">
                      {invitesQuery.data?.slice(0, 6).map((inv) => {
                        const active = !inv.used_at && !inv.revoked_at
                        return (
                          <li
                            key={inv.id}
                            className="flex items-center justify-between gap-2 py-2"
                          >
                            <span className="tabular-nums text-text-muted">
                              {inv.used_at
                                ? 'Redeemed'
                                : inv.revoked_at
                                  ? 'Revoked'
                                  : `Expires ${inv.expires_at.slice(0, 10)}`}
                            </span>
                            {active ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => void handleRevokeInvite(inv.id)}
                              >
                                Revoke
                              </Button>
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              <div className="p-4 sm:p-5 space-y-2.5">
                <h2 className="text-xs font-medium text-text-muted">Membership</h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void handleRemoveOrLeave()}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Leave circle
                </Button>

                {isOwner ? (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        className="w-full"
                        disabled={busy}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Delete circle
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Delete &ldquo;{detail.name}&rdquo;?</DialogTitle>
                        <DialogDescription>
                          This deletes the circle, memberships, and invites permanently. Individual
                          prayer logs are untouched.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogFooter>
                        <DialogClose asChild>
                          <Button type="button" variant="secondary">
                            Cancel
                          </Button>
                        </DialogClose>
                        <DialogClose asChild>
                          <Button
                            type="button"
                            variant="danger"
                            onClick={() => void handleDeleteCircle()}
                          >
                            Delete circle
                          </Button>
                        </DialogClose>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                ) : null}
              </div>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  )
}
