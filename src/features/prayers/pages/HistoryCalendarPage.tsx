import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { fetchMySettings } from '@/features/auth/api'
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
import { usePrayerLogsRange, useSetPrayerStatus } from '@/features/prayers/hooks/usePrayerLogs'
import { cn } from '@/lib/cn'

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export function HistoryCalendarPage() {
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

  // Monthly totals (in-month elapsed + today recorded counts)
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
      title="Prayer History"
      subtitle={`Browse and edit past local prayer logs (${timeZone})`}
    >
      <div className="space-y-6">
        {logsQuery.isError ? (
          <ErrorState
            title="Unable to load monthly prayer history"
            description="Check your connection and retry to view your saved calendar records."
            onRetry={() => void logsQuery.refetch()}
          />
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Monthly Calendar Column */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{formatMonthHeading(viewMonth.year, viewMonth.month)}</CardTitle>
                  <CardDescription className="tabular-nums">
                    {monthSummary.prayed} prayers recorded &middot; {monthSummary.completedDays}{' '}
                    completed {monthSummary.completedDays === 1 ? 'day' : 'days'}
                  </CardDescription>
                </div>

                <div
                  className="flex items-center gap-1.5"
                  role="group"
                  aria-label="Month navigation"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Previous month"
                    onClick={() =>
                      setViewMonth((prev) => shiftMonth(prev.year, prev.month, -1))
                    }
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant={isCurrentMonth && activeDate === today ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={handleJumpToday}
                  >
                    Today
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Next month"
                    disabled={isCurrentMonth}
                    onClick={() =>
                      setViewMonth((prev) => shiftMonth(prev.year, prev.month, 1))
                    }
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {logsQuery.isLoading ? (
                <Skeleton className="h-80 w-full" />
              ) : (
                <>
                  {/* Weekday header row */}
                  <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
                    {WEEKDAY_HEADERS.map((day) => (
                      <div key={day} className="py-1.5 text-xs font-medium text-text-muted">
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Calendar day cells */}
                  <div
                    className="grid grid-cols-7 gap-1 sm:gap-1.5"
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
                            'flex min-h-[54px] flex-col items-center justify-between rounded-[var(--radius-control)] border p-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring sm:min-h-[64px] sm:p-2',
                            future
                              ? 'cursor-not-allowed border-transparent bg-surface-subtle/30 text-text-muted/60'
                              : 'cursor-pointer',
                            !future &&
                              !isSelected &&
                              (inMonth
                                ? 'border-border bg-surface hover:bg-surface-subtle'
                                : 'border-border/70 bg-surface-subtle/70 hover:bg-surface-subtle'),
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

                          {/* Distinct completion/state indicator */}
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

              {/* Explicit non-punitive legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-3 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-primary" aria-hidden="true" />
                  All eligible prayed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-primary/30 bg-primary-subtle"
                    aria-hidden="true"
                  />
                  Partially prayed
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
                  Unlogged (neutral)
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Selected Date Detail & Historical Editor */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs text-text-muted">Selected date</p>
                <p className="truncate text-sm font-semibold text-text">
                  {formatHumanDate(activeDate)}
                </p>
              </div>
              {activeDate === today ? (
                <Badge variant="completed">Today</Badge>
              ) : (
                <Badge variant="neutral">Editable history</Badge>
              )}
            </div>

            <PrayerDayEditor
              localDate={activeDate}
              summary={selectedSummary}
              isFuture={isFutureLocalDate(activeDate, today)}
              pendingPrayer={pendingPrayer}
              onChangeStatus={handleChangeStatus}
              compact
            />
          </div>
        </div>
      </div>
    </AppShell>
  )
}

