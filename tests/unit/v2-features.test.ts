import { afterEach, describe, expect, it, vi } from 'vitest'
import { evaluateUnlockedMilestoneKeys } from '@/features/motivation/milestones'
import { detectPushSupport, urlBase64ToUint8Array } from '@/features/notifications/push'
import type { PrayerLogRecord } from '@/features/prayers/domain/prayer-analytics'
import { computeStreaks } from '@/features/prayers/domain/prayer-analytics'
import type { LocalDate } from '@/features/prayers/domain/date-utils'

describe('V2 Personal Milestones & Excused-Day Neutrality', () => {
  it('returns empty array when no prayers have been prayed', () => {
    const excusedOnly: PrayerLogRecord[] = [
      {
        local_date: '2026-12-20' as LocalDate,
        prayer: 'fajr',
        status: 'excused',
        timezone_at_entry: 'Asia/Karachi',
      },
    ]
    const streaks = computeStreaks(excusedOnly, '2026-12-20' as LocalDate)
    expect(evaluateUnlockedMilestoneKeys(excusedOnly, streaks)).toEqual([])
  })

  it('unlocks first_prayer, first_completed_day, and streak_3 while keeping fully excused days neutral', () => {
    const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    const logs: PrayerLogRecord[] = []

    // Day 1 & Day 2: all 5 prayed
    for (const d of ['2026-12-17', '2026-12-18'] as LocalDate[]) {
      for (const p of prayers) {
        logs.push({ local_date: d, prayer: p, status: 'prayed', timezone_at_entry: 'Asia/Karachi' })
      }
    }
    // Day 3: all 5 excused (neutral — does not break or inflate streak)
    for (const p of prayers) {
      logs.push({
        local_date: '2026-12-19' as LocalDate,
        prayer: p,
        status: 'excused',
        timezone_at_entry: 'Asia/Karachi',
      })
    }
    // Day 4: 4 prayed + 1 excused -> full eligible day (streak reaches 3!)
    for (const p of prayers) {
      logs.push({
        local_date: '2026-12-20' as LocalDate,
        prayer: p,
        status: p === 'isha' ? 'excused' : 'prayed',
        timezone_at_entry: 'Asia/Karachi',
      })
    }

    const streaks = computeStreaks(logs, '2026-12-20' as LocalDate)
    expect(streaks.currentStreak).toBe(3)

    const unlocked = evaluateUnlockedMilestoneKeys(logs, streaks)
    expect(unlocked).toContain('first_prayer')
    expect(unlocked).toContain('first_completed_day')
    expect(unlocked).toContain('streak_3')
    expect(unlocked).not.toContain('streak_7')
  })

  it('unlocks prayers_50 and prayers_100 based strictly on prayed count', () => {
    const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    const logs: PrayerLogRecord[] = []
    for (let day = 1; day <= 20; day += 1) {
      const dateStr = `2026-11-${String(day).padStart(2, '0')}` as LocalDate
      for (const p of prayers) {
        logs.push({
          local_date: dateStr,
          prayer: p,
          status: 'prayed',
          timezone_at_entry: 'Asia/Karachi',
        })
      }
    }
    const streaks = computeStreaks(logs, '2026-11-20' as LocalDate)
    const unlocked = evaluateUnlockedMilestoneKeys(logs, streaks)
    expect(unlocked).toContain('streak_14')
    expect(unlocked).toContain('prayers_50')
    expect(unlocked).toContain('prayers_100')
  })
})

describe('V2 Web Push Helpers', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('converts base64url VAPID public keys to Uint8Array accurately', () => {
    // 4-byte sample base64url: AQIDBA -> [1, 2, 3, 4]
    const bytes = urlBase64ToUint8Array('AQIDBA')
    expect(Array.from(bytes)).toEqual([1, 2, 3, 4])
  })

  it('requires Home Screen standalone installation on iOS when VAPID key is present', () => {
    vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U')
    expect(detectPushSupport({ isIos: true, isStandalone: false })).toBe('ios_needs_homescreen')
  })

  it('reports missing_vapid cleanly when VITE_VAPID_PUBLIC_KEY is unset', () => {
    vi.stubEnv('VITE_VAPID_PUBLIC_KEY', '')
    expect(detectPushSupport({ isIos: false, isStandalone: false })).toBe('missing_vapid')
  })
})

