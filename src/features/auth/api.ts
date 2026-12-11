import type { OnboardingInput } from '@/features/auth/schemas'
import type {
  PrivacySettings,
  ProfileData,
  RegistrationMode,
  UserSettingsData,
} from '@/features/auth/types'
import { clearSensitiveCaches } from '@/lib/query-client'
import { getSupabaseClient } from '@/lib/supabase'

const AVATAR_SIGNED_URL_TTL_SECONDS = 300
const MAX_AVATAR_BYTES = 2 * 1024 * 1024
const ALLOWED_AVATAR_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export async function getRegistrationMode(): Promise<RegistrationMode> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_registration_mode')
  if (error || !data) return 'open'
  return data as RegistrationMode
}

export interface RegistrationMetadata {
  fullName: string
  city: string
  cityLat: number | null
  cityLng: number | null
  timezone: string
  calculationMethod: UserSettingsData['calculation_method']
  madhab: UserSettingsData['madhab']
  acceptedTerms: boolean
}

export async function signInWithEmail(email: string, password: string) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signUpWithEmail(
  email: string,
  password: string,
  metadata?: RegistrationMetadata,
) {
  const supabase = getSupabaseClient()
  const emailRedirectTo = `${window.location.origin}/auth/callback`
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: metadata
        ? {
            full_name: metadata.fullName,
            city: metadata.city,
            city_lat: metadata.cityLat,
            city_lng: metadata.cityLng,
            timezone: metadata.timezone,
            calculation_method: metadata.calculationMethod,
            madhab: metadata.madhab,
            accepted_terms: metadata.acceptedTerms,
          }
        : undefined,
    },
  })
  if (error) throw error
  return data
}

export async function registerAndActivateAccount(input?: Partial<RegistrationMetadata>) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('register_and_activate_account', {
    p_display_name: input?.fullName ?? undefined,
    p_timezone: input?.timezone ?? undefined,
    p_city: input?.city ?? undefined,
    p_city_lat: input?.cityLat ?? undefined,
    p_city_lng: input?.cityLng ?? undefined,
    p_calculation_method: input?.calculationMethod ?? undefined,
    p_madhab: input?.madhab ?? undefined,
    p_terms_accepted: input?.acceptedTerms ?? undefined,
  })
  if (error) throw error
  return data as unknown as { status: string; username: string | null; already_active: boolean }
}

export async function resendVerificationEmail(email: string) {
  const supabase = getSupabaseClient()
  const emailRedirectTo = `${window.location.origin}/auth/callback`
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo },
  })
  if (error) throw error
}

export async function signInWithGoogle() {
  const supabase = getSupabaseClient()
  const redirectTo = `${window.location.origin}/auth/callback`
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  })
  if (error) throw error
  return data
}

