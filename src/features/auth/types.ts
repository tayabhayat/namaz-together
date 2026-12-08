export type MembershipStatus =
  | 'pending_onboarding'
  | 'active'
  | 'suspended'
  | 'pending_deletion'

export type RegistrationMode = 'invite_only' | 'open'

export interface AccountState {
  user_id: string
  email_confirmed: boolean
  membership_status: MembershipStatus | null
  is_admin: boolean
  registration_mode: RegistrationMode
  has_profile: boolean
}

export interface PrivacySettings {
  directory_visible: boolean
  share_daily_count: boolean
  share_prayer_indicators: boolean
  share_weekly_summary: boolean
  share_monthly_summary: boolean
  share_current_streak: boolean
  updated_at?: string
}

export interface ProfileData {
  user_id: string
  username: string
  display_name: string
  avatar_path: string | null
  onboarding_completed_at: string | null
}

export interface UserSettingsData {
  user_id: string
  timezone: string
  city: string
  city_lat: number | null
  city_lng: number | null
  calculation_method:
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
  madhab: 'Hanafi' | 'Shafi'
  theme: 'light' | 'dark' | 'system'
}

