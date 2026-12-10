import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
} from 'adhan'
import {
  addDays,
  parseLocalDate,
  resolveTimeZone,
  type LocalDate,
} from '@/features/prayers/domain/date-utils'
import type { PrayerName } from '@/features/prayers/domain/prayer-analytics'

export type CalculationMethodName =
  | 'Karachi'
  | 'MuslimWorldLeague'
  | 'Egyptian'
  | 'UmmAlQura'
  | 'NorthAmerica'
  | 'Dubai'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Tehran'
  | 'Turkey'

export type MadhabName = 'Hanafi' | 'Shafi'

export interface CityPreset {
  label: string
  lat: number
  lng: number
  timezone: string
  defaultMethod: CalculationMethodName
  defaultMadhab: MadhabName
}

export const CITY_PRESETS: readonly CityPreset[] = [
  {
    label: 'Lahore, Pakistan',
    lat: 31.5204,
    lng: 74.3587,
    timezone: 'Asia/Karachi',
    defaultMethod: 'Karachi',
    defaultMadhab: 'Hanafi',
  },
  {
    label: 'Karachi, Pakistan',
    lat: 24.8607,
    lng: 67.0011,
    timezone: 'Asia/Karachi',
    defaultMethod: 'Karachi',
    defaultMadhab: 'Hanafi',
  },
  {
    label: 'Islamabad, Pakistan',
    lat: 33.6844,
    lng: 73.0479,
    timezone: 'Asia/Karachi',
    defaultMethod: 'Karachi',
    defaultMadhab: 'Hanafi',
  },
  {
    label: 'Rawalpindi, Pakistan',
    lat: 33.5651,
    lng: 73.0169,
    timezone: 'Asia/Karachi',
    defaultMethod: 'Karachi',
    defaultMadhab: 'Hanafi',
  },
  {
    label: 'Dubai, UAE',
    lat: 25.2048,
    lng: 55.2708,
    timezone: 'Asia/Dubai',
    defaultMethod: 'Dubai',
    defaultMadhab: 'Shafi',
  },
  {
    label: 'Riyadh, Saudi Arabia',
    lat: 24.7136,
    lng: 46.6753,
    timezone: 'Asia/Riyadh',
    defaultMethod: 'UmmAlQura',
    defaultMadhab: 'Shafi',
  },
  {
    label: 'Makkah, Saudi Arabia',
    lat: 21.4225,
    lng: 39.8262,
    timezone: 'Asia/Riyadh',
    defaultMethod: 'UmmAlQura',
    defaultMadhab: 'Shafi',
  },
  {
    label: 'London, UK',
    lat: 51.5072,
    lng: -0.1276,
    timezone: 'Europe/London',
    defaultMethod: 'MuslimWorldLeague',
    defaultMadhab: 'Hanafi',
  },
  {
    label: 'New York, USA',
    lat: 40.7128,
    lng: -74.006,
    timezone: 'America/New_York',
    defaultMethod: 'NorthAmerica',
    defaultMadhab: 'Hanafi',
  },
  {
    label: 'Toronto, Canada',
    lat: 43.6532,
    lng: -79.3832,
    timezone: 'America/Toronto',
    defaultMethod: 'NorthAmerica',
    defaultMadhab: 'Hanafi',
  },
  {
    label: 'Sydney, Australia',
    lat: -33.8688,
    lng: 151.2093,
    timezone: 'Australia/Sydney',
    defaultMethod: 'MuslimWorldLeague',
    defaultMadhab: 'Shafi',
  },
]

export interface CalculatedPrayerSchedule {
  localDate: LocalDate
  timezone: string
  method: CalculationMethodName
  madhab: MadhabName
  fajr: Date
  sunrise: Date
  dhuhr: Date
  asr: Date
  maghrib: Date
  isha: Date
}

export interface NextPrayerInfo {
  prayer: PrayerName
  startsAt: Date
  isTomorrow: boolean
  remainingMs: number
  formattedCountdown: string
}

