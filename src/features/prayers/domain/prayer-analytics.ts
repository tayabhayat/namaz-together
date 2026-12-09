/**
 * Prayer tracking domain analytics, streaks, and consistency engine (P17).
 * Strictly follows docs/PRAYER_LOGIC.md:
 * - Absence = unlogged (never auto-classified as missed).
 * - Private daily progress = prayed / (5 - excused); zero eligible => null ("N/A").
 * - Period consistency = prayed / eligible_slots on elapsed local dates (excludes open current day).
 * - Logging coverage = logged_slots / total_elapsed_slots (shown separately from consistency).
 * - Streaks count consecutive fully completed eligible days; fully excused days are neutral;
 *   unlogged eligible days break; incomplete today does not break an active streak until day closes.
 */

import {
  addDays,
  compareLocalDates,
  enumerateDates,
  getPreviousDay,
  type LocalDate,
} from '@/features/prayers/domain/date-utils'

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type PrayerName = (typeof PRAYERS)[number]
export type PrayerStatus = 'prayed' | 'missed' | 'excused'
export type PrayerDisplayStatus = PrayerStatus | 'unlogged'

export const PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
}

export const PRAYER_DESCRIPTIONS: Record<PrayerName, string> = {
  fajr: 'Dawn prayer',
  dhuhr: 'Midday prayer',
  asr: 'Afternoon prayer',
  maghrib: 'Sunset prayer',
  isha: 'Night prayer',
}

export interface PrayerLogRecord {
  local_date: LocalDate
  prayer: PrayerName
  status: PrayerStatus
  timezone_at_entry: string
  created_at?: string
  updated_at?: string
}

export interface DaySummary {
  localDate: LocalDate
  statuses: Record<PrayerName, PrayerDisplayStatus>
  prayedCount: number
  missedCount: number
  excusedCount: number
  unloggedCount: number
  eligibleCount: number
  loggedCount: number
  completionRatio: number | null
  completionPercent: number | null
  isFullyExcused: boolean
  isFullyCompleted: boolean
}

export interface IndividualPrayerStat {
  prayer: PrayerName
  label: string
  prayed: number
  missed: number
  excused: number
  unlogged: number
  eligible: number
  consistencyPercent: number | null
}

export interface DailyTrendPoint {
  localDate: LocalDate
  prayed: number
  missed: number
  excused: number
  unlogged: number
  eligible: number
  completionPercent: number | null
  isToday: boolean
}

export interface PeriodAnalytics {
  startDate: LocalDate
  endDate: LocalDate
  elapsedDayCount: number
  totalPrayed: number
  totalMissed: number
  totalExcused: number
  totalUnlogged: number
  totalEligible: number
  totalLogged: number
  totalSlots: number
  consistencyPercent: number | null
  loggingCoveragePercent: number | null
  perPrayer: IndividualPrayerStat[]
  dailyPoints: DailyTrendPoint[]
}

export interface StreakSummary {
  currentStreak: number
  longestStreak: number
  todayCompleted: boolean
  todayExcused: boolean
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10
}

export function summarizeDay(
  localDate: LocalDate,
  logsForDay: readonly PrayerLogRecord[],
): DaySummary {
  const statuses: Record<PrayerName, PrayerDisplayStatus> = {
    fajr: 'unlogged',
    dhuhr: 'unlogged',
    asr: 'unlogged',
    maghrib: 'unlogged',
    isha: 'unlogged',
  }

  for (const log of logsForDay) {
    if (log.local_date === localDate) {
      statuses[log.prayer] = log.status
    }
  }

  let prayedCount = 0
  let missedCount = 0
  let excusedCount = 0
  let unloggedCount = 0

  for (const prayer of PRAYERS) {
    const s = statuses[prayer]
    if (s === 'prayed') prayedCount++
    else if (s === 'missed') missedCount++
    else if (s === 'excused') excusedCount++
    else unloggedCount++
  }

  const eligibleCount = 5 - excusedCount
  const loggedCount = prayedCount + missedCount + excusedCount
  const completionRatio = eligibleCount === 0 ? null : prayedCount / eligibleCount
  const completionPercent =
    completionRatio === null ? null : roundOneDecimal(completionRatio * 100)

  return {
    localDate,
    statuses,
    prayedCount,
    missedCount,
    excusedCount,
    unloggedCount,
    eligibleCount,
    loggedCount,
    completionRatio,
    completionPercent,
    isFullyExcused: excusedCount === 5,
    isFullyCompleted: eligibleCount > 0 && prayedCount === eligibleCount,
  }
}

