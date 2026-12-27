import type { PrayerLogRecord, StreakSummary } from '@/features/prayers/domain/prayer-analytics'
import { PRAYERS } from '@/features/prayers/domain/prayer-analytics'

export type MilestoneKey =
  | 'first_prayer'
  | 'first_completed_day'
  | 'streak_3'
  | 'streak_7'
  | 'streak_14'
  | 'streak_30'
  | 'prayers_50'
  | 'prayers_100'

export interface MilestoneDefinition {
  key: MilestoneKey
  title: string
  description: string
}

export const MILESTONES: readonly MilestoneDefinition[] = [
  {
    key: 'first_prayer',
    title: 'First prayer logged',
    description: 'Recorded your first completed prayer.',
  },
  {
    key: 'first_completed_day',
    title: 'First full day',
    description: 'Completed all eligible prayers on a day.',
  },
  {
    key: 'streak_3',
    title: 'Three consistent days',
    description: 'Built a 3-day consistency streak.',
  },
  {
    key: 'streak_7',
    title: 'Seven consistent days',
    description: 'Completed a full week of daily consistency.',
  },
  {
    key: 'streak_14',
    title: 'Fourteen consistent days',
    description: 'Maintained two weeks of steady prayer logging.',
  },
  {
    key: 'streak_30',
    title: 'Thirty consistent days',
    description: 'Completed a 30-day consistency streak.',
  },
  {
    key: 'prayers_50',
    title: '50 prayers recorded',
    description: 'Logged 50 completed prayers.',
  },
  {
    key: 'prayers_100',
    title: '100 prayers recorded',
    description: 'Logged 100 completed prayers.',
  },
] as const

export function evaluateUnlockedMilestoneKeys(
  logs: readonly PrayerLogRecord[],
  streaks: StreakSummary,
): MilestoneKey[] {
  const totalPrayed = logs.filter((l) => l.status === 'prayed').length
  if (totalPrayed === 0) return []

  const byDate = new Map<string, { prayed: number; excused: number }>()
  for (const l of logs) {
    const entry = byDate.get(l.local_date) ?? { prayed: 0, excused: 0 }
    if (l.status === 'prayed') entry.prayed += 1
    if (l.status === 'excused') entry.excused += 1
    byDate.set(l.local_date, entry)
  }

  let hasCompletedDay = false
  for (const { prayed, excused } of byDate.values()) {
    const eligible = PRAYERS.length - excused
    if (eligible > 0 && prayed >= eligible) {
      hasCompletedDay = true
      break
    }
  }

  const bestStreak = Math.max(streaks.currentStreak, streaks.longestStreak)
  const unlocked: MilestoneKey[] = ['first_prayer']

  if (hasCompletedDay) unlocked.push('first_completed_day')
  if (bestStreak >= 3) unlocked.push('streak_3')
  if (bestStreak >= 7) unlocked.push('streak_7')
  if (bestStreak >= 14) unlocked.push('streak_14')
  if (bestStreak >= 30) unlocked.push('streak_30')
  if (totalPrayed >= 50) unlocked.push('prayers_50')
  if (totalPrayed >= 100) unlocked.push('prayers_100')

  return unlocked
}

