import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Globe,
  Megaphone,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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

  // Gentle in-site (and optional browser) prayer reminder while the tab is open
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
            new Notification(`${PRAYER_LABELS[prayer]} time — Namaz Together`, {
              body: `Calculated start time: ${formatTimeInTimeZone(todaySchedule[prayer], timeZone)}`,
            })
          } catch {
            // Browser may block Notification constructor in some contexts
          }
        }
      }
    }
  }, [now, todaySchedule, reminderPrefsQuery.data, today, timeZone])

  // Build prayer time hints for today's checklist (matches server 2-minute buffer)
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

  // Fetch rolling 120-day window ending today (or extending earlier if user navigates further back)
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

  return (
    <AppShell title={pageTitle} subtitle={`${formatHumanDate(activeDate)} (${timeZone})`}>
      <div className="space-y-6">
        {/* Community Announcements (only shown when active announcements exist) */}
        {visibleAnnouncements.map((item) => (
          <div
            key={item.id}
            role="status"
            className="flex items-start justify-between gap-3 rounded-[var(--radius-card)] border border-primary/25 bg-primary-subtle/50 px-4 py-3 text-sm"
          >
            <div className="flex items-start gap-2.5 min-w-0">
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

        {/* Compact Date Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-text">
              {formatHumanDate(activeDate, {
                weekday: 'short',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
            {isToday ? (
              <Badge variant="completed">Today</Badge>
            ) : (
              <Badge variant="neutral">Historical day</Badge>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-text-muted">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              {timeZone}
            </span>
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Date navigation">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Previous day"
              onClick={() => setSelectedDate(getPreviousDay(activeDate))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Previous</span>
            </Button>

            <Button
              type="button"
              variant={isToday ? 'secondary' : 'outline'}
              size="sm"
              disabled={isToday}
              onClick={() => setSelectedDate(today)}
            >
              Today
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Next day"
              disabled={isToday}
              onClick={() => setSelectedDate(getNextDay(activeDate))}
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {logsQuery.isError ? (
          <ErrorState
            title="Could not load prayer records"
            description="Your saved prayers are safe. Retry to synchronize your latest entries."
            onRetry={() => void logsQuery.refetch()}
          />
        ) : null}

        {/* Primary Two-Column Workspace */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Primary Focus: Five Daily Prayers */}
          <div className="lg:col-span-8 space-y-6">
            {logsQuery.isLoading ? (
              <Card>
                <CardContent className="space-y-4 pt-6">
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-3 w-full" />
                  <div className="space-y-3 pt-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-14 w-full" />
                    ))}
                  </div>
                </CardContent>
              </Card>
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

            {/* Recent 7-Day Activity Strip */}
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Recent 7-Day Activity</CardTitle>
                    <CardDescription>
                      Select any day to review or update its prayer log.
                    </CardDescription>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/calendar">
                      <CalendarDays className="h-4 w-4" aria-hidden="true" />
                      Full calendar
                    </Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {logsQuery.isLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : logs.length === 0 ? (
                  <EmptyState
                    title="Ready when you are"
                    description="Record any prayer above to begin building your private daily log. Unlogged prayers always remain neutral."
                    className="py-6"
                  />
                ) : (
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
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
                            'flex flex-col items-center justify-between gap-1 rounded-[var(--radius-control)] border px-1.5 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer',
                            isSelected
                              ? 'border-primary bg-primary-subtle/60 text-text'
                              : 'border-border bg-surface-subtle/50 text-text hover:bg-surface-subtle',
                          )}
                        >
                          <span className="text-[11px] font-medium text-text-muted">
                            {shortDay}
                          </span>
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
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Next Prayer, Personal Consistency & Streak Summary */}
          <aside className="lg:col-span-4 space-y-6" aria-label="Personal consistency summary">
            {/* Next Prayer Card (Real Adhan JS Calculation) */}
            {nextPrayer ? (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Next Prayer</CardTitle>
                    <Clock className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  </div>
                  <CardDescription>
                    {settingsQuery.data?.city ?? 'Configured location'} &middot;{' '}
                    {settingsQuery.data?.calculation_method ?? 'Karachi'} (
                    {settingsQuery.data?.madhab ?? 'Hanafi'})
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface-subtle px-3.5 py-3">
                    <div>
                      <p className="text-sm font-semibold text-text">
                        {PRAYER_LABELS[nextPrayer.prayer]}
                        {nextPrayer.isTomorrow ? ' (Tomorrow)' : ''}
                      </p>
                      <p className="tabular-nums text-xs text-text-muted">
                        {formatTimeInTimeZone(nextPrayer.startsAt, timeZone)}
                      </p>
                    </div>
                    <span
                      data-testid="dashboard-next-countdown"
                      className="tabular-nums text-lg font-semibold text-primary-text"
                    >
                      {nextPrayer.formattedCountdown}
                    </span>
                  </div>
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link to="/prayer-times">Full schedule &amp; settings</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Personal Streak</CardTitle>
                  <Flame className="h-4 w-4 text-primary-text" aria-hidden="true" />
                </div>
                <CardDescription>
                  Consecutive fully completed eligible days. Fully excused days stay neutral.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {logsQuery.isLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5">
                        <p className="text-xs text-text-muted">Current streak</p>
                        <p
                          data-testid="current-streak-value"
                          className="mt-1 tabular-nums text-2xl font-semibold text-text"
                        >
                          {streaks.currentStreak}{' '}
                          <span className="text-xs font-normal text-text-muted">
                            {streaks.currentStreak === 1 ? 'day' : 'days'}
                          </span>
                        </p>
                      </div>
                      <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5">
                        <p className="text-xs text-text-muted">Longest streak</p>
                        <p
                          data-testid="longest-streak-value"
                          className="mt-1 tabular-nums text-2xl font-semibold text-text"
                        >
                          {streaks.longestStreak}{' '}
                          <span className="text-xs font-normal text-text-muted">
                            {streaks.longestStreak === 1 ? 'day' : 'days'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-text-muted">
                      {streaks.todayCompleted
                        ? 'All eligible prayers recorded for today.'
                        : streaks.currentStreak > 0
                          ? 'Your active streak remains intact while today is open.'
                          : 'Complete all eligible prayers in a day to start a steady streak.'}
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>7-Day Consistency</CardTitle>
                  <Sparkles className="h-4 w-4 text-primary-text" aria-hidden="true" />
                </div>
                <CardDescription>
                  Calculated across the last 7 closed days (today excluded until day closes).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {logsQuery.isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm text-text-muted">Completed (eligible)</span>
                        <span className="tabular-nums text-lg font-semibold text-text">
                          {formatPercentDisplay(weeklyStats.consistencyPercent)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm text-text-muted">Logging coverage</span>
                        <span className="tabular-nums text-sm font-medium text-text">
                          {formatPercentDisplay(weeklyStats.loggingCoveragePercent)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between border-t border-border pt-2.5 text-xs text-text-muted">
                        <span>Prayed in last 7 closed days</span>
                        <span className="tabular-nums font-medium text-text">
                          {formatRatioDisplay(weeklyStats.totalPrayed, weeklyStats.totalEligible)}
                        </span>
                      </div>
                    </div>

                    <Button asChild variant="outline" size="sm" className="w-full">
                      <Link to="/analytics">
                        <BarChart3 className="h-4 w-4" aria-hidden="true" />
                        View full analytics
                      </Link>
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}
