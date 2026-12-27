import {
  Check,
  CheckCircle2,
  CloudSun,
  MinusCircle,
  Moon,
  MoreHorizontal,
  RotateCcw,
  ShieldMinus,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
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
  onMarkDayExcused?: (overwriteExisting: boolean) => Promise<void>
  isOffline?: boolean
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
  onMarkDayExcused,
  isOffline = false,
  compact = false,
  prayerTimes,
  dateHeading,
  dateBadge,
}: PrayerDayEditorProps) {
  const [excuseBusy, setExcuseBusy] = useState(false)
  const [overwriteOnDayExcuse, setOverwriteOnDayExcuse] = useState(false)
  const [expandedPrayer, setExpandedPrayer] = useState<PrayerName | null>(null)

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
      <div className={cn('border-b border-border space-y-3', compact ? 'px-4 py-3.5' : 'px-4 py-3.5 sm:px-5 sm:py-4')}>
        <div className="flex items-baseline justify-between gap-2">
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
                  ? 'Tap Prayed as each prayer begins. Unlogged stays neutral.'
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
          const disabled = isFuture || isPending || isOffline
          const prayedMissedDisabled = disabled || notStartedYet
          const isExpanded = expandedPrayer === prayer

          return (
            <li
              key={prayer}
              data-testid={`prayer-row-${prayer}`}
              className={cn(
                'transition-colors',
                compact ? 'px-3 py-3 sm:px-4' : 'px-3 py-3.5 sm:px-5 sm:py-4',
                status === 'prayed' && 'bg-primary-subtle/40',
                status === 'missed' && 'bg-danger-subtle/25',
                status === 'excused' && 'bg-warning-subtle/30',
              )}
            >
              <div className="flex items-center justify-between gap-2 sm:gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <div
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border',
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
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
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
                    <p className="truncate text-xs text-text-muted">
                      {notStartedYet && timeHint
                        ? `Opens at ${timeHint.timeLabel}`
                        : PRAYER_DESCRIPTIONS[prayer]}
                    </p>
                  </div>
                </div>

                {/* Primary one-tap Prayed + Mobile secondary menu trigger + Desktop full actions */}
                <div
                  role="group"
                  aria-label={`${PRAYER_LABELS[prayer]} status controls`}
                  className="flex shrink-0 items-center gap-1.5"
                >
                  <button
                    type="button"
                    disabled={prayedMissedDisabled}
                    aria-pressed={status === 'prayed'}
                    aria-label={`Mark ${PRAYER_LABELS[prayer]} as prayed`}
                    onClick={() => {
                      onChangeStatus(prayer, status === 'prayed' ? null : 'prayed')
                      setExpandedPrayer(null)
                    }}
                    className={cn(
                      'inline-flex min-h-11 min-w-[78px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring sm:min-h-10 sm:min-w-[88px] sm:px-3 cursor-pointer disabled:pointer-events-none disabled:opacity-45 disabled:border-border disabled:bg-surface-subtle disabled:text-text-muted',
                      status === 'prayed'
                        ? 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover'
                        : 'border-border-strong bg-surface text-text hover:border-primary/50 hover:bg-primary-subtle/50',
                    )}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Prayed
                  </button>

                  {/* Mobile 44x44 secondary options button */}
                  <button
                    type="button"
                    disabled={disabled}
                    aria-expanded={isExpanded}
                    aria-label={`More status options for ${PRAYER_LABELS[prayer]}`}
                    onClick={() =>
                      setExpandedPrayer((prev) => (prev === prayer ? null : prayer))
                    }
                    className={cn(
                      'inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border text-text-muted transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring sm:hidden cursor-pointer disabled:pointer-events-none disabled:opacity-45',
                      isExpanded
                        ? 'border-primary bg-primary-subtle text-primary-text'
                        : 'border-border bg-surface hover:bg-surface-subtle hover:text-text',
                    )}
                  >
                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {/* Tablet / Desktop inline secondary controls */}
                  <div className="hidden items-center gap-1.5 sm:flex">
                    <button
                      type="button"
                      disabled={prayedMissedDisabled}
                      aria-pressed={status === 'missed'}
                      aria-label={`Mark ${PRAYER_LABELS[prayer]} as missed`}
                      onClick={() => onChangeStatus(prayer, status === 'missed' ? null : 'missed')}
                      className={cn(
                        'inline-flex min-h-10 items-center justify-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45 disabled:border-border disabled:bg-surface-subtle disabled:text-text-muted',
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
                      title="For prayers from which you are religiously exempt"
                      onClick={() =>
                        onChangeStatus(prayer, status === 'excused' ? null : 'excused')
                      }
                      className={cn(
                        'inline-flex min-h-10 items-center justify-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45 disabled:border-border disabled:bg-surface-subtle disabled:text-text-muted',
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
                        className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : !compact ? (
                      <span className="inline-block size-10 shrink-0" aria-hidden="true" />
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Mobile expandable secondary status tray (all >= 44px touch targets) */}
              {isExpanded ? (
                <div className="mt-3 space-y-2 rounded-[var(--radius-control)] border border-border bg-surface-subtle/70 p-2.5 sm:hidden">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={prayedMissedDisabled}
                      aria-pressed={status === 'missed'}
                      aria-label={`Mark ${PRAYER_LABELS[prayer]} as missed`}
                      onClick={() => {
                        onChangeStatus(prayer, status === 'missed' ? null : 'missed')
                        setExpandedPrayer(null)
                      }}
                      className={cn(
                        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45',
                        status === 'missed'
                          ? 'border-danger bg-danger text-danger-foreground'
                          : 'border-border bg-surface text-text hover:bg-surface-subtle',
                      )}
                    >
                      <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Missed
                    </button>

                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={status === 'excused'}
                      aria-label={`Mark ${PRAYER_LABELS[prayer]} as excused`}
                      onClick={() => {
                        onChangeStatus(prayer, status === 'excused' ? null : 'excused')
                        setExpandedPrayer(null)
                      }}
                      className={cn(
                        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:pointer-events-none disabled:opacity-45',
                        status === 'excused'
                          ? 'border-warning/40 bg-warning-subtle text-warning'
                          : 'border-border bg-surface text-text hover:bg-surface-subtle',
                      )}
                    >
                      <ShieldMinus className="h-3.5 w-3.5" aria-hidden="true" />
                      Excused
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-text-muted">
                    <span>Excused: for prayers from which you are religiously exempt.</span>
                    {status !== 'unlogged' ? (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          onChangeStatus(prayer, null)
                          setExpandedPrayer(null)
                        }}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 px-2 font-medium text-text hover:underline cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Clear
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>

      {hasUpcomingToday || (onMarkDayExcused && !isFuture && !summary.isFullyExcused) ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2 text-xs text-text-muted sm:px-5">
          <span>
            {hasUpcomingToday
              ? 'Prayed unlocks as each prayer window begins.'
              : 'Excused: for prayers from which you are religiously exempt.'}
          </span>
          {onMarkDayExcused && !isFuture && !summary.isFullyExcused ? (
            <Dialog>
              <DialogTrigger asChild>
                <button
                  type="button"
                  disabled={isOffline || excuseBusy}
                  className="inline-flex min-h-11 items-center px-1 font-medium text-primary-text underline-offset-2 hover:underline sm:min-h-8 cursor-pointer disabled:opacity-45"
                >
                  Mark day as excused
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Mark {localDate} as excused?</DialogTitle>
                  <DialogDescription>
                    For prayers from which you are religiously exempt. Excused prayers are excluded
                    from your daily eligible count, fully excused days stay neutral for streaks, and
                    excused statuses are never shared or added to Qaza.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3 text-xs text-text-muted">
                  <p>
                    By default, only unlogged prayers ({summary.unloggedCount}) are marked excused so
                    your existing prayed or missed entries stay untouched.
                  </p>
                  {summary.prayedCount + summary.missedCount > 0 ? (
                    <label className="flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] border border-border bg-surface-subtle/60 px-3 py-2 text-text cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overwriteOnDayExcuse}
                        onChange={(e) => setOverwriteOnDayExcuse(e.target.checked)}
                        className="relative size-4 shrink-0 rounded border-border-strong accent-primary after:absolute after:-inset-3.5 after:content-['']"
                      />
                      <span>
                        Also change {summary.prayedCount + summary.missedCount} already-logged
                        prayer(s) on this day to excused
                      </span>
                    </label>
                  ) : null}
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button
                      type="button"
                      disabled={excuseBusy}
                      onClick={() => {
                        setExcuseBusy(true)
                        void onMarkDayExcused(overwriteOnDayExcuse).finally(() =>
                          setExcuseBusy(false),
                        )
                      }}
                    >
                      Confirm excused day
                    </Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
