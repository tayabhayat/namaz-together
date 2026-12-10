import {
  Check,
  CheckCircle2,
  CircleDashed,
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

function StatusBadge({ status }: { status: PrayerDisplayStatus }) {
  if (status === 'prayed') {
    return (
      <Badge variant="completed">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Prayed
      </Badge>
    )
  }
  if (status === 'missed') {
    return (
      <Badge variant="danger">
        <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Missed
      </Badge>
    )
  }
  if (status === 'excused') {
    return (
      <Badge variant="warning">
        <ShieldMinus className="h-3.5 w-3.5" aria-hidden="true" />
        Excused
      </Badge>
    )
  }
  return (
    <Badge variant="neutral">
      <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
      Unlogged
    </Badge>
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
}

export function PrayerDayEditor({
  localDate,
  summary,
  isFuture,
  pendingPrayer,
  onChangeStatus,
  compact = false,
  prayerTimes,
}: PrayerDayEditorProps) {
  const ratioLabel = formatRatioDisplay(summary.prayedCount, summary.eligibleCount)
  const progressValue = summary.eligibleCount === 0 ? 0 : summary.prayedCount
  const progressMax = summary.eligibleCount === 0 ? 1 : summary.eligibleCount

  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface shadow-[var(--shadow-sm)]">
      {/* Header with live daily ratio */}
      <div className="border-b border-border px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-text">
              Five Daily Prayers
            </h2>
            <p className="text-xs text-text-muted">
              {summary.isFullyExcused
                ? 'All five prayers marked excused — neutral for consistency and streaks.'
                : summary.unloggedCount === 5
                  ? 'Unlogged prayers remain neutral and are never automatically marked missed.'
                  : `${summary.loggedCount} of 5 recorded for ${localDate}`}
            </p>
          </div>
          <div className="text-right">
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
                'flex flex-col gap-3 px-5 py-3.5 transition-colors',
                !compact && 'sm:flex-row sm:items-center sm:justify-between',
                status === 'prayed' && 'bg-primary-subtle/35',
                compact && 'px-4 py-3',
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border',
                    status === 'prayed'
                      ? 'border-primary/25 bg-primary-subtle text-primary-text'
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
                    <StatusBadge status={status} />
                  </div>
                  <p className="text-xs text-text-muted">
                    {notStartedYet && timeHint
                      ? `Starts at ${timeHint.timeLabel} — Prayed and Missed open at prayer time`
                      : PRAYER_DESCRIPTIONS[prayer]}
                  </p>
                </div>
              </div>

              {/* Accessible fast-toggle status controls */}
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
                    'inline-flex h-10 min-w-[88px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:bg-surface-subtle disabled:text-text-muted disabled:border-border',
                    status === 'prayed'
                      ? 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover'
                      : 'border-border-strong bg-surface text-text hover:bg-surface-subtle',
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
                    'inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:bg-surface-subtle disabled:text-text-muted disabled:border-border',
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
                    'inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:bg-surface-subtle disabled:text-text-muted disabled:border-border',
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
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

