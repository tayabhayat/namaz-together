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
import { fetchMyProfile, fetchMySettings } from '@/features/auth/api'
import { listChallenges } from '@/features/challenges/api'
import { listMyMilestones } from '@/features/motivation/api'
import { WeeklyRecapCard } from '@/features/motivation/components/WeeklyRecapCard'
import { evaluateUnlockedMilestoneKeys, MILESTONES } from '@/features/motivation/milestones'
import { fetchFeatureFlags } from '@/features/pwa/feature-flags'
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
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: fetchMyProfile })
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const milestonesQuery = useQuery({ queryKey: ['my-milestones'], queryFn: listMyMilestones })
  const flagsQuery = useQuery({
    queryKey: ['feature-flags'],
    queryFn: fetchFeatureFlags,
    staleTime: 120_000,
  })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])

  const [selectedRange, setSelectedRange] = useState<RangeOption>('30d')

  const yearWindow = useMemo(() => getRollingRange(today, 365), [today])
  const logsQuery = usePrayerLogsRange(yearWindow.start, yearWindow.end)
  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])

  const activeRangeDays = RANGE_OPTIONS.find((r) => r.value === selectedRange)?.days ?? 30
  const periodStart = useMemo(() => addDays(today, -activeRangeDays), [today, activeRangeDays])

  const periodStats = useMemo(
    () => computePeriodAnalytics(logs, periodStart, today, today),
    [logs, periodStart, today],
  )

  const streaks = useMemo(() => computeStreaks(logs, today), [logs, today])

  const weeklyRecapStats = useMemo(
    () => computePeriodAnalytics(logs, addDays(today, -7), today, today),
    [logs, today],
  )
  const monthlyRecapStats = useMemo(
    () => computePeriodAnalytics(logs, addDays(today, -30), today, today),
    [logs, today],
  )
  const unlockedKeys = useMemo(() => {
    const computed = evaluateUnlockedMilestoneKeys(logs, streaks)
    const saved = (milestonesQuery.data ?? []).map((m) => m.milestone_key)
    return new Set([...computed, ...saved])
  }, [logs, streaks, milestonesQuery.data])
  const motivationEnabled = flagsQuery.data?.motivational_features_enabled ?? true
  const challengesQuery = useQuery({
    queryKey: ['challenges'],
    queryFn: listChallenges,
    enabled: motivationEnabled,
  })
  const activeJoinedChallenge = useMemo(() => {
    const joined = (challengesQuery.data ?? []).find((c) => c.is_joined)
    if (!joined) return null
    return {
      title: joined.title,
      prayedCount: joined.my_prayed_count,
      startDate: joined.start_date,
      endDate: joined.end_date,
    }
  }, [challengesQuery.data])

  const trendBuckets = useMemo(
    () => buildTrendBuckets(periodStats.dailyPoints, selectedRange),
    [periodStats.dailyPoints, selectedRange],
  )

  const heatmapPoints = useMemo(() => {
    const start = addDays(today, -111)
    return computePeriodAnalytics(logs, start, today, today).dailyPoints
  }, [logs, today])

  const hasAnyLogs = logs.length > 0
  const isDailyChart = selectedRange === '7d' || selectedRange === '30d'

  return (
    <AppShell
      title="Personal Analytics"
      subtitle={`Consistency, streaks, and logging coverage (${timeZone})`}
    >
      <div className="space-y-6">
        <div
          role="navigation"
          aria-label="Progress sections"
          className="inline-flex rounded-[var(--radius-control)] border border-border bg-surface p-1"
        >
          <Link
            to="/calendar"
            className="inline-flex min-h-11 items-center rounded-[6px] px-3.5 text-xs font-medium text-text-muted hover:bg-surface-subtle hover:text-text sm:min-h-9"
          >
            History Calendar
          </Link>
          <Link
            to="/analytics"
            aria-current="page"
            className="inline-flex min-h-11 items-center rounded-[6px] bg-primary px-3.5 text-xs font-medium text-primary-foreground sm:min-h-9"
          >
            Analytics &amp; Recap
          </Link>
        </div>

        {/* Range Selector Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Analytics date range"
            className="inline-flex flex-wrap gap-1 rounded-[var(--radius-control)] border border-border bg-surface p-1"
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
                    'min-h-11 rounded-[6px] px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer sm:min-h-9',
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
            Today is excluded from percentages until your local day ends.
          </p>
        </div>

        {logsQuery.isError ? (
          <ErrorState
            title="Couldn't load analytics"
            description="Your prayer records couldn't be loaded right now. Try again."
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
            description="Log prayers from your dashboard or calendar to see your trends, streaks, and activity map."
            action={
              <Button asChild size="sm">
                <Link to="/">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  Go to Dashboard
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            {/* Unified Hairline Summary Strip */}
            <section
              aria-label="Key consistency metrics"
              className="grid grid-cols-2 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0"
            >
              <div className="p-4 sm:p-5">
                <p className="text-xs text-text-muted">Consistency (closed days)</p>
                <p
                  data-testid="analytics-consistency"
                  className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text"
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
                  className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text"
                >
                  {formatPercentDisplay(periodStats.loggingCoveragePercent)}
                </p>
                <p className="mt-0.5 tabular-nums text-xs text-text-muted">
                  {periodStats.totalLogged} / {periodStats.totalSlots} slots recorded
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs text-text-muted">Current streak</p>
                <p className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text">
                  {streaks.currentStreak}{' '}
                  <span className="text-xs font-normal text-text-muted">
                    {streaks.currentStreak === 1 ? 'day' : 'days'}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-text-muted">Excused days neutral</p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="text-xs text-text-muted">Longest streak</p>
                <p className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text">
                  {streaks.longestStreak}{' '}
                  <span className="text-xs font-normal text-text-muted">
                    {streaks.longestStreak === 1 ? 'day' : 'days'}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-text-muted">Last 365 days</p>
              </div>
            </section>

            {/* Primary Trend Chart + Individual Prayer Breakdown */}
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Prayer Completion Trend</CardTitle>
                  <CardDescription className="text-xs">
                    {isDailyChart
                      ? 'Prayers recorded per day (up to 5).'
                      : selectedRange === '90d'
                        ? 'Prayers recorded per 7-day block.'
                        : 'Prayers recorded per calendar month.'}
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
                        margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="2 4"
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
                          domain={isDailyChart ? [0, 5] : [0, 'auto']}
                          ticks={isDailyChart ? [0, 1, 2, 3, 4, 5] : undefined}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'var(--surface-subtle)', opacity: 0.6 }}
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
                          radius={[3, 3, 0, 0]}
                          maxBarSize={24}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <p className="text-xs text-text-muted tabular-nums">
                    {periodStats.totalPrayed} prayed, {periodStats.totalMissed} missed,{' '}
                    {periodStats.totalExcused} excused, and {periodStats.totalUnlogged} unlogged
                    over {periodStats.elapsedDayCount} closed days.
                  </p>
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>By Prayer</CardTitle>
                  <CardDescription className="text-xs">
                    Closed days only. Excused prayers are excluded from the rate.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div
                    className="h-40 w-full"
                    role="img"
                    aria-label="Bar chart of completion percentage for Fajr, Dhuhr, Asr, Maghrib, and Isha."
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={periodStats.perPrayer.map((p) => ({
                          name: p.label,
                          consistency: p.consistencyPercent ?? 0,
                        }))}
                        margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="2 4"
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
                          ticks={[0, 25, 50, 75, 100]}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'var(--surface-subtle)', opacity: 0.6 }}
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
                          radius={[3, 3, 0, 0]}
                          maxBarSize={28}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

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
                <CardTitle>16-Week Activity Map</CardTitle>
                <CardDescription className="text-xs">
                  One square per local day across the last 112 days.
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
                    0 / unlogged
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
                    All prayed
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

            {motivationEnabled ? (
              <>
                <WeeklyRecapCard
                  weeklyStats={weeklyRecapStats}
                  monthlyStats={monthlyRecapStats}
                  streaks={streaks}
                  displayName={profileQuery.data?.display_name ?? 'Member'}
                  unlockedCount={unlockedKeys.size}
                  activeChallenge={activeJoinedChallenge}
                />

                <Card>
                  <CardHeader>
                    <CardTitle>Personal milestones</CardTitle>
                    <CardDescription className="text-xs">
                      Private milestones based on your actual logged prayers. Never ranked or
                      shared automatically.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {MILESTONES.map((m) => {
                        const unlocked = unlockedKeys.has(m.key)
                        return (
                          <li
                            key={m.key}
                            className={cn(
                              'rounded-[var(--radius-control)] border p-3.5',
                              unlocked
                                ? 'border-primary/35 bg-primary-subtle/40'
                                : 'border-border bg-surface-subtle/40',
                            )}
                          >
                            <p className="text-sm font-semibold text-text">{m.title}</p>
                            <p className="mt-0.5 text-xs text-text-muted">{m.description}</p>
                            <p
                              className={cn(
                                'mt-2 text-[11px] font-medium',
                                unlocked ? 'text-primary-text' : 'text-text-muted',
                              )}
                            >
                              {unlocked ? 'Reached' : 'In progress'}
                            </p>
                          </li>
                        )
                      })}
                    </ul>
                  </CardContent>
                </Card>
              </>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  )
}
