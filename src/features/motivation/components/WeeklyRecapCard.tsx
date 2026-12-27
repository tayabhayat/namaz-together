import { Share2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ShareProgressCardModal } from '@/features/motivation/components/ShareProgressCardModal'
import {
  formatPercentDisplay,
  type PeriodAnalytics,
  type StreakSummary,
} from '@/features/prayers/domain/prayer-analytics'

export function WeeklyRecapCard({
  weeklyStats,
  monthlyStats,
  streaks,
  displayName,
  unlockedCount,
  activeChallenge = null,
}: {
  weeklyStats: PeriodAnalytics
  monthlyStats: PeriodAnalytics
  streaks: StreakSummary
  displayName: string
  unlockedCount: number
  activeChallenge?: {
    title: string
    prayedCount: number
    startDate: string
    endDate: string
  } | null
}) {
  const [shareOpen, setShareOpen] = useState(false)

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Weekly personal recap</CardTitle>
          <CardDescription className="text-xs">
            Last 7 completed days ({weeklyStats.startDate} to {weeklyStats.endDate}). Unlogged slots
            stay neutral.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setShareOpen(true)}>
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          Share card
        </Button>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle/60 p-3">
            <dt className="text-xs text-text-muted">Completed prayers</dt>
            <dd className="mt-1 tabular-nums text-xl font-semibold text-text">
              {weeklyStats.totalPrayed}
            </dd>
          </div>
          <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle/60 p-3">
            <dt className="text-xs text-text-muted">Applicable consistency</dt>
            <dd className="mt-1 tabular-nums text-xl font-semibold text-text">
              {formatPercentDisplay(weeklyStats.consistencyPercent)}
            </dd>
          </div>
          <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle/60 p-3">
            <dt className="text-xs text-text-muted">Current streak</dt>
            <dd className="mt-1 tabular-nums text-xl font-semibold text-text">
              {streaks.currentStreak} {streaks.currentStreak === 1 ? 'day' : 'days'}
            </dd>
          </div>
          <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle/60 p-3">
            <dt className="text-xs text-text-muted">Milestones</dt>
            <dd className="mt-1 tabular-nums text-xl font-semibold text-text">
              {unlockedCount} / 8
            </dd>
          </div>
        </dl>
      </CardContent>

      <ShareProgressCardModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        displayName={displayName}
        weeklyPrayed={weeklyStats.totalPrayed}
        monthlyPrayed={monthlyStats.totalPrayed}
        currentStreak={streaks.currentStreak}
        milestonesCount={unlockedCount}
        activeChallenge={activeChallenge}
      />
    </Card>
  )
}

