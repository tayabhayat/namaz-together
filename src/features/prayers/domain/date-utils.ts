/**
 * Local calendar date and explicit IANA timezone utilities (P14).
 *
 * Invariants:
 * - Never use Date.prototype.toISOString().slice(0, 10) for local prayer dates.
 * - Calendar arithmetic operates purely on nominal (year, month, day) tuples so DST transitions
 *   never skip or duplicate a calendar day.
 * - Default timezone is 'Asia/Karachi', always respecting the user's configured IANA timezone.
 */

export type LocalDate = string // YYYY-MM-DD

export const DEFAULT_TIMEZONE = 'Asia/Karachi'

const LOCAL_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/

export function isValidTimeZone(timeZone: string | null | undefined): boolean {
  if (!timeZone || typeof timeZone !== 'string') return false
  try {
    Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

export function resolveTimeZone(timeZone: string | null | undefined): string {
  return isValidTimeZone(timeZone) ? (timeZone as string) : DEFAULT_TIMEZONE
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function getDaysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) {
    throw new RangeError(`Invalid month: ${month}`)
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function isValidLocalDate(value: string): value is LocalDate {
  const match = LOCAL_DATE_REGEX.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) return false
  const maxDay = getDaysInMonth(year, month)
  return day >= 1 && day <= maxDay
}

export function parseLocalDate(localDate: LocalDate): {
  year: number
  month: number
  day: number
} {
  if (!isValidLocalDate(localDate)) {
    throw new RangeError(`Invalid LocalDate: ${localDate}`)
  }
  const [y, m, d] = localDate.split('-').map(Number)
  return { year: y!, month: m!, day: d! }
}

export function formatLocalDate(year: number, month: number, day: number): LocalDate {
  const yyyy = String(year).padStart(4, '0')
  const mm = String(month).padStart(2, '0')
  const dd = String(day).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/**
 * Returns the local calendar date (YYYY-MM-DD) for a given instant in an explicit IANA timezone.
 */
export function getLocalDateInTimeZone(
  instant: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): LocalDate {
  const safeTz = resolveTimeZone(timeZone)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

/**
 * Returns the current local hour (0–23) in the user's explicit IANA timezone.
 */
export function getLocalHourInTimeZone(
  instant: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): number {
  const safeTz = resolveTimeZone(timeZone)
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(instant)
  const parsed = Number.parseInt(hourStr, 10)
  return Number.isNaN(parsed) ? 12 : parsed % 24
}

export function getTimeOfDayGreeting(
  instant: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const hour = getLocalHourInTimeZone(instant, timeZone)
  if (hour >= 4 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/**
 * Pure calendar day offset (safe across DST transitions, leap years, and month/year rollovers).
 */
export function addDays(localDate: LocalDate, deltaDays: number): LocalDate {
  const { year, month, day } = parseLocalDate(localDate)
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays))
  return formatLocalDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate())
}

export function getPreviousDay(localDate: LocalDate): LocalDate {
  return addDays(localDate, -1)
}

export function getNextDay(localDate: LocalDate): LocalDate {
  return addDays(localDate, 1)
}

export function diffDays(start: LocalDate, end: LocalDate): number {
  const s = parseLocalDate(start)
  const e = parseLocalDate(end)
  const msStart = Date.UTC(s.year, s.month - 1, s.day)
  const msEnd = Date.UTC(e.year, e.month - 1, e.day)
  return Math.round((msEnd - msStart) / 86_400_000)
}

export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}

export function isFutureLocalDate(localDate: LocalDate, today: LocalDate): boolean {
  return compareLocalDates(localDate, today) > 0
}

export function enumerateDates(start: LocalDate, end: LocalDate): LocalDate[] {
  if (compareLocalDates(start, end) > 0) return []
  const total = diffDays(start, end)
  const result: LocalDate[] = []
  for (let i = 0; i <= total; i++) {
    result.push(addDays(start, i))
  }
  return result
}

export function getDayOfWeek(localDate: LocalDate): number {
  const { year, month, day } = parseLocalDate(localDate)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() // 0 = Sun ... 6 = Sat
}

export function getMonthRange(
  year: number,
  month: number,
): { start: LocalDate; end: LocalDate; daysInMonth: number } {
  const daysInMonth = getDaysInMonth(year, month)
  return {
    start: formatLocalDate(year, month, 1),
    end: formatLocalDate(year, month, daysInMonth),
    daysInMonth,
  }
}

export function shiftMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + deltaMonths
  const nextYear = Math.floor(total / 12)
  const nextMonth = ((total % 12) + 12) % 12 + 1
  return { year: nextYear, month: nextMonth }
}

/**
 * Generates Sunday-first calendar grid cells (35 or 42 cells) for a given month.
 */
export function getCalendarGridDates(
  year: number,
  month: number,
): { date: LocalDate; inMonth: boolean }[] {
  const { start, daysInMonth } = getMonthRange(year, month)
  const leadingOffset = getDayOfWeek(start)
  const totalCells = leadingOffset + daysInMonth > 35 ? 42 : 35
  const gridStart = addDays(start, -leadingOffset)

  const cells: { date: LocalDate; inMonth: boolean }[] = []
  for (let i = 0; i < totalCells; i++) {
    const date = addDays(gridStart, i)
    const parsed = parseLocalDate(date)
    cells.push({
      date,
      inMonth: parsed.year === year && parsed.month === month,
    })
  }
  return cells
}

/**
 * Inclusive rolling date range ending on `anchorDate` (clamped to <= 366 days).
 */
export function getRollingRange(
  anchorDate: LocalDate,
  totalDays: number,
): { start: LocalDate; end: LocalDate } {
  const clamped = Math.min(Math.max(1, totalDays), 366)
  return {
    start: addDays(anchorDate, -(clamped - 1)),
    end: anchorDate,
  }
}

/**
 * Monday-to-Sunday week range containing `localDate`.
 */
export function getWeekRangeContaining(localDate: LocalDate): { start: LocalDate; end: LocalDate } {
  const dow = getDayOfWeek(localDate) // 0=Sun..6=Sat
  const offsetFromMonday = dow === 0 ? 6 : dow - 1
  const start = addDays(localDate, -offsetFromMonday)
  return { start, end: addDays(start, 6) }
}

export function getYearRange(year: number): { start: LocalDate; end: LocalDate } {
  return {
    start: formatLocalDate(year, 1, 1),
    end: formatLocalDate(year, 12, 31),
  }
}

/**
 * Formats a nominal LocalDate safely without shifting days in the browser's local timezone.
 */
export function formatHumanDate(
  localDate: LocalDate,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  },
): string {
  const { year, month, day } = parseLocalDate(localDate)
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(utcNoon)
}

export function formatMonthHeading(year: number, month: number): string {
  const utcNoon = new Date(Date.UTC(year, month - 1, 15, 12, 0, 0))
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcNoon)
}

