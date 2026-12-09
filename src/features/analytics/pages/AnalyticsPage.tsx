import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { fetchMySettings } from '@/features/auth/api'
import {
  addDays,
  formatHumanDate,
  getLocalDateInTimeZone,
  getRollingRange,
  resolveTimeZone,
  type LocalDate,
} from '@/features/prayers/domain/date-utils'
import {
  computePeriodAnalytics,
  computeStreaks,
  formatPercentDisplay,
  formatRatioDisplay,
  type DailyTrendPoint,
} from '@/features/prayers/domain/prayer-analytics'
import { usePrayerLogsRange } from '@/features/prayers/hooks/usePrayerLogs'
import { cn } from '@/lib/cn'

type RangeOption = '7d' | '30d' | '90d' | '365d'

const RANGE_OPTIONS: { value: RangeOption; label: string; days: number }[] = [
  { value: '7d', label: 'Weekly (7d)', days: 7 },
  { value: '30d', label: 'Monthly (30d)', days: 30 },
  { value: '90d', label: 'Quarter (90d)', days: 90 },
  { value: '365d', label: 'Yearly (365d)', days: 365 },
]

interface TrendBucket {
  label: string
  prayed: number
  eligible: number
  percent: number | null
}

function buildTrendBuckets(points: readonly DailyTrendPoint[], range: RangeOption): TrendBucket[] {
  if (range === '7d' || range === '30d') {
    return points.map((pt) => ({
      label: formatHumanDate(pt.localDate, { month: 'short', day: 'numeric' }),
      prayed: pt.prayed,
      eligible: pt.eligible,
      percent: pt.completionPercent,
    }))
  }

  if (range === '90d') {
    // Group into 7-day buckets for clean readability
    const buckets: TrendBucket[] = []
    for (let i = 0; i < points.length; i += 7) {
      const slice = points.slice(i, i + 7)
      const first = slice[0]
      if (!first) continue
      const prayed = slice.reduce((acc, p) => acc + p.prayed, 0)
      const eligible = slice.reduce((acc, p) => acc + p.eligible, 0)
      buckets.push({
        label: formatHumanDate(first.localDate, { month: 'short', day: 'numeric' }),
        prayed,
        eligible,
        percent: eligible === 0 ? null : Math.round((prayed / eligible) * 100),
      })
    }
    return buckets
  }

  // 365d -> aggregate by calendar month (YYYY-MM)
  const byMonth = new Map<string, { label: string; prayed: number; eligible: number }>()
  for (const pt of points) {
    const key = pt.localDate.slice(0, 7)
    const entry = byMonth.get(key)
    if (entry) {
      entry.prayed += pt.prayed
      entry.eligible += pt.eligible
    } else {
      byMonth.set(key, {
        label: formatHumanDate(`${key}-15` as LocalDate, { month: 'short', year: '2-digit' }),
        prayed: pt.prayed,
        eligible: pt.eligible,
      })
    }
  }
  return Array.from(byMonth.values()).map((m) => ({
    label: m.label,
    prayed: m.prayed,
    eligible: m.eligible,
    percent: m.eligible === 0 ? null : Math.round((m.prayed / m.eligible) * 100),
  }))
}

function heatmapCellStyle(pt: DailyTrendPoint): string {
  if (pt.excused === 5) return 'bg-warning-subtle border-warning/40'
  if (pt.prayed === 0) return 'bg-surface-subtle border-border'
  if (pt.eligible > 0 && pt.prayed === pt.eligible) return 'bg-primary border-primary'
  if (pt.prayed >= 3) return 'bg-primary/65 border-primary/65'
  return 'bg-primary/30 border-primary/35'
}