export async function requestPasswordReset(email: string) {
  const supabase = getSupabaseClient()
  const redirectTo = `${window.location.origin}/reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  if (error) throw error
}

export async function updatePassword(newPassword: string) {
  const supabase = getSupabaseClient()
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

/**
 * Authenticated password change with current-password reauthentication.
 */
export async function changeMyPassword(currentPassword: string, newPassword: string) {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) throw new Error('not_authenticated')

  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  })
  if (reauthError) {
    throw new Error('Current password is incorrect.')
  }

  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
  if (updateError) throw updateError
}

export async function redeemRegistrationInvite(token: string) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('redeem_registration_invite', { p_token: token })
  if (error) throw error
  const payload = data as { ok?: boolean; error?: string; status?: string } | null
  if (payload && payload.ok === false) {
    throw new Error(payload.error ?? 'invite_invalid')
  }
  return payload
}

export async function joinOpenRegistration() {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('join_open_registration')
  if (error) throw error
  return data
}

export async function completeOnboarding(input: OnboardingInput) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('complete_onboarding', {
    p_username: input.username,
    p_display_name: input.displayName,
    p_timezone: input.timezone,
    p_city: input.city,
    p_city_lat: input.cityLat ?? undefined,
    p_city_lng: input.cityLng ?? undefined,
    p_calculation_method: input.calculationMethod,
    p_madhab: input.madhab,
  })
  if (error) throw error
  return data
}

export async function fetchMyProfile(): Promise<ProfileData> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, username, display_name, avatar_path, onboarding_completed_at')
    .eq('user_id', user.id)
    .single()
  if (error) throw error
  return data as ProfileData
}

export async function fetchMySettings(): Promise<UserSettingsData> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  const { data, error } = await supabase
    .from('user_settings')
    .select('user_id, timezone, city, city_lat, city_lng, calculation_method, madhab, theme')
    .eq('user_id', user.id)
    .single()
  if (error) throw error
  return data as UserSettingsData
}

export async function fetchMyPrivacy(): Promise<PrivacySettings> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  const { data, error } = await supabase
    .from('privacy_settings')
    .select(
      'directory_visible, share_daily_count, share_prayer_indicators, share_weekly_summary, share_monthly_summary, share_current_streak, updated_at',
    )
    .eq('user_id', user.id)
    .single()
  if (error) throw error
  return data as PrivacySettings
}

export async function updateMyDisplayName(displayName: string): Promise<void> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayName.trim() })
    .eq('user_id', user.id)
  if (error) throw error
}

export async function updateMyUsername(username: string): Promise<string> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('set_my_username', { p_username: username })
  if (error) throw error
  return data as string
}

export async function updateMySettings(
  patch: Partial<Omit<UserSettingsData, 'user_id'>>,
): Promise<void> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  const { error } = await supabase.from('user_settings').update(patch).eq('user_id', user.id)
  if (error) throw error
}

export async function updateMyPrivacy(settings: PrivacySettings): Promise<PrivacySettings> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('set_my_privacy', {
    p_directory_visible: settings.directory_visible,
    p_share_daily_count: settings.share_daily_count,
    p_share_prayer_indicators: settings.share_prayer_indicators,
    p_share_weekly_summary: settings.share_weekly_summary,
    p_share_monthly_summary: settings.share_monthly_summary,
    p_share_current_streak: settings.share_current_streak,
  })
  if (error) throw error
  clearSensitiveCaches()
  return data as unknown as PrivacySettings
}

/**
 * Re-encodes an uploaded image through an HTML canvas to WebP (max 512x512),
 * stripping EXIF/GPS metadata before uploading to the private avatars bucket.
 */
async function stripMetadataAndEncodeWebp(file: File): Promise<Blob> {
  if (!ALLOWED_AVATAR_MIMES.has(file.type)) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.')
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Avatar image must be 2 MB or smaller.')
  }

  const bitmap = await createImageBitmap(file)
  const maxDim = 512
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('Unable to process image in this browser.')
  }
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode avatar image.'))
          return
        }
        resolve(blob)
      },
      'image/webp',
      0.85,
    )
  })
}

export async function uploadMyAvatar(file: File): Promise<string> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  const cleanBlob = await stripMetadataAndEncodeWebp(file)
  const objectPath = `${user.id}/avatar.webp`

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(objectPath, cleanBlob, {
      contentType: 'image/webp',
      upsert: true,
    })
  if (uploadError) throw uploadError

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_path: objectPath })
    .eq('user_id', user.id)
  if (profileError) throw profileError

  return objectPath
}

export async function removeMyAvatar(currentPath: string | null): Promise<void> {
  const supabase = getSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('not_authenticated')

  if (currentPath) {
    await supabase.storage.from('avatars').remove([currentPath])
  }
  const { error } = await supabase
    .from('profiles')
    .update({ avatar_path: null })
    .eq('user_id', user.id)
  if (error) throw error
}

export async function getSignedAvatarUrl(avatarPath: string | null): Promise<string | null> {
  if (!avatarPath) return null
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.storage
    .from('avatars')
    .createSignedUrl(avatarPath, AVATAR_SIGNED_URL_TTL_SECONDS)
  if (error || !data?.signedUrl) return null
  return data.signedUrl
}