export function groupLogsByDate(
  logs: readonly PrayerLogRecord[],
): Map<LocalDate, PrayerLogRecord[]> {
  const byDate = new Map<LocalDate, PrayerLogRecord[]>()
  for (const log of logs) {
    const existing = byDate.get(log.local_date)
    if (existing) {
      existing.push(log)
    } else {
      byDate.set(log.local_date, [log])
    }
  }
  return byDate
}

export function buildDaySummariesMap(
  logs: readonly PrayerLogRecord[],
): Map<LocalDate, DaySummary> {
  const grouped = groupLogsByDate(logs)
  const map = new Map<LocalDate, DaySummary>()
  for (const [date, entries] of grouped.entries()) {
    map.set(date, summarizeDay(date, entries))
  }
  return map
}

/**
 * Computes period consistency, logging coverage, per-prayer stats, and daily trend points.
 * Historical percentage strictly excludes `today` (current open day) and any future dates.
 */
export function computePeriodAnalytics(
  logs: readonly PrayerLogRecord[],
  startDate: LocalDate,
  endDate: LocalDate,
  today: LocalDate,
): PeriodAnalytics {
  const grouped = groupLogsByDate(logs)
  const effectiveChartEnd = compareLocalDates(endDate, today) > 0 ? today : endDate
  const allDisplayDates = enumerateDates(startDate, effectiveChartEnd)

  const yesterday = getPreviousDay(today)
  const elapsedEnd = compareLocalDates(endDate, yesterday) > 0 ? yesterday : endDate
  const elapsedDates =
    compareLocalDates(startDate, elapsedEnd) <= 0 ? enumerateDates(startDate, elapsedEnd) : []

  const perPrayerAcc: Record<
    PrayerName,
    { prayed: number; missed: number; excused: number; unlogged: number }
  > = {
    fajr: { prayed: 0, missed: 0, excused: 0, unlogged: 0 },
    dhuhr: { prayed: 0, missed: 0, excused: 0, unlogged: 0 },
    asr: { prayed: 0, missed: 0, excused: 0, unlogged: 0 },
    maghrib: { prayed: 0, missed: 0, excused: 0, unlogged: 0 },
    isha: { prayed: 0, missed: 0, excused: 0, unlogged: 0 },
  }

  let totalPrayed = 0
  let totalMissed = 0
  let totalExcused = 0
  let totalUnlogged = 0

  for (const date of elapsedDates) {
    const summary = summarizeDay(date, grouped.get(date) ?? [])
    totalPrayed += summary.prayedCount
    totalMissed += summary.missedCount
    totalExcused += summary.excusedCount
    totalUnlogged += summary.unloggedCount

    for (const prayer of PRAYERS) {
      const s = summary.statuses[prayer]
      perPrayerAcc[prayer][s] += 1
    }
  }

  const totalSlots = elapsedDates.length * 5
  const totalEligible = totalSlots - totalExcused
  const totalLogged = totalPrayed + totalMissed + totalExcused

  const consistencyPercent =
    totalEligible === 0 ? null : roundOneDecimal((totalPrayed / totalEligible) * 100)
  const loggingCoveragePercent =
    totalSlots === 0 ? null : roundOneDecimal((totalLogged / totalSlots) * 100)

  const perPrayer: IndividualPrayerStat[] = PRAYERS.map((prayer) => {
    const acc = perPrayerAcc[prayer]
    const eligible = elapsedDates.length - acc.excused
    return {
      prayer,
      label: PRAYER_LABELS[prayer],
      prayed: acc.prayed,
      missed: acc.missed,
      excused: acc.excused,
      unlogged: acc.unlogged,
      eligible,
      consistencyPercent: eligible === 0 ? null : roundOneDecimal((acc.prayed / eligible) * 100),
    }
  })

  const dailyPoints: DailyTrendPoint[] = allDisplayDates.map((date) => {
    const summary = summarizeDay(date, grouped.get(date) ?? [])
    return {
      localDate: date,
      prayed: summary.prayedCount,
      missed: summary.missedCount,
      excused: summary.excusedCount,
      unlogged: summary.unloggedCount,
      eligible: summary.eligibleCount,
      completionPercent: summary.completionPercent,
      isToday: date === today,
    }
  })

  return {
    startDate,
    endDate: effectiveChartEnd,
    elapsedDayCount: elapsedDates.length,
    totalPrayed,
    totalMissed,
    totalExcused,
    totalUnlogged,
    totalEligible,
    totalLogged,
    totalSlots,
    consistencyPercent,
    loggingCoveragePercent,
    perPrayer,
    dailyPoints,
  }
}

