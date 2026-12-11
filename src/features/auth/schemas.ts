import { z } from 'zod'

export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'support',
  'help',
  'system',
  'namaz',
  'namaztogether',
  'moderator',
  'mod',
  'staff',
  'official',
  'api',
  'auth',
  'login',
  'register',
  'invite',
  'onboarding',
  'settings',
  'privacy',
  'terms',
  'dashboard',
  'community',
  'circles',
  'challenges',
  'qaza',
  'analytics',
  'calendar',
  'notifications',
  'unauthorized',
  'suspended',
])

export const CALCULATION_METHODS = [
  'Karachi',
  'MuslimWorldLeague',
  'Egyptian',
  'UmmAlQura',
  'NorthAmerica',
  'Dubai',
  'Kuwait',
  'Qatar',
  'Singapore',
  'Tehran',
  'Turkey',
] as const

export const MADHABS = ['Hanafi', 'Shafi'] as const

export const APPROVED_DEFAULTS = {
  city: 'Lahore, Pakistan',
  cityLat: 31.5204,
  cityLng: 74.3587,
  timezone: 'Asia/Karachi',
  calculationMethod: 'Karachi' as const,
  madhab: 'Hanafi' as const,
}

export const usernameSchema = z
  .string()
  .trim()
  .transform((val) => val.toLowerCase())
  .pipe(
    z
      .string()
      .min(3, 'Username must be at least 3 characters.')
      .max(30, 'Username must be at most 30 characters.')
      .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers, and underscores only.')
      .refine((val) => !RESERVED_USERNAMES.has(val), 'This username is reserved.'),
  )

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Display name is required.')
  .max(80, 'Display name must be at most 80 characters.')

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export const registerSchema = z.object({
  fullName: displayNameSchema,
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
  acceptTerms: z.literal(true, {
    message: 'You must agree to the Terms of Use and Privacy Policy to create an account.',
  }),
})

export type RegisterInput = z.infer<typeof registerSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters.')
      .max(128, 'Password is too long.'),
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match.',
    path: ['confirmNewPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  })

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
})

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password is too long.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export const inviteTokenSchema = z
  .string()
  .trim()
  .min(16, 'Enter a valid invitation code.')
  .max(128, 'Invitation code is too long.')

export const onboardingSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
  city: z.string().trim().min(1, 'City is required.').max(120),
  cityLat: z.number().min(-90).max(90).nullable(),
  cityLng: z.number().min(-180).max(180).nullable(),
  timezone: z.string().trim().min(1, 'Timezone is required.'),
  calculationMethod: z.enum(CALCULATION_METHODS),
  madhab: z.enum(MADHABS),
})

export type OnboardingInput = z.infer<typeof onboardingSchema>