export function AnalyticsPage() {
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])

  const [selectedRange, setSelectedRange] = useState<RangeOption>('30d')

  // Single bounded 365-day query covers all 4 views + streaks + calendar heatmap with zero waterfalls
  const yearWindow = useMemo(() => getRollingRange(today, 365), [today])
  const logsQuery = usePrayerLogsRange(yearWindow.start, yearWindow.end)
  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])

  const activeRangeDays = RANGE_OPTIONS.find((r) => r.value === selectedRange)?.days ?? 30
  // Include N closed days + today so weekly (7d) evaluates 7 full elapsed days cleanly
  const periodStart = useMemo(() => addDays(today, -activeRangeDays), [today, activeRangeDays])

  const periodStats = useMemo(
    () => computePeriodAnalytics(logs, periodStart, today, today),
    [logs, periodStart, today],
  )

  const streaks = useMemo(() => computeStreaks(logs, today), [logs, today])

  const trendBuckets = useMemo(
    () => buildTrendBuckets(periodStats.dailyPoints, selectedRange),
    [periodStats.dailyPoints, selectedRange],
  )

  // Last 112 days (16 weeks) for crisp calendar heatmap
  const heatmapPoints = useMemo(() => {
    const start = addDays(today, -111)
    return computePeriodAnalytics(logs, start, today, today).dailyPoints
  }, [logs, today])

  const hasAnyLogs = logs.length > 0

  return (
    <AppShell
      title="Personal Analytics"
      subtitle={`Private consistency, streaks, and logging coverage (${timeZone})`}
    >
      <div className="space-y-6">
        {/* Range Selector Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Analytics date range"
            className="inline-flex flex-wrap gap-1.5 rounded-[var(--radius-card)] border border-border bg-surface p-1"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = selectedRange === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedRange(opt.value)}
                  className={cn(
                    'min-h-9 rounded-[6px] px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-text-muted hover:bg-surface-subtle hover:text-text',
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <p className="text-xs text-text-muted">
            Historical percentages exclude today until your local day closes.
          </p>
        </div>

        {logsQuery.isError ? (
          <ErrorState
            title="Could not load analytics data"
            description="Your prayer records could not be retrieved right now. Please retry."
            onRetry={() => void logsQuery.refetch()}
          />
        ) : logsQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        ) : !hasAnyLogs ? (
          <EmptyState
            title="No prayer records yet"
            description="Once you record prayers on your dashboard or history calendar, your personal trends, streaks, and heatmap will appear here."
            action={
              <Button asChild size="sm">
                <Link to="/">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  Go to Daily Tracker
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            {/* Unified Hairline Summary Strip (restrained, non-repetitive layout) */}
            <section
              aria-label="Key consistency metrics"
              className="grid grid-cols-2 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface shadow-[var(--shadow-sm)] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
            >
              <div className="p-4 sm:p-5">
                <p className="text-xs text-text-muted">Consistency (closed days)</p>
                <p
                  data-testid="analytics-consistency"
                  className="mt-1 tabular-nums text-2xl font-semibold text-text"
                >
                  {formatPercentDisplay(periodStats.consistencyPercent)}
                </p>
                <p className="mt-0.5 tabular-nums text-xs text-text-muted">
                  {formatRatioDisplay(periodStats.totalPrayed, periodStats.totalEligible)} eligible
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs text-text-muted">Logging coverage</p>
                <p
                  data-testid="analytics-coverage"
                  className="mt-1 tabular-nums text-2xl font-semibold text-text"
                >
                  {formatPercentDisplay(periodStats.loggingCoveragePercent)}
                </p>
                <p className="mt-0.5 tabular-nums text-xs text-text-muted">
                  {periodStats.totalLogged} / {periodStats.totalSlots} slots recorded
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs text-text-muted">Current streak</p>
                <p className="mt-1 tabular-nums text-2xl font-semibold text-text">
                  {streaks.currentStreak}{' '}
                  <span className="text-xs font-normal text-text-muted">
                    {streaks.currentStreak === 1 ? 'day' : 'days'}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-text-muted">Fully excused days neutral</p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs text-text-muted">Longest streak</p>
                <p className="mt-1 tabular-nums text-2xl font-semibold text-text">
                  {streaks.longestStreak}{' '}
                  <span className="text-xs font-normal text-text-muted">
                    {streaks.longestStreak === 1 ? 'day' : 'days'}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-text-muted">Within last 365 days</p>
              </div>
            </section>

            {/* Primary Trend Chart + Individual Prayer Breakdown */}
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Prayer Completion Trend</CardTitle>
                  <CardDescription>
                    Prayers marked completed across the selected{' '}
                    {RANGE_OPTIONS.find((r) => r.value === selectedRange)?.label.toLowerCase()}{' '}
                    window.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div
                    className="h-64 w-full"
                    role="img"
                    aria-label={`Prayer completion trend chart showing ${periodStats.totalPrayed} prayers completed across ${periodStats.elapsedDayCount} closed days.`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={trendBuckets}
                        margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--border)"
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={{ stroke: 'var(--border)' }}
                          tickLine={false}
                          minTickGap={16}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--border)',
                            borderRadius: '8px',
                            color: 'var(--text)',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="prayed"
                          name="Prayed"
                          fill="var(--primary)"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={28}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <p className="text-xs text-text-muted">
                    Summary: {periodStats.totalPrayed} prayed, {periodStats.totalMissed} missed,{' '}
                    {periodStats.totalExcused} excused, and {periodStats.totalUnlogged} unlogged
                    across {periodStats.elapsedDayCount} closed days.
                  </p>
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Individual Prayer Consistency</CardTitle>
                  <CardDescription>
                    Completion percentage per prayer across closed days (excused excluded).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div
                    className="h-44 w-full"
                    role="img"
                    aria-label="Bar chart of completion percentage for Fajr, Dhuhr, Asr, Maghrib, and Isha."
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={periodStats.perPrayer.map((p) => ({
                          name: p.label,
                          consistency: p.consistencyPercent ?? 0,
                        }))}
                        margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--border)"
                        />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                          axisLine={{ stroke: 'var(--border)' }}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          formatter={(val) => [`${String(val)}%`, 'Consistency']}
                          contentStyle={{
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--border)',
                            borderRadius: '8px',
                            color: 'var(--text)',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="consistency"
                          name="Consistency %"
                          fill="var(--primary)"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={32}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Accessible tabular equivalent for screen readers & detail inspection */}
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Prayer</TableHead>
                        <TableHead>Prayed</TableHead>
                        <TableHead>Missed</TableHead>
                        <TableHead>Excused</TableHead>
                        <TableHead>Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {periodStats.perPrayer.map((row) => (
                        <TableRow key={row.prayer}>
                          <TableCell className="font-medium">{row.label}</TableCell>
                          <TableCell className="tabular-nums">{row.prayed}</TableCell>
                          <TableCell className="tabular-nums text-text-muted">
                            {row.missed}
                          </TableCell>
                          <TableCell className="tabular-nums text-text-muted">
                            {row.excused}
                          </TableCell>
                          <TableCell className="tabular-nums font-medium">
                            {formatPercentDisplay(row.consistencyPercent)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>

            {/* 16-Week Calendar Activity Heatmap */}
            <Card>
              <CardHeader>
                <CardTitle>16-Week Activity Heatmap</CardTitle>
                <CardDescription>
                  Each square represents one local calendar day over the last 112 days.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto pb-1">
                  <div
                    className="inline-grid grid-flow-col grid-rows-7 gap-1.5"
                    role="list"
                    aria-label="16-week daily prayer activity heatmap"
                  >
                    {heatmapPoints.map((pt) => {
                      const desc =
                        pt.excused === 5
                          ? 'All 5 excused'
                          : `${formatRatioDisplay(pt.prayed, pt.eligible)} prayed`
                      return (
                        <div
                          key={pt.localDate}
                          role="listitem"
                          title={`${formatHumanDate(pt.localDate, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}: ${desc}`}
                          aria-label={`${pt.localDate}: ${desc}`}
                          className={cn(
                            'h-4 w-4 rounded-[3px] border',
                            heatmapCellStyle(pt),
                          )}
                        />
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-[2px] border border-border bg-surface-subtle"
                      aria-hidden="true"
                    />
                    0 prayed / unlogged
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-[2px] border border-primary/35 bg-primary/30"
                      aria-hidden="true"
                    />
                    1–2 prayed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-[2px] border border-primary/65 bg-primary/65"
                      aria-hidden="true"
                    />
                    3–4 prayed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-[2px] border border-primary bg-primary"
                      aria-hidden="true"
                    />
                    All eligible prayed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-[2px] border border-warning/40 bg-warning-subtle"
                      aria-hidden="true"
                    />
                    Fully excused
                  </span>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  )
}

