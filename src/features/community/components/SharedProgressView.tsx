import { CheckCircle2, Flame, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { hasAnySharedProgress, type SharedProgressPayload } from '@/features/community/types'
import { PRAYER_LABELS, PRAYERS } from '@/features/prayers/domain/prayer-analytics'

export function SharedProgressView({
  progress,
  compact = false,
}: {
  progress: SharedProgressPayload
  compact?: boolean
}) {
  if (!hasAnySharedProgress(progress)) {
    return (
      <div className="flex items-center gap-2 text-xs text-text-muted">
        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Progress kept private</span>
      </div>
    )
  }

  const completedSet = new Set(progress.completed_prayers ?? [])

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {progress.daily_completed_count !== undefined ? (
          <Badge variant="completed" className="tabular-nums">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {progress.daily_completed_count} completed today
          </Badge>
        ) : null}

        {progress.current_streak !== undefined ? (
          <Badge variant="neutral" className="tabular-nums">
            <Flame className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
            {progress.current_streak}d streak
          </Badge>
        ) : null}

        {progress.weekly_completed_total !== undefined ? (
          <Badge variant="neutral" className="tabular-nums">
            {progress.weekly_completed_total} this week
          </Badge>
        ) : null}

        {progress.monthly_completed_total !== undefined ? (
          <Badge variant="neutral" className="tabular-nums">
            {progress.monthly_completed_total} this month
          </Badge>
        ) : null}
      </div>

      {progress.completed_prayers !== undefined ? (
        <div className="space-y-1">
          <div className="flex flex-wrap gap-1.5" aria-label="Shared completed prayers">
            {PRAYERS.map((prayer) => {
              const done = completedSet.has(prayer)
              return (
                <span
                  key={prayer}
                  className={
                    done
                      ? 'inline-flex items-center gap-1 rounded border border-primary/25 bg-primary-subtle px-2 py-0.5 text-xs font-medium text-primary-text'
                      : 'inline-flex items-center rounded border border-border bg-surface-subtle px-2 py-0.5 text-xs text-text-muted'
                  }
                >
                  {done ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : null}
                  {PRAYER_LABELS[prayer]}
                </span>
              )
            })}
          </div>
          {!compact ? (
            <p className="text-[11px] text-text-muted">
              Only explicitly completed prayers are shown; unhighlighted prayers do not imply missed
              status.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

