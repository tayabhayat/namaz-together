const SAFE_ERROR_MESSAGES: Record<string, string> = {
  invite_invalid: 'This invitation code is invalid, expired, or has already been used.',
  invite_required: 'Registration is currently invite-only. Please enter a valid invitation code.',
  rate_limited: 'Too many attempts. Please wait before trying again.',
  email_not_verified:
    'Verify your email address using the link sent to your inbox to use community or sensitive account features.',
  terms_acceptance_required: 'Please accept the Terms of Use and Privacy Policy to continue.',
  invalid_city: 'Please enter a valid city name (120 characters or fewer).',
  invalid_coordinates: 'Please enter valid city coordinates.',
  username_taken: 'That username is already taken. Please choose another.',
  invalid_username:
    'Username must be 3–30 lowercase letters, numbers, or underscores, and not a reserved word.',
  invalid_display_name: 'Display name must be between 1 and 80 characters.',
  invalid_timezone: 'Please select a valid IANA timezone.',
  account_not_allowed: 'Your account is not eligible for this action.',
  forbidden: 'You do not have permission to perform this action.',
  not_authenticated: 'Please sign in to continue.',
  future_date_not_allowed: 'You cannot record prayers for a future date.',
  prayer_not_started_yet:
    'This prayer window has not started yet for your configured location and timezone.',
  invalid_date_range: 'The selected date range is invalid.',
  date_range_too_large: 'Please select a date range of 366 days or fewer.',
  invalid_prayer_input: 'Invalid prayer entry. Please try again.',
  member_not_found: 'This member could not be found or is unavailable.',
  owner_must_transfer_before_leaving:
    'Transfer circle ownership to another member before leaving, or delete the circle.',
  owned_circles_require_disposition:
    'You own one or more shared circles. Transfer ownership or confirm deleting owned circles to continue.',
  invalid_circle_name: 'Circle name must be between 2 and 80 characters.',
  invalid_circle_description: 'Circle description must be 300 characters or fewer.',
  invalid_report_reason: 'Please provide at least 10 characters explaining the concern.',
  invalid_challenge_title: 'Challenge title must be between 3 and 100 characters.',
  challenge_not_found: 'This challenge could not be found.',
  qaza_not_found: 'This Qaza record could not be found.',
  cannot_suspend_self: 'Administrators cannot suspend their own account.',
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
    return 'Please verify your email address before signing in.'
  }
  if (lower.includes('user already registered')) {
    return 'Unable to complete registration with these details. Try signing in or resetting your password.'
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 8 characters long.'
  }

  return fallback
}

