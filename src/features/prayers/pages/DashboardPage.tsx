import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Download,
  Megaphone,
  Smartphone,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { adminListAnnouncements } from '@/features/admin/api'
import { fetchMyProfile, fetchMySettings } from '@/features/auth/api'
import { listMyCircles } from '@/features/circles/api'
import { listFriendsActivityFeed } from '@/features/community/api'
import { recordMyMilestones } from '@/features/motivation/api'
import { evaluateUnlockedMilestoneKeys, MILESTONES } from '@/features/motivation/milestones'
import { fetchPushPreferences, fetchReminderPreferences } from '@/features/notifications/api'
import {
  calculatePrayerSchedule,
  formatTimeInTimeZone,
  getNextUpcomingPrayer,
  getTomorrowSchedule,
  isValidCoordinates,
  type CalculationMethodName,
  type MadhabName,
} from '@/features/prayer-times/domain/prayer-times'
import { markDayExcused } from '@/features/prayers/api'
import {
  PrayerDayEditor,
  type PrayerRowTimeHint,
} from '@/features/prayers/components/PrayerDayEditor'
import {
  addDays,
  compareLocalDates,
  formatHumanDate,
  getLocalDateInTimeZone,
  getNextDay,
  getPreviousDay,
  getRollingRange,
  getTimeOfDayGreeting,
  isFutureLocalDate,
  resolveTimeZone,
  type LocalDate,
} from '@/features/prayers/domain/date-utils'
import {
  computePeriodAnalytics,
  computeStreaks,
  formatPercentDisplay,
  formatRatioDisplay,
  PRAYER_LABELS,
  PRAYERS,
  summarizeDay,
  type PrayerName,
  type PrayerStatus,
} from '@/features/prayers/domain/prayer-analytics'
import { usePrayerLogsRange, useSetPrayerStatus } from '@/features/prayers/hooks/usePrayerLogs'
import { fetchFeatureFlags } from '@/features/pwa/feature-flags'
import { usePwa } from '@/features/pwa/pwa-context'
import { cn } from '@/lib/cn'