/**
 * Computes personal current and longest streaks following PRAYER_LOGIC.md:
 * - Consecutive fully completed eligible days extend the streak.
 * - Fully excused days (all 5 excused) are neutral: neither extend nor break.
 * - Any unlogged or missed eligible day breaks the streak.
 * - Today incomplete does NOT break an active streak until the local day closes.
 */
export function computeStreaks(
  logs: readonly PrayerLogRecord[],
  today: LocalDate,
): StreakSummary {
  if (logs.length === 0) {
    return { currentStreak: 0, longestStreak: 0, todayCompleted: false, todayExcused: false }
  }

  const summaries = buildDaySummariesMap(logs)
  const validDates = Array.from(summaries.keys())
    .filter((d) => compareLocalDates(d, today) <= 0)
    .sort(compareLocalDates)

  if (validDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, todayCompleted: false, todayExcused: false }
  }

  const earliestDate = validDates[0]!
  const todaySummary = summaries.get(today) ?? summarizeDay(today, [])

  // 1. Current streak (walk backwards from today or yesterday)
  let currentStreak = 0
  let cursor = todaySummary.isFullyCompleted ? today : getPreviousDay(today)

  if (todaySummary.isFullyCompleted) {
    currentStreak = 1
    cursor = getPreviousDay(today)
  }

  while (compareLocalDates(cursor, earliestDate) >= 0) {
    const day = summaries.get(cursor)
    if (!day) {
      // Unlogged eligible day breaks the streak
      break
    }
    if (day.isFullyCompleted) {
      currentStreak += 1
      cursor = addDays(cursor, -1)
    } else if (day.isFullyExcused) {
      // Neutral: neither extends nor breaks
      cursor = addDays(cursor, -1)
    } else {
      break
    }
  }

  // 2. Longest streak (walk forward across every calendar day from earliestDate to today)
  let longestStreak = 0
  let running = 0
  let walk = earliestDate

  while (compareLocalDates(walk, today) <= 0) {
    const day = summaries.get(walk)
    if (day?.isFullyCompleted) {
      running += 1
      if (running > longestStreak) longestStreak = running
    } else if (day?.isFullyExcused) {
      // Neutral: preserve running streak without extending
    } else if (walk === today) {
      // Today incomplete does not break an active streak
    } else {
      running = 0
    }
    walk = addDays(walk, 1)
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    todayCompleted: todaySummary.isFullyCompleted,
    todayExcused: todaySummary.isFullyExcused,
  }
}

export function formatRatioDisplay(prayed: number, eligible: number): string {
  if (eligible <= 0) return 'N/A'
  return `${prayed} / ${eligible}`
}

export function formatPercentDisplay(percent: number | null): string {
  if (percent === null) return 'N/A'
  return `${percent}%`
}

