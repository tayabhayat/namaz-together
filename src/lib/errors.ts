const SAFE_ERROR_MESSAGES: Record<string, string> = {
  invite_invalid: 'That invitation code is invalid, expired, or already used.',
  invite_required: 'Registration is invite-only right now. Enter a valid invitation code.',
  rate_limited: 'Too many attempts. Wait a moment and try again.',
  email_not_verified:
    'Verify your email address using the link sent to your inbox to use community or sensitive account features.',
  terms_acceptance_required: 'Accept the Terms of Use and Privacy Policy to continue.',
  invalid_city: 'Enter a city name of 120 characters or fewer.',
  invalid_coordinates: 'Enter valid city coordinates.',
  username_taken: 'That username is already taken. Choose another one.',
  invalid_username:
    'Use 3–30 lowercase letters, numbers, or underscores, and avoid reserved words.',
  invalid_display_name: 'Display name must be 1–80 characters.',
  invalid_timezone: 'Choose a valid IANA timezone.',
  account_not_allowed: 'Your account cannot perform this action right now.',
  forbidden: "You don't have permission to do that.",
  not_authenticated: 'Sign in to continue.',
  future_date_not_allowed: "You can't log prayers for a future date.",
  prayer_not_started_yet:
    "That prayer window hasn't started yet for your configured city and timezone.",
  invalid_date_range: 'Choose a valid date range.',
  date_range_too_large: 'Choose a date range of 366 days or fewer.',
  invalid_prayer_input: "Couldn't save that prayer entry. Try again.",
  member_not_found: 'This member could not be found or is unavailable.',
  owner_must_transfer_before_leaving:
    'Transfer circle ownership to another member before leaving, or delete the circle.',
  owned_circles_require_disposition:
    'You own one or more shared circles. Transfer ownership or choose to delete them before deleting your account.',
  invalid_circle_name: 'Circle name must be 2–80 characters.',
  invalid_circle_description: 'Circle description must be 300 characters or fewer.',
  invalid_report_reason: 'Write at least 10 characters explaining the issue.',
  invalid_challenge_title: 'Challenge title must be 3–100 characters.',
  challenge_not_found: 'That challenge could not be found.',
  qaza_not_found: 'That Qaza record could not be found.',
  cannot_suspend_self: "Administrators can't suspend their own account.",
  'Current password is incorrect.': 'Current password is incorrect.',
}

/**
 * Normalizes Supabase/Postgres errors into safe, user-facing messages
 * without exposing raw SQL, schema names, or stack traces.
 */
export function toSafeErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback

  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === 'object' && 'message' in error && typeof error.message === 'string'
          ? error.message
          : ''

  for (const [code, safeText] of Object.entries(SAFE_ERROR_MESSAGES)) {
    if (message.includes(code)) {
      return safeText
    }
  }

  // Normalize generic Supabase Auth errors to avoid account enumeration
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirm your email address before signing in.'
  }
  if (lower.includes('user already registered')) {
    return "Couldn't create an account with those details. Try signing in instead."
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 8 characters.'
  }

  return fallback
}
