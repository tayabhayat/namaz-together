import { describe, expect, it } from 'vitest'
import {
  APPROVED_DEFAULTS,
  onboardingSchema,
  registerSchema,
  usernameSchema,
} from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'
import { sanitizeRedirectPath } from '@/lib/safe-redirect'

describe('Phase 2 Auth & Redirect Utilities', () => {
  it('blocks open redirects and normalizes safe internal paths', () => {
    expect(sanitizeRedirectPath('/settings/privacy')).toBe('/settings/privacy')
    expect(sanitizeRedirectPath('/settings?tab=profile')).toBe('/settings?tab=profile')
    expect(sanitizeRedirectPath('//evil.com')).toBe('/')
    expect(sanitizeRedirectPath('https://evil.com/phish')).toBe('/')
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/')
    expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/')
    expect(sanitizeRedirectPath(null)).toBe('/')
  })

  it('normalizes usernames to lowercase and rejects reserved or invalid values', () => {
    expect(usernameSchema.parse('  Ahmad_Lahore  ')).toBe('ahmad_lahore')
    expect(usernameSchema.safeParse('ab').success).toBe(false)
    expect(usernameSchema.safeParse('admin').success).toBe(false)
    expect(usernameSchema.safeParse('has space').success).toBe(false)
    expect(usernameSchema.safeParse('bad-dash').success).toBe(false)
  })

  it('validates onboarding with approved Lahore/Karachi/Hanafi defaults', () => {
    const res = onboardingSchema.safeParse({
      username: 'Bilal_99',
      displayName: 'Bilal Ahmed',
      city: APPROVED_DEFAULTS.city,
      cityLat: APPROVED_DEFAULTS.cityLat,
      cityLng: APPROVED_DEFAULTS.cityLng,
      timezone: APPROVED_DEFAULTS.timezone,
      calculationMethod: APPROVED_DEFAULTS.calculationMethod,
      madhab: APPROVED_DEFAULTS.madhab,
    })
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.username).toBe('bilal_99')
      expect(res.data.timezone).toBe('Asia/Karachi')
      expect(res.data.calculationMethod).toBe('Karachi')
      expect(res.data.madhab).toBe('Hanafi')
    }
  })

  it('validates simplified open registration form and requires terms acceptance', () => {
    const missingTerms = registerSchema.safeParse({
      fullName: 'Ayesha Siddiqui',
      email: 'member@example.com',
      password: 'Password123!',
      city: APPROVED_DEFAULTS.city,
      cityLat: APPROVED_DEFAULTS.cityLat,
      cityLng: APPROVED_DEFAULTS.cityLng,
      timezone: APPROVED_DEFAULTS.timezone,
      calculationMethod: APPROVED_DEFAULTS.calculationMethod,
      madhab: APPROVED_DEFAULTS.madhab,
      acceptTerms: false,
    })
    expect(missingTerms.success).toBe(false)

    const valid = registerSchema.safeParse({
      fullName: 'Ayesha Siddiqui',
      email: 'member@example.com',
      password: 'Password123!',
      city: APPROVED_DEFAULTS.city,
      cityLat: APPROVED_DEFAULTS.cityLat,
      cityLng: APPROVED_DEFAULTS.cityLng,
      timezone: APPROVED_DEFAULTS.timezone,
      calculationMethod: APPROVED_DEFAULTS.calculationMethod,
      madhab: APPROVED_DEFAULTS.madhab,
      acceptTerms: true,
    })
    expect(valid.success).toBe(true)
  })

  it('maps Postgres/RPC error codes to safe non-leaky UI messages', () => {
    expect(toSafeErrorMessage(new Error('invite_invalid'))).toContain('invalid, expired')
    expect(toSafeErrorMessage(new Error('username_taken'))).toContain('already taken')
    expect(toSafeErrorMessage(new Error('rate_limited'))).toContain('Too many attempts')
    expect(toSafeErrorMessage(new Error('raw SQL detail: relation "public.secret"'))).toBe(
      'Something went wrong. Please try again.',
    )
  })
})