function resolveCalculationParams(
  method: CalculationMethodName,
  madhab: MadhabName,
  coordinates: Coordinates,
): CalculationParameters {
  let params: CalculationParameters
  switch (method) {
    case 'Karachi':
      params = CalculationMethod.Karachi()
      break
    case 'MuslimWorldLeague':
      params = CalculationMethod.MuslimWorldLeague()
      break
    case 'Egyptian':
      params = CalculationMethod.Egyptian()
      break
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura()
      break
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica()
      break
    case 'Dubai':
      params = CalculationMethod.Dubai()
      break
    case 'Kuwait':
      params = CalculationMethod.Kuwait()
      break
    case 'Qatar':
      params = CalculationMethod.Qatar()
      break
    case 'Singapore':
      params = CalculationMethod.Singapore()
      break
    case 'Tehran':
      params = CalculationMethod.Tehran()
      break
    case 'Turkey':
      params = CalculationMethod.Turkey()
      break
    default:
      params = CalculationMethod.Karachi()
  }

  params.madhab = madhab === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates)
  return params
}

export function isValidCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

/**
 * Calculates local prayer times for a nominal local calendar date using Adhan JS.
 * Returns null if coordinates are invalid or missing.
 */
export function calculatePrayerSchedule(input: {
  localDate: LocalDate
  lat: number | null | undefined
  lng: number | null | undefined
  timezone: string
  method: CalculationMethodName
  madhab: MadhabName
}): CalculatedPrayerSchedule | null {
  if (!isValidCoordinates(input.lat, input.lng)) {
    return null
  }

  const safeTz = resolveTimeZone(input.timezone)
  const { year, month, day } = parseLocalDate(input.localDate)
  const coords = new Coordinates(input.lat as number, input.lng as number)
  const params = resolveCalculationParams(input.method, input.madhab, coords)

  // Construct nominal date using local constructor for Adhan JS (Adhan reads getFullYear/getMonth/getDate)
  const nominalDate = new Date(year, month - 1, day)
  const pt = new PrayerTimes(coords, nominalDate, params)

  return {
    localDate: input.localDate,
    timezone: safeTz,
    method: input.method,
    madhab: input.madhab,
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  }
}

export function formatTimeInTimeZone(date: Date, timeZone: string): string {
  const safeTz = resolveTimeZone(timeZone)
  return new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

export function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':')
}

export function getNextUpcomingPrayer(input: {
  now: Date
  todaySchedule: CalculatedPrayerSchedule
  tomorrowSchedule: CalculatedPrayerSchedule | null
}): NextPrayerInfo | null {
  const { now, todaySchedule, tomorrowSchedule } = input
  const ordered: { prayer: PrayerName; startsAt: Date }[] = [
    { prayer: 'fajr', startsAt: todaySchedule.fajr },
    { prayer: 'dhuhr', startsAt: todaySchedule.dhuhr },
    { prayer: 'asr', startsAt: todaySchedule.asr },
    { prayer: 'maghrib', startsAt: todaySchedule.maghrib },
    { prayer: 'isha', startsAt: todaySchedule.isha },
  ]

  for (const item of ordered) {
    if (item.startsAt.getTime() > now.getTime()) {
      const remainingMs = item.startsAt.getTime() - now.getTime()
      return {
        prayer: item.prayer,
        startsAt: item.startsAt,
        isTomorrow: false,
        remainingMs,
        formattedCountdown: formatCountdownMs(remainingMs),
      }
    }
  }

  if (tomorrowSchedule) {
    const remainingMs = Math.max(0, tomorrowSchedule.fajr.getTime() - now.getTime())
    return {
      prayer: 'fajr',
      startsAt: tomorrowSchedule.fajr,
      isTomorrow: true,
      remainingMs,
      formattedCountdown: formatCountdownMs(remainingMs),
    }
  }

  return null
}

export function getTomorrowSchedule(
  todaySchedule: CalculatedPrayerSchedule,
  lat: number,
  lng: number,
): CalculatedPrayerSchedule | null {
  return calculatePrayerSchedule({
    localDate: addDays(todaySchedule.localDate, 1),
    lat,
    lng,
    timezone: todaySchedule.timezone,
    method: todaySchedule.method,
    madhab: todaySchedule.madhab,
  })
}

