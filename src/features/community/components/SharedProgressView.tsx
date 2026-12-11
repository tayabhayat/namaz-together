import { CheckCircle2, Lock } from 'lucide-react'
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
      <div className="flex items-center gap-1.5 text-xs text-text-muted">
        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Progress kept private</span>
      </div>
    )
  }

  const completedSet = new Set(progress.completed_prayers ?? [])
  const stats: string[] = []
  if (progress.daily_completed_count !== undefined) {
    stats.push(`${progress.daily_completed_count} completed today`)
  }
  if (progress.current_streak !== undefined) {
    stats.push(`${progress.current_streak}d streak`)
  }
  if (progress.weekly_completed_total !== undefined) {
    stats.push(`${progress.weekly_completed_total} this week`)
  }
  if (progress.monthly_completed_total !== undefined) {
    stats.push(`${progress.monthly_completed_total} this month`)
  }

  return (
    <div className="space-y-2">
      {stats.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted tabular-nums">
          {stats.map((item, idx) => (
            <span key={item} className="inline-flex items-center gap-2">
              {idx > 0 ? <span aria-hidden="true" className="text-border-strong">&middot;</span> : null}
              <span className={idx === 0 ? 'font-medium text-text' : undefined}>{item}</span>
            </span>
          ))}
        </div>
      ) : null}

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
                      ? 'inline-flex items-center gap-1 rounded-[5px] border border-primary/25 bg-primary-subtle px-2 py-0.5 text-[11px] font-medium text-primary-text'
                      : 'inline-flex items-center rounded-[5px] border border-border bg-surface-subtle/60 px-2 py-0.5 text-[11px] text-text-muted'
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
              Only shared completed prayers are shown. Unhighlighted prayers do not mean a prayer
              was missed.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
