import { describe, expect, it } from 'vitest'
import {
  addDays,
  DEFAULT_TIMEZONE,
  diffDays,
  enumerateDates,
  formatHumanDate,
  getCalendarGridDates,
  getDaysInMonth,
  getLocalDateInTimeZone,
  getMonthRange,
  getNextDay,
  getPreviousDay,
  getRollingRange,
  getWeekRangeContaining,
  getYearRange,
  isFutureLocalDate,
  isLeapYear,
  isValidLocalDate,
  resolveTimeZone,
  shiftMonth,
} from '@/features/prayers/domain/date-utils'

describe('P14 Local Date & Timezone Engine', () => {
  it('computes explicit local calendar dates across midnight and timezone differences (never UTC slicing)', () => {
    // 2026-06-15 20:30:00 UTC is 2026-06-16 01:30:00 in Asia/Karachi (UTC+5)
    // and 2026-06-15 16:30:00 in America/New_York (UTC-4)
    const instant = new Date('2026-06-15T20:30:00Z')
    expect(getLocalDateInTimeZone(instant, 'Asia/Karachi')).toBe('2026-06-16')
    expect(getLocalDateInTimeZone(instant, 'America/New_York')).toBe('2026-06-15')
    expect(getLocalDateInTimeZone(instant, 'Pacific/Honolulu')).toBe('2026-06-15')
    expect(getLocalDateInTimeZone(instant, 'Pacific/Kiritimati')).toBe('2026-06-16')
  })

  it('defaults safely to Asia/Karachi when timezone is invalid or missing', () => {
    expect(resolveTimeZone(undefined)).toBe(DEFAULT_TIMEZONE)
    expect(resolveTimeZone('Invalid/Zone')).toBe(DEFAULT_TIMEZONE)
    expect(resolveTimeZone('Europe/London')).toBe('Europe/London')
  })

  it('handles leap years and Feb 29 calendar transitions accurately', () => {
    expect(isLeapYear(2024)).toBe(true)
    expect(isLeapYear(2026)).toBe(false)
    expect(isLeapYear(2028)).toBe(true)
    expect(isLeapYear(2100)).toBe(false)
    expect(isLeapYear(2000)).toBe(true)

    expect(isValidLocalDate('2028-02-29')).toBe(true)
    expect(isValidLocalDate('2026-02-29')).toBe(false)
    expect(getDaysInMonth(2028, 2)).toBe(29)
    expect(getDaysInMonth(2026, 2)).toBe(28)

    expect(getNextDay('2028-02-28')).toBe('2028-02-29')
    expect(getNextDay('2028-02-29')).toBe('2028-03-01')
    expect(getPreviousDay('2028-03-01')).toBe('2028-02-29')
    expect(getPreviousDay('2026-03-01')).toBe('2026-02-28')
  })

  it('handles DST transitions cleanly without skipping or duplicating days', () => {
    // US spring-forward DST on 2026-03-08 and fall-back on 2026-11-01
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08')
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02')
    expect(diffDays('2026-03-07', '2026-03-09')).toBe(2)

    // Verify local date right around US DST jump
    const beforeDst = new Date('2026-03-08T06:59:59Z') // 01:59:59 EST
    const afterDst = new Date('2026-03-08T07:00:01Z') // 03:00:01 EDT
    expect(getLocalDateInTimeZone(beforeDst, 'America/New_York')).toBe('2026-03-08')
    expect(getLocalDateInTimeZone(afterDst, 'America/New_York')).toBe('2026-03-08')
  })

  it('computes year rollovers, month ranges, calendar grids, week ranges, and rolling bounds', () => {
    expect(getPreviousDay('2026-01-01')).toBe('2025-12-31')
    expect(getNextDay('2026-12-31')).toBe('2027-01-01')

    expect(getMonthRange(2026, 12)).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
      daysInMonth: 31,
    })
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })

    const grid = getCalendarGridDates(2026, 12)
    expect(grid.length === 35 || grid.length === 42).toBe(true)
    expect(grid.filter((c) => c.inMonth)).toHaveLength(31)

    expect(getWeekRangeContaining('2026-12-09')).toEqual({
      start: '2026-12-07',
      end: '2026-12-13',
    })
    expect(getRollingRange('2026-12-09', 7)).toEqual({
      start: '2026-12-03',
      end: '2026-12-09',
    })
    expect(getRollingRange('2026-12-09', 500)).toEqual({
      start: addDays('2026-12-09', -365),
      end: '2026-12-09',
    })
    expect(getYearRange(2028)).toEqual({ start: '2028-01-01', end: '2028-12-31' })
    expect(enumerateDates('2026-12-07', '2026-12-09')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
    ])
    expect(isFutureLocalDate('2026-12-10', '2026-12-09')).toBe(true)
    expect(isFutureLocalDate('2026-12-09', '2026-12-09')).toBe(false)
    expect(formatHumanDate('2026-12-09', { year: 'numeric', month: 'short', day: 'numeric' })).toBe(
      'Dec 9, 2026',
    )
  })
})

