import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { fetchMySettings } from '@/features/auth/api'
import { markDayExcused } from '@/features/prayers/api'
import { PrayerDayEditor } from '@/features/prayers/components/PrayerDayEditor'
import {
  formatHumanDate,
  formatMonthHeading,
  getCalendarGridDates,
  getLocalDateInTimeZone,
  getMonthRange,
  isFutureLocalDate,
  parseLocalDate,
  resolveTimeZone,
  shiftMonth,
  type LocalDate,
} from '@/features/prayers/domain/date-utils'
import {
  buildDaySummariesMap,
  formatRatioDisplay,
  summarizeDay,
  type PrayerName,
  type PrayerStatus,
} from '@/features/prayers/domain/prayer-analytics'
import {
  PRAYER_LOGS_QUERY_PREFIX,
  usePrayerLogsRange,
  useSetPrayerStatus,
} from '@/features/prayers/hooks/usePrayerLogs'
import { usePwa } from '@/features/pwa/pwa-context'
import { cn } from '@/lib/cn'
import { toSafeErrorMessage } from '@/lib/errors'

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export function HistoryCalendarPage() {
  const qc = useQueryClient()
  const { isOnline } = usePwa()
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])
  const todayParts = useMemo(() => parseLocalDate(today), [today])

  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => ({
    year: todayParts.year,
    month: todayParts.month,
  }))
  const [selectedDate, setSelectedDate] = useState<LocalDate>(today)

  const monthRange = useMemo(
    () => getMonthRange(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month],
  )
  const gridCells = useMemo(
    () => getCalendarGridDates(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month],
  )

  const gridStart = gridCells[0]?.date ?? monthRange.start
  const gridEnd = gridCells[gridCells.length - 1]?.date ?? monthRange.end
  const fetchEnd = isFutureLocalDate(gridEnd, today) ? today : gridEnd
  const fetchStart = gridStart <= fetchEnd ? gridStart : fetchEnd

  const logsQuery = usePrayerLogsRange(fetchStart, fetchEnd)
  const setPrayerMutation = useSetPrayerStatus()

  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])
  const summariesMap = useMemo(() => buildDaySummariesMap(logs), [logs])

  const activeDate = isFutureLocalDate(selectedDate, today) ? today : selectedDate
  const selectedSummary = useMemo(
    () => summariesMap.get(activeDate) ?? summarizeDay(activeDate, []),
    [summariesMap, activeDate],
  )

  const isCurrentMonth =
    viewMonth.year === todayParts.year && viewMonth.month === todayParts.month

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
    try {
      const updated = await markDayExcused(activeDate, overwriteExisting)
      await qc.invalidateQueries({ queryKey: [PRAYER_LOGS_QUERY_PREFIX] })
      toast.success(
        updated > 0
          ? `Marked ${updated} ${updated === 1 ? 'prayer' : 'prayers'} excused`
          : 'No unlogged prayers needed updating',
      )
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    }
  }

  function handleSelectCell(date: LocalDate) {
    if (isFutureLocalDate(date, today)) return
    setSelectedDate(date)
    const parsed = parseLocalDate(date)
    if (parsed.year !== viewMonth.year || parsed.month !== viewMonth.month) {
      setViewMonth({ year: parsed.year, month: parsed.month })
    }
  }

  function handleJumpToday() {
    setViewMonth({ year: todayParts.year, month: todayParts.month })
    setSelectedDate(today)
  }

  const monthSummary = useMemo(() => {
    let prayed = 0
    let completedDays = 0
    let loggedDays = 0
    for (const cell of gridCells) {
      if (!cell.inMonth || isFutureLocalDate(cell.date, today)) continue
      const s = summariesMap.get(cell.date)
      if (!s) continue
      prayed += s.prayedCount
      if (s.loggedCount > 0) loggedDays += 1
      if (s.isFullyCompleted) completedDays += 1
    }
    return { prayed, completedDays, loggedDays }
  }, [gridCells, summariesMap, today])

  return (
    <AppShell
      title="Progress & History"
      subtitle={`Review and update past logs (${timeZone})`}
    >
      <div className="space-y-6">
        <div
          role="navigation"
          aria-label="Progress sections"
          className="inline-flex rounded-[var(--radius-control)] border border-border bg-surface p-1"
        >
          <Link
            to="/calendar"
            aria-current="page"
            className="inline-flex min-h-11 items-center rounded-[6px] bg-primary px-3.5 text-xs font-medium text-primary-foreground sm:min-h-9"
          >
            History Calendar
          </Link>
          <Link
            to="/analytics"
            className="inline-flex min-h-11 items-center rounded-[6px] px-3.5 text-xs font-medium text-text-muted hover:bg-surface-subtle hover:text-text sm:min-h-9"
          >
            Analytics &amp; Recap
          </Link>
        </div>

        {logsQuery.isError ? (
          <ErrorState
            title="Couldn't load monthly history"
            description="Check your connection and retry to reload your calendar."
            onRetry={() => void logsQuery.refetch()}
          />
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Monthly Calendar */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{formatMonthHeading(viewMonth.year, viewMonth.month)}</CardTitle>
                  <CardDescription className="tabular-nums text-xs">
                    {monthSummary.prayed} prayed, {monthSummary.completedDays}{' '}
                    completed {monthSummary.completedDays === 1 ? 'day' : 'days'}
                  </CardDescription>
                </div>

                <div
                  className="inline-flex items-center rounded-[var(--radius-control)] border border-border bg-surface-subtle/60 p-0.5"
                  role="group"
                  aria-label="Month navigation"
                >
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setViewMonth((prev) => shiftMonth(prev.year, prev.month, -1))
                    }
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer sm:h-9 sm:min-h-9 sm:w-9 sm:min-w-9"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleJumpToday}
                    className={cn(
                      'inline-flex min-h-11 min-w-11 items-center justify-center rounded-[6px] px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer sm:h-9 sm:min-h-9',
                      isCurrentMonth && activeDate === today
                        ? 'text-text-muted'
                        : 'text-text hover:bg-surface',
                    )}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    disabled={isCurrentMonth}
                    onClick={() =>
                      setViewMonth((prev) => shiftMonth(prev.year, prev.month, 1))
                    }
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-40 sm:h-9 sm:min-h-9 sm:w-9 sm:min-w-9"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 px-1.5 sm:px-5">
              {logsQuery.isLoading ? (
                <Skeleton className="h-80 w-full" />
              ) : (
                <>
                  <div className="grid grid-cols-7 gap-0.5 text-center sm:gap-1" aria-hidden="true">
                    {WEEKDAY_HEADERS.map((day) => (
                      <div key={day} className="py-1 text-xs font-medium text-text-muted">
                        {day}
                      </div>
                    ))}
                  </div>

                  <div
                    className="grid grid-cols-7 gap-0.5 sm:gap-1.5"
                    role="group"
                    aria-label={formatMonthHeading(viewMonth.year, viewMonth.month)}
                  >
                    {gridCells.map(({ date, inMonth }) => {
                      const future = isFutureLocalDate(date, today)
                      const isSelected = date === activeDate
                      const isTodayCell = date === today
                      const dayNum = parseLocalDate(date).day
                      const s = summariesMap.get(date)

                      const ratioText = s
                        ? formatRatioDisplay(s.prayedCount, s.eligibleCount)
                        : null

                      let statusLabel = 'unlogged'
                      if (future) statusLabel = 'future date'
                      else if (s?.isFullyCompleted) statusLabel = `all ${s.eligibleCount} prayed`
                      else if (s?.isFullyExcused) statusLabel = 'all 5 excused'
                      else if (s && s.loggedCount > 0) {
                        statusLabel = `${s.prayedCount} prayed, ${s.missedCount} missed, ${s.excusedCount} excused, ${s.unloggedCount} unlogged`
                      }

                      return (
                        <button
                          key={date}
                          type="button"
                          disabled={future}
                          aria-pressed={isSelected}
                          onClick={() => handleSelectCell(date)}
                          className={cn(
                            'flex min-h-[54px] min-w-0 flex-col items-center justify-between rounded-[var(--radius-control)] border px-0.5 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-[62px] sm:p-2',
                            future
                              ? 'cursor-not-allowed border-transparent bg-surface-subtle/35 text-text-muted/50'
                              : 'cursor-pointer',
                            !future &&
                              !isSelected &&
                              (inMonth
                                ? 'border-border bg-surface hover:bg-surface-subtle/70'
                                : 'border-border/60 bg-surface-subtle/50 hover:bg-surface-subtle'),
                            isSelected &&
                              'border-primary bg-primary-subtle/55 ring-1 ring-primary',
                          )}
                        >
                          <span
                            className={cn(
                              'tabular-nums text-xs font-medium',
                              isTodayCell
                                ? 'rounded bg-primary px-1.5 py-0.5 font-semibold text-primary-foreground'
                                : inMonth
                                  ? 'text-text'
                                  : 'text-text-muted',
                            )}
                          >
                            {dayNum}
                          </span>
                          <span className="sr-only">
                            {' '}
                            {formatHumanDate(date, { month: 'long', year: 'numeric' })}: {statusLabel}
                          </span>

                          {!future && s && s.loggedCount > 0 ? (
                            <span
                              aria-hidden="true"
                              className={cn(
                                'tabular-nums rounded px-1 py-0.5 text-[10px] font-medium leading-none',
                                s.isFullyCompleted
                                  ? 'bg-primary text-primary-foreground'
                                  : s.isFullyExcused
                                    ? 'bg-warning-subtle text-warning'
                                    : s.prayedCount > 0
                                      ? 'bg-primary-subtle text-primary-text'
                                      : s.missedCount > 0
                                        ? 'bg-danger-subtle text-danger-text'
                                        : 'bg-surface-subtle text-text-muted',
                              )}
                            >
                              {s.isFullyExcused ? 'Exc' : ratioText?.replace(/\s+/g, '')}
                            </span>
                          ) : (
                            <span className="h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-3 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-primary" aria-hidden="true" />
                  All prayed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-primary/30 bg-primary-subtle"
                    aria-hidden="true"
                  />
                  Partial
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-warning/40 bg-warning-subtle"
                    aria-hidden="true"
                  />
                  Excused
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-danger/30 bg-danger-subtle"
                    aria-hidden="true"
                  />
                  Missed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-border bg-surface"
                    aria-hidden="true"
                  />
                  Unlogged
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Selected Date Editor (unified header, no detached card above) */}
          <div className="min-w-0 lg:col-span-5">
            <PrayerDayEditor
              localDate={activeDate}
              summary={selectedSummary}
              isFuture={isFutureLocalDate(activeDate, today)}
              pendingPrayer={pendingPrayer}
              onChangeStatus={handleChangeStatus}
              onMarkDayExcused={handleMarkDayExcused}
              isOffline={!isOnline}
              compact
              dateHeading={formatHumanDate(activeDate, {
                weekday: 'short',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
              dateBadge={activeDate === today ? 'Today' : 'Editable'}
            />
          </div>
        </div>
      </div>
    </AppShell>
  )
}
