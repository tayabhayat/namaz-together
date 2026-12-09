import { describe, expect, it } from 'vitest'
import {
  computePeriodAnalytics,
  computeStreaks,
  formatPercentDisplay,
  formatRatioDisplay,
  PRAYERS,
  summarizeDay,
  type PrayerLogRecord,
  type PrayerStatus,
} from '@/features/prayers/domain/prayer-analytics'

function makeDayLogs(
  localDate: string,
  statuses: Partial<Record<(typeof PRAYERS)[number], PrayerStatus>>,
  tz = 'Asia/Karachi',
): PrayerLogRecord[] {
  return Object.entries(statuses).map(([prayer, status]) => ({
    local_date: localDate,
    prayer: prayer as (typeof PRAYERS)[number],
    status: status as PrayerStatus,
    timezone_at_entry: tz,
  }))
}

function makeFullDay(localDate: string, status: PrayerStatus = 'prayed', tz = 'Asia/Karachi') {
  return makeDayLogs(
    localDate,
    { fajr: status, dhuhr: status, asr: status, maghrib: status, isha: status },
    tz,
  )
}

describe('P17 Prayer Streaks & Consistency Engine', () => {
  it('handles excused prayers, zero denominators (fully excused), and unlogged without division by zero', () => {
    const partialExcused = summarizeDay(
      '2026-12-09',
      makeDayLogs('2026-12-09', { fajr: 'prayed', dhuhr: 'prayed', asr: 'excused' }),
    )
    expect(partialExcused.prayedCount).toBe(2)
    expect(partialExcused.excusedCount).toBe(1)
    expect(partialExcused.unloggedCount).toBe(2)
    expect(partialExcused.missedCount).toBe(0) // unlogged is NEVER classified as missed
    expect(partialExcused.eligibleCount).toBe(4)
    expect(partialExcused.completionPercent).toBe(50)
    expect(formatRatioDisplay(partialExcused.prayedCount, partialExcused.eligibleCount)).toBe('2 / 4')

    const allExcused = summarizeDay('2026-12-09', makeFullDay('2026-12-09', 'excused'))
    expect(allExcused.eligibleCount).toBe(0)
    expect(allExcused.isFullyExcused).toBe(true)
    expect(allExcused.isFullyCompleted).toBe(false)
    expect(allExcused.completionRatio).toBeNull()
    expect(allExcused.completionPercent).toBeNull()
    expect(formatRatioDisplay(allExcused.prayedCount, allExcused.eligibleCount)).toBe('N/A')
    expect(formatPercentDisplay(allExcused.completionPercent)).toBe('N/A')
  })

  it('computes streaks correctly with fully excused neutral days, unlogged breaks, and open today', () => {
    const today = '2026-12-09'
    const logs: PrayerLogRecord[] = [
      // Historical 4-day streak (Dec 1..4)
      ...makeFullDay('2026-12-01', 'prayed'),
      ...makeFullDay('2026-12-02', 'prayed'),
      ...makeFullDay('2026-12-03', 'prayed'),
      ...makeFullDay('2026-12-04', 'prayed'),
      // Dec 5 unlogged -> breaks historical streak
      // Active streak: Dec 6 completed, Dec 7 fully excused (neutral!), Dec 8 completed (3 prayed + 2 excused)
      ...makeFullDay('2026-12-06', 'prayed'),
      ...makeFullDay('2026-12-07', 'excused'),
      ...makeDayLogs('2026-12-08', {
        fajr: 'prayed',
        dhuhr: 'prayed',
        asr: 'prayed',
        maghrib: 'excused',
        isha: 'excused',
      }),
      // Today (Dec 9) only Fajr prayed so far -> does NOT break the active 2-day streak!
      ...makeDayLogs('2026-12-09', { fajr: 'prayed' }),
    ]

    const streaks = computeStreaks(logs, today)
    expect(streaks.currentStreak).toBe(2) // Dec 6 + Dec 8 (Dec 7 neutral, Dec 9 open)
    expect(streaks.longestStreak).toBe(4) // Dec 1..4
    expect(streaks.todayCompleted).toBe(false)

    // Completing today extends current streak to 3
    const extended = computeStreaks([...logs, ...makeFullDay('2026-12-09', 'prayed')], today)
    expect(extended.currentStreak).toBe(3)
    expect(extended.todayCompleted).toBe(true)

    // Historical edit filling Dec 5 connects the streak across Dec 1..Dec 8 (Dec 7 neutral) = 7 days!
    const healed = computeStreaks([...logs, ...makeFullDay('2026-12-05', 'prayed')], today)
    expect(healed.currentStreak).toBe(7)
    expect(healed.longestStreak).toBe(7)
  })

  it('excludes current open day from historical consistency percentage and separates logging coverage', () => {
    const today = '2026-12-09'
    const logs: PrayerLogRecord[] = [
      // Dec 7: 5 prayed (5/5 eligible, 5/5 logged)
      ...makeFullDay('2026-12-07', 'prayed', 'Asia/Karachi'),
      // Dec 8: 2 prayed, 1 excused, 2 unlogged (2/4 eligible, 3/5 logged) — stored with different timezone snapshot!
      ...makeDayLogs(
        '2026-12-08',
        { fajr: 'prayed', dhuhr: 'prayed', asr: 'excused' },
        'Europe/London',
      ),
      // Dec 9 (today): 1 prayed — MUST be excluded from historical percentage
      ...makeDayLogs('2026-12-09', { fajr: 'prayed' }),
    ]

    const stats = computePeriodAnalytics(logs, '2026-12-07', '2026-12-09', today)
    expect(stats.elapsedDayCount).toBe(2) // Dec 7 & Dec 8 only
    expect(stats.totalPrayed).toBe(7)
    expect(stats.totalExcused).toBe(1)
    expect(stats.totalUnlogged).toBe(2)
    expect(stats.totalEligible).toBe(9) // 10 - 1 excused
    expect(stats.totalLogged).toBe(8) // 7 prayed + 1 excused
    expect(stats.consistencyPercent).toBe(77.8) // 7 / 9 = 77.777...
    expect(stats.loggingCoveragePercent).toBe(80) // 8 / 10 = 80%
    expect(stats.dailyPoints).toHaveLength(3) // includes today for chart display
    expect(stats.dailyPoints[2]?.isToday).toBe(true)

    const asrStat = stats.perPrayer.find((p) => p.prayer === 'asr')
    expect(asrStat?.prayed).toBe(1)
    expect(asrStat?.excused).toBe(1)
    expect(asrStat?.eligible).toBe(1)
    expect(asrStat?.consistencyPercent).toBe(100)
  })

  it('handles empty datasets and all-excused periods gracefully without NaN', () => {
    const empty = computePeriodAnalytics([], '2026-12-02', '2026-12-08', '2026-12-09')
    expect(empty.elapsedDayCount).toBe(7)
    expect(empty.totalPrayed).toBe(0)
    expect(empty.consistencyPercent).toBe(0)
    expect(empty.loggingCoveragePercent).toBe(0)

    const emptyTodayOnly = computePeriodAnalytics([], '2026-12-09', '2026-12-09', '2026-12-09')
    expect(emptyTodayOnly.elapsedDayCount).toBe(0)
    expect(emptyTodayOnly.consistencyPercent).toBeNull()
    expect(emptyTodayOnly.loggingCoveragePercent).toBeNull()

    const emptyStreaks = computeStreaks([], '2026-12-09')
    expect(emptyStreaks).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      todayCompleted: false,
      todayExcused: false,
    })

    const allExcusedPeriod = computePeriodAnalytics(
      makeFullDay('2026-12-08', 'excused'),
      '2026-12-08',
      '2026-12-08',
      '2026-12-09',
    )
    expect(allExcusedPeriod.totalEligible).toBe(0)
    expect(allExcusedPeriod.consistencyPercent).toBeNull()
    expect(allExcusedPeriod.loggingCoveragePercent).toBe(100)
  })
})

