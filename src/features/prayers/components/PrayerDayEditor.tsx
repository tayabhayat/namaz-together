import {
  Check,
  CheckCircle2,
  CloudSun,
  MinusCircle,
  Moon,
  RotateCcw,
  ShieldMinus,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import type { LocalDate } from '@/features/prayers/domain/date-utils'
import {
  formatRatioDisplay,
  PRAYER_DESCRIPTIONS,
  PRAYER_LABELS,
  PRAYERS,
  type DaySummary,
  type PrayerDisplayStatus,
  type PrayerName,
  type PrayerStatus,
} from '@/features/prayers/domain/prayer-analytics'
import { cn } from '@/lib/cn'

const PRAYER_ICONS: Record<PrayerName, typeof Sun> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
}

function StatusIndicator({ status }: { status: PrayerDisplayStatus }) {
  if (status === 'prayed') {
    return (
      <Badge variant="completed">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Prayed
      </Badge>
    )
  }
  if (status === 'missed') {
    return (
      <Badge variant="danger">
        <MinusCircle className="h-3 w-3" aria-hidden="true" />
        Missed
      </Badge>
    )
  }
  if (status === 'excused') {
    return (
      <Badge variant="warning">
        <ShieldMinus className="h-3 w-3" aria-hidden="true" />
        Excused
      </Badge>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-border-strong" aria-hidden="true" />
      Unlogged
    </span>
  )
}

export interface PrayerRowTimeHint {
  timeLabel: string
  hasStarted: boolean
}

interface PrayerDayEditorProps {
  localDate: LocalDate
  summary: DaySummary
  isFuture: boolean
  pendingPrayer: PrayerName | null
  onChangeStatus: (prayer: PrayerName, nextStatus: PrayerStatus | null) => void
  compact?: boolean
  prayerTimes?: Partial<Record<PrayerName, PrayerRowTimeHint>>
  dateHeading?: string
  dateBadge?: string
}

export function PrayerDayEditor({
  localDate,
  summary,
  isFuture,
  pendingPrayer,
  onChangeStatus,
  compact = false,
  prayerTimes,
  dateHeading,
  dateBadge,
}: PrayerDayEditorProps) {
  const ratioLabel = formatRatioDisplay(summary.prayedCount, summary.eligibleCount)
  const progressValue = summary.eligibleCount === 0 ? 0 : summary.prayedCount
  const progressMax = summary.eligibleCount === 0 ? 1 : summary.eligibleCount

  const hasUpcomingToday = Boolean(
    prayerTimes && PRAYERS.some((p) => prayerTimes[p] && !prayerTimes[p]?.hasStarted),
  )

  return (
    <section
      aria-label={`Five daily prayers for ${localDate}`}
      className="rounded-[var(--radius-card)] border border-border bg-surface"
    >
      {/* Header with live daily completion ratio */}
      <div className={cn('border-b border-border space-y-3', compact ? 'px-4 py-3.5' : 'px-5 py-4')}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-text">
                {dateHeading ?? 'Five Daily Prayers'}
              </h2>
              {dateBadge ? (
                <Badge variant={dateBadge === 'Today' ? 'completed' : 'neutral'}>
                  {dateBadge}
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-text-muted">
              {summary.isFullyExcused
                ? 'All five prayers marked excused. Neutral for consistency and streaks.'
                : summary.unloggedCount === 5
                  ? 'Unlogged prayers stay neutral until you record them.'
                  : `${summary.loggedCount} of 5 recorded`}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <span
              data-testid="daily-completion-ratio"
              className="tabular-nums text-lg font-semibold text-text"
            >
              {ratioLabel}
            </span>
            <span className="ml-1.5 text-xs text-text-muted">prayed</span>
          </div>
        </div>

        <Progress
          value={progressValue}
          max={progressMax}
          label="Daily prayer progress"
          hideHeader
          valueText={
            summary.eligibleCount === 0
              ? 'N/A (all excused)'
              : `${summary.prayedCount} of ${summary.eligibleCount} eligible`
          }
        />
      </div>

      {/* Five prayer rows */}
      <ul className="divide-y divide-border" aria-label={`Prayer checklist for ${localDate}`}>
        {PRAYERS.map((prayer) => {
          const Icon = PRAYER_ICONS[prayer]
          const status = summary.statuses[prayer]
          const isPending = pendingPrayer === prayer
          const timeHint = prayerTimes?.[prayer]
          const notStartedYet = Boolean(timeHint && !timeHint.hasStarted)
          const disabled = isFuture || isPending
          const prayedMissedDisabled = disabled || notStartedYet

          return (
            <li
              key={prayer}
              data-testid={`prayer-row-${prayer}`}
              className={cn(
                'flex flex-col gap-3 transition-colors',
                compact ? 'px-4 py-3' : 'px-5 py-4 sm:flex-row sm:items-center sm:justify-between',
                status === 'prayed' && 'bg-primary-subtle/40',
                status === 'missed' && 'bg-danger-subtle/25',
                status === 'excused' && 'bg-warning-subtle/30',
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border',
                    status === 'prayed'
                      ? 'border-primary/25 bg-primary-subtle text-primary-text'
                      : status === 'missed'
                        ? 'border-danger/25 bg-danger-subtle text-danger-text'
                        : status === 'excused'
                          ? 'border-warning/30 bg-warning-subtle text-warning'
                          : 'border-border bg-surface-subtle text-text-muted',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-text">
                      {PRAYER_LABELS[prayer]}
                    </span>
                    {timeHint ? (
                      <span className="tabular-nums text-xs text-text-muted">
                        {timeHint.timeLabel}
                      </span>
                    ) : null}
                    <StatusIndicator status={status} />
                  </div>
                  <p className="text-xs text-text-muted">
                    {notStartedYet && timeHint
                      ? `Opens at ${timeHint.timeLabel}`
                      : PRAYER_DESCRIPTIONS[prayer]}
                  </p>
                </div>
              </div>

              {/* Fast-toggle status controls */}
              <div
                role="group"
                aria-label={`${PRAYER_LABELS[prayer]} status controls`}
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  disabled={prayedMissedDisabled}
                  aria-pressed={status === 'prayed'}
                  aria-label={`Mark ${PRAYER_LABELS[prayer]} as prayed`}
                  onClick={() => onChangeStatus(prayer, status === 'prayed' ? null : 'prayed')}
                  className={cn(
                    'inline-flex h-10 min-w-[88px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45 disabled:border-border disabled:bg-surface-subtle disabled:text-text-muted',
                    status === 'prayed'
                      ? 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover'
                      : 'border-border-strong bg-surface text-text hover:border-primary/50 hover:bg-primary-subtle/50',
                  )}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Prayed
                </button>

                <button
                  type="button"
                  disabled={prayedMissedDisabled}
                  aria-pressed={status === 'missed'}
                  aria-label={`Mark ${PRAYER_LABELS[prayer]} as missed`}
                  onClick={() => onChangeStatus(prayer, status === 'missed' ? null : 'missed')}
                  className={cn(
                    'inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45 disabled:border-border disabled:bg-surface-subtle disabled:text-text-muted',
                    status === 'missed'
                      ? 'border-danger bg-danger text-danger-foreground hover:bg-danger-hover'
                      : 'border-border bg-surface text-text-muted hover:bg-surface-subtle hover:text-text',
                  )}
                >
                  Missed
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={status === 'excused'}
                  aria-label={`Mark ${PRAYER_LABELS[prayer]} as excused`}
                  onClick={() => onChangeStatus(prayer, status === 'excused' ? null : 'excused')}
                  className={cn(
                    'inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45 disabled:border-border disabled:bg-surface-subtle disabled:text-text-muted',
                    status === 'excused'
                      ? 'border-warning/40 bg-warning-subtle text-warning'
                      : 'border-border bg-surface text-text-muted hover:bg-surface-subtle hover:text-text',
                  )}
                >
                  Excused
                </button>

                {status !== 'unlogged' ? (
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Clear ${PRAYER_LABELS[prayer]} status`}
                    title="Clear back to unlogged"
                    onClick={() => onChangeStatus(prayer, null)}
                    className="inline-flex h-10 w-9 items-center justify-center rounded-[var(--radius-control)] text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : !compact ? (
                  <span className="hidden h-10 w-9 shrink-0 sm:inline-block" aria-hidden="true" />
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>

      {hasUpcomingToday ? (
        <div className="border-t border-border px-5 py-2.5 text-xs text-text-muted">
          Prayed and Missed unlock once each prayer window starts.
        </div>
      ) : null}
    </section>
  )
}
