import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Globe,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { fetchMyProfile, fetchMySettings } from '@/features/auth/api'
import { PrayerDayEditor } from '@/features/prayers/components/PrayerDayEditor'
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
  summarizeDay,
  type PrayerName,
  type PrayerStatus,
} from '@/features/prayers/domain/prayer-analytics'
import { usePrayerLogsRange, useSetPrayerStatus } from '@/features/prayers/hooks/usePrayerLogs'
import { cn } from '@/lib/cn'

export function DashboardPage() {
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: fetchMyProfile })
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })

  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])
  const greeting = useMemo(() => getTimeOfDayGreeting(new Date(), timeZone), [timeZone])

  const [selectedDate, setSelectedDate] = useState<LocalDate | null>(null)
  const activeDate = selectedDate && !isFutureLocalDate(selectedDate, today) ? selectedDate : today
  const isToday = activeDate === today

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

  const weeklyRange = useMemo(() => {
    // 7 closed elapsed days (yesterday back 7 days) + today included for daily strip
    return {
      start: addDays(today, -7),
      end: today,
    }
  }, [today])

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

  const firstName = profileQuery.data?.display_name?.split(/\s+/)[0]
  const pageTitle = firstName ? `${greeting}, ${firstName}` : greeting

  return (
    <AppShell
      title={pageTitle}
      subtitle={`${formatHumanDate(activeDate)} (${timeZone})`}
    >
      <div className="space-y-6">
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
                      const shortDay = formatHumanDate(day.localDate, { weekday: 'short' }).slice(0, 3)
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
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Personal Consistency & Streak Summary */}
          <aside className="lg:col-span-4 space-y-6" aria-label="Personal consistency summary">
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