export function DashboardPage() {
  const qc = useQueryClient()
  const {
    isOnline,
    isStandalone,
    isIos,
    canPromptInstall,
    dashboardPromptDismissed,
    dismissDashboardPrompt,
    promptInstall,
  } = usePwa()
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: fetchMyProfile })
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const reminderPrefsQuery = useQuery({
    queryKey: ['my-reminder-prefs'],
    queryFn: fetchReminderPreferences,
  })
  const pushPrefsQuery = useQuery({
    queryKey: ['push-preferences'],
    queryFn: fetchPushPreferences,
  })
  const flagsQuery = useQuery({
    queryKey: ['feature-flags'],
    queryFn: fetchFeatureFlags,
    staleTime: 120_000,
  })
  const announcementsQuery = useQuery({
    queryKey: ['announcements'],
    queryFn: adminListAnnouncements,
    staleTime: 120_000,
  })

  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<string[]>([])
  const [now, setNow] = useState(() => new Date())
  const remindedKeysRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(now, timeZone), [now, timeZone])
  const greeting = useMemo(() => getTimeOfDayGreeting(now, timeZone), [now, timeZone])

  const [selectedDate, setSelectedDate] = useState<LocalDate | null>(null)
  const activeDate = selectedDate && !isFutureLocalDate(selectedDate, today) ? selectedDate : today
  const isToday = activeDate === today

  const circlesPreviewQuery = useQuery({
    queryKey: ['my-circles'],
    queryFn: listMyCircles,
    staleTime: 120_000,
  })
  const friendsFeedPreviewQuery = useQuery({
    queryKey: ['friends-activity-feed', today],
    queryFn: () => listFriendsActivityFeed(today, 4, 0),
    enabled: flagsQuery.data?.friends_feed_enabled ?? true,
    staleTime: 60_000,
  })

  const todaySchedule = useMemo(() => {
    const s = settingsQuery.data
    if (!s || !isValidCoordinates(s.city_lat, s.city_lng)) return null
    return calculatePrayerSchedule({
      localDate: today,
      lat: s.city_lat,
      lng: s.city_lng,
      timezone: timeZone,
      method: (s.calculation_method as CalculationMethodName) || 'Karachi',
      madhab: (s.madhab as MadhabName) || 'Hanafi',
    })
  }, [settingsQuery.data, today, timeZone])

  const tomorrowSchedule = useMemo(() => {
    const s = settingsQuery.data
    if (!todaySchedule || !s || !isValidCoordinates(s.city_lat, s.city_lng)) return null
    return getTomorrowSchedule(todaySchedule, s.city_lat as number, s.city_lng as number)
  }, [todaySchedule, settingsQuery.data])

  const nextPrayer = useMemo(() => {
    if (!todaySchedule) return null
    return getNextUpcomingPrayer({ now, todaySchedule, tomorrowSchedule })
  }, [now, todaySchedule, tomorrowSchedule])

  // In-site (and optional browser) prayer reminder while the tab is open
  useEffect(() => {
    if (!todaySchedule || !reminderPrefsQuery.data) return
    const prefs = reminderPrefsQuery.data
    if (!prefs.in_site_enabled && !prefs.browser_enabled) return

    const nowMs = now.getTime()
    for (const prayer of PRAYERS) {
      if (!prefs.prayers[prayer]) continue
      const startMs = todaySchedule[prayer].getTime()
      const diffMs = nowMs - startMs
      const key = `${today}:${prayer}`
      if (diffMs >= 0 && diffMs < 60_000 && !remindedKeysRef.current.has(key)) {
        remindedKeysRef.current.add(key)
        if (prefs.in_site_enabled) {
          toast.info(`${PRAYER_LABELS[prayer]} time has begun`, {
            description: `${formatTimeInTimeZone(todaySchedule[prayer], timeZone)} (${timeZone})`,
          })
        }
        if (
          prefs.browser_enabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`${PRAYER_LABELS[prayer]} time: Namaz Together`, {
              body: `Calculated start time: ${formatTimeInTimeZone(todaySchedule[prayer], timeZone)}`,
            })
          } catch {
            // Browser may block Notification constructor in some contexts
          }
        }
      }
    }
  }, [now, todaySchedule, reminderPrefsQuery.data, today, timeZone])

  // Prayer time hints for today's checklist (matches server 2-minute buffer)
  const todayPrayerHints = useMemo<Partial<Record<PrayerName, PrayerRowTimeHint>> | undefined>(() => {
    if (!isToday || !todaySchedule) return undefined
    const bufferMs = 2 * 60 * 1000
    const nowMs = now.getTime()
    const hints: Partial<Record<PrayerName, PrayerRowTimeHint>> = {}
    for (const prayer of PRAYERS) {
      const startDate = todaySchedule[prayer]
      hints[prayer] = {
        timeLabel: formatTimeInTimeZone(startDate, timeZone),
        hasStarted: nowMs >= startDate.getTime() - bufferMs,
      }
    }
    return hints
  }, [isToday, todaySchedule, now, timeZone])

  const baseRange = useMemo(() => getRollingRange(today, 120), [today])
  const queryStart = useMemo(
    () => (compareLocalDates(activeDate, baseRange.start) < 0 ? activeDate : baseRange.start),
    [activeDate, baseRange.start],
  )
  const queryEnd = today

  const logsQuery = usePrayerLogsRange(queryStart, queryEnd)
  const setPrayerMutation = useSetPrayerStatus()

  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])

  const daySummary = useMemo(() => summarizeDay(activeDate, logs), [activeDate, logs])
  const streaks = useMemo(() => computeStreaks(logs, today), [logs, today])

  const weeklyRange = useMemo(
    () => ({
      start: addDays(today, -7),
      end: today,
    }),
    [today],
  )

  const weeklyStats = useMemo(
    () => computePeriodAnalytics(logs, weeklyRange.start, weeklyRange.end, today),
    [logs, weeklyRange.start, weeklyRange.end, today],
  )

  const recentSevenDays = useMemo(() => {
    const start = addDays(today, -6)
    return computePeriodAnalytics(logs, start, today, today).dailyPoints
  }, [logs, today])

  const pendingPrayer: PrayerName | null =
    setPrayerMutation.isPending && setPrayerMutation.variables?.localDate === activeDate
      ? setPrayerMutation.variables.prayer
      : null

  function handleChangeStatus(prayer: PrayerName, nextStatus: PrayerStatus | null) {
    setPrayerMutation.mutate({
      localDate: activeDate,
      prayer,
      nextStatus,
      timezone: timeZone,
    })
  }

  async function handleMarkDayExcused(overwriteExisting: boolean) {
    const count = await markDayExcused(activeDate, overwriteExisting)
    await qc.invalidateQueries({ queryKey: ['prayer-logs'] })
    toast.success(
      count > 0
        ? `Marked ${count} prayer${count === 1 ? '' : 's'} as excused`
        : 'All prayers for this day were already logged',
    )
  }

  // Sync personal milestones quietly when logs update
  const syncedMilestoneSignatureRef = useRef<string>('')
  useEffect(() => {
    const motivationEnabled = flagsQuery.data?.motivational_features_enabled ?? true
    if (!motivationEnabled || logsQuery.isLoading || logs.length === 0) return
    const keys = evaluateUnlockedMilestoneKeys(logs, streaks)
    const sig = keys.join(',')
    if (!sig || syncedMilestoneSignatureRef.current === sig) return
    syncedMilestoneSignatureRef.current = sig
    void recordMyMilestones(keys)
      .then((newlyUnlocked) => {
        if (newlyUnlocked.length > 0 && (pushPrefsQuery.data?.celebrations_enabled ?? true)) {
          const def = MILESTONES.find((m) => m.key === newlyUnlocked[0])
          if (def) {
            toast.success(`Milestone reached: ${def.title}`, { description: def.description })
          }
        }
      })
      .catch(() => undefined)
  }, [logs, streaks, logsQuery.isLoading, flagsQuery.data, pushPrefsQuery.data])

  const showInstallBanner =
    (flagsQuery.data?.pwa_install_prompts_enabled ?? true) &&
    !isStandalone &&
    !dashboardPromptDismissed &&
    (canPromptInstall || isIos)

  const visibleAnnouncements = (announcementsQuery.data ?? []).filter(
    (a) => !dismissedAnnouncementIds.includes(a.id),
  )

  const firstName = profileQuery.data?.display_name?.split(/\s+/)[0]
  const pageTitle = firstName ? `${greeting}, ${firstName}` : greeting
  const cityLabel = settingsQuery.data?.city ?? 'Lahore, Pakistan'
  const myCircles = circlesPreviewQuery.data ?? []
  const friendUpdates = friendsFeedPreviewQuery.data ?? []

  return (
    <AppShell title={pageTitle} subtitle={`${cityLabel} (${timeZone})`}>
      <div className="space-y-5">
        {/* Optional Dismissible Install Prompt */}
        {showInstallBanner ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 text-sm">
            <div className="flex min-w-0 items-center gap-2.5">
              <Smartphone className="h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-medium text-text">Install Namaz Together</p>
                <p className="text-xs text-text-muted">
                  {canPromptInstall
                    ? 'Add to your Home Screen for quick daily access and prayer reminders.'
                    : 'Use Safari Share → Add to Home Screen for app mode and iOS reminders.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {canPromptInstall ? (
                <Button type="button" size="sm" onClick={() => void promptInstall()}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Install
                </Button>
              ) : (
                <Button asChild type="button" size="sm" variant="outline">
                  <Link to="/help">How to install</Link>
                </Button>
              )}
              <button
                type="button"
                aria-label="Dismiss install prompt"
                onClick={dismissDashboardPrompt}
                className="inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:bg-surface-subtle hover:text-text sm:size-9 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Active Community Announcements */}
        {visibleAnnouncements.map((item) => (
          <div
            key={item.id}
            role="status"
            className="flex items-start justify-between gap-3 rounded-[var(--radius-card)] border border-primary/25 bg-primary-subtle/50 px-4 py-3 text-sm"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold text-text">{item.title}</p>
                <p className="mt-0.5 text-xs text-text-muted">{item.body}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label={`Dismiss announcement ${item.title}`}
              onClick={() => setDismissedAnnouncementIds((prev) => [...prev, item.id])}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring sm:size-9 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}

        {/* Clean Date Header & 44px Touch Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold tracking-tight text-text sm:text-base">
              {formatHumanDate(activeDate, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </h2>
            {isToday ? (
              <Badge variant="completed">Today</Badge>
            ) : (
              <Badge variant="neutral">Past day</Badge>
            )}
          </div>

          <div
            className="inline-flex items-center rounded-[var(--radius-control)] border border-border bg-surface p-0.5"
            role="group"
            aria-label="Date navigation"
          >
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => setSelectedDate(getPreviousDay(activeDate))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-[6px] px-2.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-9 sm:min-w-9 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Previous</span>
            </button>

            <button
              type="button"
              disabled={isToday}
              onClick={() => setSelectedDate(today)}
              className="inline-flex min-h-11 items-center justify-center rounded-[6px] px-3.5 text-xs font-medium text-text transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-9 cursor-pointer disabled:pointer-events-none disabled:text-text-muted/60"
            >
              Today
            </button>

            <button
              type="button"
              aria-label="Next day"
              disabled={isToday}
              onClick={() => setSelectedDate(getNextDay(activeDate))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-[6px] px-2.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-9 sm:min-w-9 cursor-pointer disabled:pointer-events-none disabled:opacity-40"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {logsQuery.isError ? (
          <ErrorState
            title="Couldn't load prayer records"
            description="Your saved prayers are safe. Retry to reload your entries."
            onRetry={() => void logsQuery.refetch()}
          />
        ) : null}

        {/* Mobile-First Responsive Grid:
            On mobile (< lg): Next Prayer countdown -> Five Daily Prayers -> Recent 7 Days -> Streak & Social preview.
            On desktop (lg:): Left 8 cols = Prayers + Recent 7 Days + Social preview; Right 4 cols = Next Prayer + Streak & Consistency. */}
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          {/* Next Prayer Countdown Card (above-the-fold on mobile, top of right rail on desktop) */}
          {nextPrayer ? (
            <section
              aria-label="Next upcoming prayer"
              className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5 lg:col-span-4 lg:col-start-9 lg:row-start-1"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-text-muted">
                  Next prayer{nextPrayer.isTomorrow ? ' (tomorrow)' : ''} &middot; {cityLabel.split(',')[0]}
                </p>
                <Link
                  to="/prayer-times"
                  className="inline-flex min-h-11 items-center px-1.5 text-xs font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-8"
                >
                  Schedule
                </Link>
              </div>

              <div className="mt-1 flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold tracking-tight text-text sm:text-xl">
                    {PRAYER_LABELS[nextPrayer.prayer]}
                  </p>
                  <p className="tabular-nums text-xs text-text-muted">
                    {formatTimeInTimeZone(nextPrayer.startsAt, timeZone)}
                  </p>
                </div>
                <span
                  data-testid="dashboard-next-countdown"
                  className="tabular-nums text-xl font-semibold tracking-tight text-primary-text sm:text-2xl"
                >
                  {nextPrayer.formattedCountdown}
                </span>
              </div>
            </section>
          ) : null}

          {/* Primary Focus: Five Daily Prayers + Recent 7 Days + Optional Friends/Circle Preview */}
          <div className="min-w-0 space-y-5 lg:col-span-8 lg:col-start-1 lg:row-start-1 lg:row-span-3">
            {logsQuery.isLoading ? (
              <div className="rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5 space-y-4">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-2 w-full" />
                <div className="space-y-3 pt-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              </div>
            ) : (
              <PrayerDayEditor
                localDate={activeDate}
                summary={daySummary}
                isFuture={isFutureLocalDate(activeDate, today)}
                pendingPrayer={pendingPrayer}
                onChangeStatus={handleChangeStatus}
                onMarkDayExcused={handleMarkDayExcused}
                isOffline={!isOnline}
                prayerTimes={todayPrayerHints}
              />
            )}

            {/* Recent 7-Day Activity Strip */}
            <section aria-labelledby="recent-week-heading" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="recent-week-heading"
                  className="text-sm font-semibold tracking-tight text-text"
                >
                  Recent 7 Days
                </h2>
                <Link
                  to="/calendar"
                  className="inline-flex min-h-11 items-center gap-1 px-1 text-xs font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-8"
                >
                  Full calendar
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {logsQuery.isLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : logs.length === 0 ? (
                <EmptyState
                  title="No prayers logged yet"
                  description="Record a prayer above to start your personal log. Unlogged prayers stay neutral."
                  className="py-6"
                />
              ) : (
                <div className="grid grid-cols-7 divide-x divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
                  {recentSevenDays.map((day) => {
                    const isSelected = day.localDate === activeDate
                    const allDone = day.eligible > 0 && day.prayed === day.eligible
                    const allExcused = day.excused === 5
                    const shortDay = formatHumanDate(day.localDate, { weekday: 'short' }).slice(
                      0,
                      3,
                    )
                    const dayNum = formatHumanDate(day.localDate, { day: 'numeric' })
                    const ratioBadge = day.eligible === 0 ? 'N/A' : `${day.prayed}/${day.eligible}`
                    return (
                      <button
                        key={day.localDate}
                        type="button"
                        onClick={() => setSelectedDate(day.localDate)}
                        aria-pressed={isSelected}
                        className={cn(
                          'flex min-h-[72px] flex-col items-center justify-between gap-1 px-0.5 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-focus-ring cursor-pointer',
                          isSelected
                            ? 'bg-primary-subtle/60 text-text'
                            : 'bg-surface text-text hover:bg-surface-subtle/70',
                        )}
                      >
                        <span className="text-[11px] font-medium text-text-muted">{shortDay}</span>
                        <span className="tabular-nums text-xs font-semibold text-text">
                          {dayNum}
                        </span>
                        <span className="sr-only">
                          {formatHumanDate(day.localDate, { month: 'long', year: 'numeric' })},{' '}
                        </span>
                        <span
                          className={cn(
                            'tabular-nums rounded px-1 py-0.5 text-[10px] font-medium sm:px-1.5 sm:text-[11px]',
                            allDone
                              ? 'bg-primary text-primary-foreground'
                              : allExcused
                                ? 'bg-warning-subtle text-warning'
                                : day.prayed > 0
                                  ? 'bg-primary-subtle text-primary-text'
                                  : 'text-text-muted',
                          )}
                        >
                          {ratioBadge}
                        </span>
                        <span className="sr-only"> prayed</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Lightweight Friends & Circles Quick Preview */}
            {friendUpdates.length > 0 || myCircles.length > 0 ? (
              <section
                aria-label="Friends and prayer circles preview"
                className="grid gap-3 sm:grid-cols-2"
              >
                {friendUpdates.length > 0 ? (
                  <Link
                    to="/community"
                    className="flex min-h-16 items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-focus-ring"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary-subtle text-primary-text">
                        <Users className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-text">Friends updates</p>
                        <p className="truncate text-xs text-text-muted">
                          {friendUpdates.length}{' '}
                          {friendUpdates.length === 1 ? 'friend sharing' : 'friends sharing'} today
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  </Link>
                ) : null}

                {myCircles.length > 0 ? (
                  <Link
                    to={myCircles[0] ? `/circles/${myCircles[0].id}` : '/circles'}
                    className="flex min-h-16 items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-focus-ring"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary-subtle text-primary-text">
                        <CircleDot className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text">
                          {myCircles[0]?.name ?? 'Prayer Circles'}
                        </p>
                        <p className="truncate text-xs text-text-muted">
                          {myCircles.length}{' '}
                          {myCircles.length === 1 ? 'active circle' : 'active circles'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  </Link>
                ) : null}
              </section>
            ) : null}
          </div>

          {/* Personal Streak & 7-Day Consistency Summary */}
          <aside
            aria-label="Personal consistency summary"
            className={cn(
              'min-w-0 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface lg:col-span-4 lg:col-start-9',
              nextPrayer ? 'lg:row-start-2' : 'lg:row-start-1',
            )}
          >
            {/* Personal Streak */}
            <div className="p-4 sm:p-5 space-y-3">
              <h2 className="text-xs font-medium text-text-muted">Personal streak</h2>
              {logsQuery.isLoading ? (
                <Skeleton className="h-14 w-full" />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-text-muted">Current</p>
                      <p
                        data-testid="current-streak-value"
                        className="mt-0.5 tabular-nums text-2xl font-semibold tracking-tight text-text"
                      >
                        {streaks.currentStreak}{' '}
                        <span className="text-xs font-normal text-text-muted">
                          {streaks.currentStreak === 1 ? 'day' : 'days'}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-text-muted">Longest</p>
                      <p
                        data-testid="longest-streak-value"
                        className="mt-0.5 tabular-nums text-2xl font-semibold tracking-tight text-text"
                      >
                        {streaks.longestStreak}{' '}
                        <span className="text-xs font-normal text-text-muted">
                          {streaks.longestStreak === 1 ? 'day' : 'days'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-text-muted">
                    {streaks.todayCompleted
                      ? 'All eligible prayers recorded today.'
                      : streaks.currentStreak > 0
                        ? 'Your streak stays active while today is open. Fully excused days stay neutral.'
                        : 'Complete all eligible prayers in a day to start a streak.'}
                  </p>
                </>
              )}
            </div>

            {/* 7-Day Consistency */}
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-medium text-text-muted">Last 7 closed days</h2>
                <Link
                  to="/analytics"
                  className="inline-flex min-h-11 items-center px-1.5 text-xs font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-8"
                >
                  Analytics
                </Link>
              </div>

              {logsQuery.isLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                <dl className="space-y-2 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-text-muted">Consistency</dt>
                    <dd className="tabular-nums font-semibold text-text">
                      {formatPercentDisplay(weeklyStats.consistencyPercent)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-text-muted">Logging coverage</dt>
                    <dd className="tabular-nums font-medium text-text">
                      {formatPercentDisplay(weeklyStats.loggingCoveragePercent)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-t border-border pt-2 text-xs">
                    <dt className="text-text-muted">Prayed / eligible</dt>
                    <dd className="tabular-nums font-medium text-text">
                      {formatRatioDisplay(weeklyStats.totalPrayed, weeklyStats.totalEligible)}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}
