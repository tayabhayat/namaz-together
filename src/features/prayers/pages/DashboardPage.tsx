import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ChevronLeft, ChevronRight, Megaphone, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { adminListAnnouncements } from '@/features/admin/api'
import { fetchMyProfile, fetchMySettings } from '@/features/auth/api'
import { fetchReminderPreferences } from '@/features/notifications/api'
import {
  calculatePrayerSchedule,
  formatTimeInTimeZone,
  getNextUpcomingPrayer,
  getTomorrowSchedule,
  isValidCoordinates,
  type CalculationMethodName,
  type MadhabName,
} from '@/features/prayer-times/domain/prayer-times'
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
import { cn } from '@/lib/cn'

export function DashboardPage() {
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: fetchMyProfile })
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const reminderPrefsQuery = useQuery({
    queryKey: ['my-reminder-prefs'],
    queryFn: fetchReminderPreferences,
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

  // Rolling 120-day window ending today (extends earlier if user navigates back)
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

  const visibleAnnouncements = (announcementsQuery.data ?? []).filter(
    (a) => !dismissedAnnouncementIds.includes(a.id),
  )

  const firstName = profileQuery.data?.display_name?.split(/\s+/)[0]
  const pageTitle = firstName ? `${greeting}, ${firstName}` : greeting
  const cityLabel = settingsQuery.data?.city ?? 'Lahore, Pakistan'

  return (
    <AppShell title={pageTitle} subtitle={`${cityLabel} (${timeZone})`}>
      <div className="space-y-6">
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
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}

        {/* Clean Flat Date Header & Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-text">
              {formatHumanDate(activeDate, {
                weekday: 'long',
                month: 'long',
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
              className="inline-flex h-8 items-center gap-1 rounded-[6px] px-2.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Previous</span>
            </button>

            <button
              type="button"
              disabled={isToday}
              onClick={() => setSelectedDate(today)}
              className="inline-flex h-8 items-center rounded-[6px] px-3 text-xs font-medium text-text transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:text-text-muted/60"
            >
              Today
            </button>

            <button
              type="button"
              aria-label="Next day"
              disabled={isToday}
              onClick={() => setSelectedDate(getNextDay(activeDate))}
              className="inline-flex h-8 items-center gap-1 rounded-[6px] px-2.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-40"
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

        {/* Primary Workspace */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Primary Focus: Five Daily Prayers + Recent 7 Days */}
          <div className="space-y-6 lg:col-span-8">
            {logsQuery.isLoading ? (
              <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5 space-y-4">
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
                prayerTimes={todayPrayerHints}
              />
            )}

            {/* Recent 7-Day Activity Strip (lightweight, border-divided) */}
            <section aria-labelledby="recent-week-heading" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="recent-week-heading"
                  className="text-sm font-semibold tracking-tight text-text"
                >
                  Recent 7 Days
                </h2>
                <Link
                  to="/calendar"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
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
                          'flex flex-col items-center justify-between gap-1.5 px-1 py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-focus-ring cursor-pointer',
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
                            'tabular-nums rounded px-1.5 py-0.5 text-[11px] font-medium',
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
          </div>

          {/* Right Summary Rail: Single Unified Surface with Hairline Dividers */}
          <aside
            aria-label="Personal consistency summary"
            className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface lg:col-span-4"
          >
            {/* Next Prayer Countdown */}
            {nextPrayer ? (
              <div className="p-5 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-xs font-medium text-text-muted">
                    Next prayer{nextPrayer.isTomorrow ? ' (tomorrow)' : ''}
                  </h2>
                  <Link
                    to="/prayer-times"
                    className="text-xs font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
                  >
                    Schedule
                  </Link>
                </div>

                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold tracking-tight text-text">
                      {PRAYER_LABELS[nextPrayer.prayer]}
                    </p>
                    <p className="tabular-nums text-xs text-text-muted">
                      {formatTimeInTimeZone(nextPrayer.startsAt, timeZone)}
                    </p>
                  </div>
                  <span
                    data-testid="dashboard-next-countdown"
                    className="tabular-nums text-xl font-semibold tracking-tight text-primary-text"
                  >
                    {nextPrayer.formattedCountdown}
                  </span>
                </div>

                <p className="text-xs text-text-muted">
                  {settingsQuery.data?.calculation_method ?? 'Karachi'} method,{' '}
                  {settingsQuery.data?.madhab ?? 'Hanafi'} Asr
                </p>
              </div>
            ) : null}

            {/* Personal Streak */}
            <div className="p-5 space-y-3">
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
            <div className="p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-medium text-text-muted">Last 7 closed days</h2>
                <Link
                  to="/analytics"
                  className="text-xs font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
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
