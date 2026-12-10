import { describe, expect, it } from 'vitest'
import {
  calculatePrayerSchedule,
  formatCountdownMs,
  formatTimeInTimeZone,
  getNextUpcomingPrayer,
  getTomorrowSchedule,
} from '@/features/prayer-times/domain/prayer-times'

describe('P26 Adhan JS Prayer Timing Engine', () => {
  it('calculates strictly ordered prayer times for Lahore (Karachi method, Hanafi Asr)', () => {
    const schedule = calculatePrayerSchedule({
      localDate: '2026-12-10',
      lat: 31.5204,
      lng: 74.3587,
      timezone: 'Asia/Karachi',
      method: 'Karachi',
      madhab: 'Hanafi',
    })

    expect(schedule).not.toBeNull()
    if (!schedule) return

    expect(schedule.fajr.getTime()).toBeLessThan(schedule.sunrise.getTime())
    expect(schedule.sunrise.getTime()).toBeLessThan(schedule.dhuhr.getTime())
    expect(schedule.dhuhr.getTime()).toBeLessThan(schedule.asr.getTime())
    expect(schedule.asr.getTime()).toBeLessThan(schedule.maghrib.getTime())
    expect(schedule.maghrib.getTime()).toBeLessThan(schedule.isha.getTime())

    // Sanity check Lahore December Fajr is around 5 AM PKT and Maghrib around 5 PM PKT
    expect(formatTimeInTimeZone(schedule.fajr, 'Asia/Karachi')).toMatch(/^05:\d{2} AM$/)
    expect(formatTimeInTimeZone(schedule.maghrib, 'Asia/Karachi')).toMatch(/^05:\d{2} PM$/)
  })

  it('computes Hanafi Asr strictly later than Shafi Asr', () => {
    const hanafi = calculatePrayerSchedule({
      localDate: '2026-06-15',
      lat: 31.5204,
      lng: 74.3587,
      timezone: 'Asia/Karachi',
      method: 'Karachi',
      madhab: 'Hanafi',
    })
    const shafi = calculatePrayerSchedule({
      localDate: '2026-06-15',
      lat: 31.5204,
      lng: 74.3587,
      timezone: 'Asia/Karachi',
      method: 'Karachi',
      madhab: 'Shafi',
    })

    expect(hanafi!.asr.getTime()).toBeGreaterThan(shafi!.asr.getTime())
  })

  it('handles different calculation methods, high latitudes, and invalid coordinates safely', () => {
    const osloSummer = calculatePrayerSchedule({
      localDate: '2026-06-21',
      lat: 59.9139,
      lng: 10.7522,
      timezone: 'Europe/Oslo',
      method: 'MuslimWorldLeague',
      madhab: 'Shafi',
    })
    expect(osloSummer).not.toBeNull()
    expect(Number.isNaN(osloSummer!.fajr.getTime())).toBe(false)

    const invalid = calculatePrayerSchedule({
      localDate: '2026-12-10',
      lat: 999,
      lng: 74,
      timezone: 'Asia/Karachi',
      method: 'Karachi',
      madhab: 'Hanafi',
    })
    expect(invalid).toBeNull()
  })

  it('computes next upcoming prayer countdown and rolls over to tomorrow Fajr after Isha', () => {
    const todaySchedule = calculatePrayerSchedule({
      localDate: '2026-12-10',
      lat: 31.5204,
      lng: 74.3587,
      timezone: 'Asia/Karachi',
      method: 'Karachi',
      madhab: 'Hanafi',
    })!
    const tomorrowSchedule = getTomorrowSchedule(todaySchedule, 31.5204, 74.3587)!

    // 10 minutes before Dhuhr
    const beforeDhuhr = new Date(todaySchedule.dhuhr.getTime() - 10 * 60_000)
    const next1 = getNextUpcomingPrayer({ now: beforeDhuhr, todaySchedule, tomorrowSchedule })
    expect(next1?.prayer).toBe('dhuhr')
    expect(next1?.isTomorrow).toBe(false)
    expect(next1?.formattedCountdown).toBe('00:10:00')

    // 30 minutes after Isha -> rolls over to tomorrow's Fajr
    const afterIsha = new Date(todaySchedule.isha.getTime() + 30 * 60_000)
    const next2 = getNextUpcomingPrayer({ now: afterIsha, todaySchedule, tomorrowSchedule })
    expect(next2?.prayer).toBe('fajr')
    expect(next2?.isTomorrow).toBe(true)
    expect(formatCountdownMs(3661_000)).toBe('01:01:01')
  })
})

