import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Database } from '@/types/database'

const SUPABASE_URL = process.env.LOCAL_SUPABASE_URL ?? 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = process.env.LOCAL_SUPABASE_PUBLISHABLE_KEY ?? ''
const SECRET_KEY = process.env.LOCAL_SUPABASE_SECRET_KEY ?? ''

if (!PUBLISHABLE_KEY || !SECRET_KEY) {
  throw new Error(
    'Integration tests require LOCAL_SUPABASE_PUBLISHABLE_KEY and LOCAL_SUPABASE_SECRET_KEY in process.env.',
  )
}

const adminClient = createClient<Database>(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const anonClient = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const createdUserIds: string[] = []
const runSuffix = Math.random().toString(36).slice(2, 8)

async function createTestUser(opts: {
  label: string
  emailConfirmed?: boolean
  provider?: 'email' | 'google'
}): Promise<{ id: string; email: string; password: string; client: SupabaseClient<Database> }> {
  const email = `${opts.label}_${runSuffix}@example.test`
  const password = `TestPass!_${runSuffix}_123`

  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: opts.emailConfirmed ?? true,
    app_metadata: opts.provider === 'google' ? { provider: 'google', providers: ['google'] } : undefined,
  })
  if (error || !data.user) {
    throw new Error(`Failed to create user ${opts.label}: ${error?.message}`)
  }
  createdUserIds.push(data.user.id)

  const client = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  if (opts.emailConfirmed !== false) {
    const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
    if (signInErr) throw new Error(`Sign-in failed for ${opts.label}: ${signInErr.message}`)
  }

  return { id: data.user.id, email, password, client }
}

describe('Phase 2 Multi-Account & Direct-API Security Matrix (Local Supabase)', () => {
  let adminUser: Awaited<ReturnType<typeof createTestUser>>
  let memberA: Awaited<ReturnType<typeof createTestUser>>
  let memberB: Awaited<ReturnType<typeof createTestUser>>
  let uninvitedUser: Awaited<ReturnType<typeof createTestUser>>
  let googleUninvitedUser: Awaited<ReturnType<typeof createTestUser>>
  let rateLimitUser: Awaited<ReturnType<typeof createTestUser>>

  beforeAll(async () => {
    adminUser = await createTestUser({ label: 'admin' })
    memberA = await createTestUser({ label: 'member_a' })
    memberB = await createTestUser({ label: 'member_b' })
    uninvitedUser = await createTestUser({ label: 'uninvited' })
    googleUninvitedUser = await createTestUser({ label: 'google_uninvited', provider: 'google' })
    rateLimitUser = await createTestUser({ label: 'ratelimit' })

    // Bootstrap admin role via local service-role (operator action)
    const { error: adminRoleErr } = await adminClient
      .from('admin_roles')
      .insert({ user_id: adminUser.id, role: 'super_admin' })
    if (adminRoleErr) throw adminRoleErr

    // Issue invites for Member A and Member B via admin RPC, redeem & onboard them
    const { data: invA, error: invAErr } = await adminUser.client.rpc('issue_registration_invite', {
      p_expires_in_hours: 24,
    })
    if (invAErr) throw invAErr
    const tokenA = (invA as { token: string }).token

    const { error: redAErr } = await memberA.client.rpc('redeem_registration_invite', {
      p_token: tokenA,
    })
    if (redAErr) throw redAErr

    const { error: onbAErr } = await memberA.client.rpc('complete_onboarding', {
      p_username: `member_a_${runSuffix}`,
      p_display_name: 'Member A',
    })
    if (onbAErr) throw onbAErr

    const { data: invB, error: invBErr } = await adminUser.client.rpc('issue_registration_invite', {
      p_expires_in_hours: 24,
    })
    if (invBErr) throw invBErr
    const tokenB = (invB as { token: string }).token

    const { error: redBErr } = await memberB.client.rpc('redeem_registration_invite', {
      p_token: tokenB,
    })
    if (redBErr) throw redBErr

    const { error: onbBErr } = await memberB.client.rpc('complete_onboarding', {
      p_username: `member_b_${runSuffix}`,
      p_display_name: 'Member B',
    })
    if (onbBErr) throw onbBErr
  })

  afterAll(async () => {
    // Restore default open registration mode
    await adminClient
      .from('app_settings')
      .update({ registration_mode: 'open' })
      .eq('key', 'global')

    // Clean up storage objects and synthetic test users
    for (const uid of createdUserIds) {
      await adminClient.storage.from('avatars').remove([`${uid}/avatar.webp`])
      await adminClient.auth.admin.deleteUser(uid)
    }
  })

  it('1. Anonymous user gets denied on all protected tables and RPCs', async () => {
    const tables = [
      'profiles',
      'user_settings',
      'privacy_settings',
      'memberships',
      'registration_invites',
      'admin_roles',
      'app_settings',
    ] as const

    for (const table of tables) {
      const { error } = await anonClient.from(table).select('*')
      expect(error, `anon should be denied on ${table}`).not.toBeNull()
    }

    const { data: mode, error: modeErr } = await anonClient.rpc('get_registration_mode')
    expect(modeErr).toBeNull()
    expect(mode).toBe('open')
  })

  it('2 & 6. When invite-only is enabled, uninvited users (Email & Google OAuth) have zero access and cannot bypass', async () => {
    await adminUser.client.rpc('admin_set_registration_mode', { p_mode: 'invite_only' })

    for (const u of [uninvitedUser, googleUninvitedUser]) {
      const { data: prof } = await u.client.from('profiles').select('*')
      expect(prof ?? []).toHaveLength(0)

      const { data: priv } = await u.client.from('privacy_settings').select('*')
      expect(priv ?? []).toHaveLength(0)

      const { error: skipErr } = await u.client.rpc('complete_onboarding', {
        p_username: `bypass_${runSuffix}`,
        p_display_name: 'Bypass Attempt',
      })
      expect(skipErr?.message).toContain('invite_required')

      const { error: openBypassErr } = await u.client.rpc('register_and_activate_account', {
        p_display_name: 'Bypass Attempt',
        p_terms_accepted: true,
      })
      expect(openBypassErr?.message).toContain('invite_required')
    }

    await adminUser.client.rpc('admin_set_registration_mode', { p_mode: 'open' })
  })

  it('3 & 4. Expired and reused invitations are rejected with generic invite_invalid', async () => {
    const { data: inv, error: invErr } = await adminUser.client.rpc('issue_registration_invite', {
      p_expires_in_hours: 1,
    })
    expect(invErr).toBeNull()
    const { invite_id, token } = inv as { invite_id: string; token: string }

    // Set created_at 2h ago and expires_at 1h ago so constraint (expires_at > created_at) holds
    const { error: expireErr } = await adminClient
      .from('registration_invites')
      .update({
        created_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
        expires_at: new Date(Date.now() - 3600_000).toISOString(),
      })
      .eq('id', invite_id)
    expect(expireErr).toBeNull()

    const { data: expiredRes, error: expiredRpcErr } = await uninvitedUser.client.rpc(
      'redeem_registration_invite',
      { p_token: token },
    )
    expect(expiredRpcErr).toBeNull()
    expect((expiredRes as { ok: boolean; error: string }).ok).toBe(false)
    expect((expiredRes as { ok: boolean; error: string }).error).toBe('invite_invalid')

    // Reusing an already-used invite
    const { data: freshInv } = await adminUser.client.rpc('issue_registration_invite', {
      p_expires_in_hours: 24,
    })
    const freshToken = (freshInv as { token: string }).token
    const userOnce = await createTestUser({ label: 'once_user' })
    const { data: firstRes, error: firstRedeem } = await userOnce.client.rpc(
      'redeem_registration_invite',
      { p_token: freshToken },
    )
    expect(firstRedeem).toBeNull()
    expect((firstRes as { ok: boolean }).ok).toBe(true)

    const { data: secondRes, error: secondRedeem } = await uninvitedUser.client.rpc(
      'redeem_registration_invite',
      { p_token: freshToken },
    )
    expect(secondRedeem).toBeNull()
    expect((secondRes as { ok: boolean; error: string }).ok).toBe(false)
    expect((secondRes as { ok: boolean; error: string }).error).toBe('invite_invalid')
  })

  it('5. Concurrent redemption of one invite token by 10 users creates exactly 1 membership', async () => {
    const { data: raceInv, error: invErr } = await adminUser.client.rpc(
      'issue_registration_invite',
      { p_expires_in_hours: 24 },
    )
    expect(invErr).toBeNull()
    const raceToken = (raceInv as { token: string }).token

    const racers = await Promise.all(
      Array.from({ length: 10 }, (_, idx) => createTestUser({ label: `racer_${idx}` })),
    )

    const results = await Promise.all(
      racers.map((r) => r.client.rpc('redeem_registration_invite', { p_token: raceToken })),
    )

    const successes = results.filter((r) => !r.error && (r.data as { ok?: boolean })?.ok === true)
    const failures = results.filter((r) => !r.error && (r.data as { ok?: boolean })?.ok === false)
    expect(successes).toHaveLength(1)
    expect(failures).toHaveLength(9)
    for (const f of failures) {
      expect((f.data as { error: string }).error).toBe('invite_invalid')
    }
  })

  it('7 & 8. User A cannot read or modify User B private tables', async () => {
    const { data: otherProfile } = await memberA.client
      .from('profiles')
      .select('*')
      .eq('user_id', memberB.id)
    expect(otherProfile ?? []).toHaveLength(0)

    const { data: otherSettings } = await memberA.client
      .from('user_settings')
      .select('*')
      .eq('user_id', memberB.id)
    expect(otherSettings ?? []).toHaveLength(0)

    const { data: otherPrivacy } = await memberA.client
      .from('privacy_settings')
      .select('*')
      .eq('user_id', memberB.id)
    expect(otherPrivacy ?? []).toHaveLength(0)

    const { data: updatedRows } = await memberA.client
      .from('profiles')
      .update({ display_name: 'Hacked Name' })
      .eq('user_id', memberB.id)
      .select()
    expect(updatedRows ?? []).toHaveLength(0)

    // Verify Member B's display_name is unchanged
    const { data: bProfile } = await memberB.client
      .from('profiles')
      .select('display_name')
      .eq('user_id', memberB.id)
      .single()
    expect(bProfile?.display_name).toBe('Member B')
  })

  it('9. Ordinary member cannot escalate privileges or call admin RPCs', async () => {
    const { error: roleInsertErr } = await memberA.client
      .from('admin_roles')
      .insert({ user_id: memberA.id, role: 'super_admin' })
    expect(roleInsertErr).not.toBeNull()

    const { error: memUpdateErr } = await memberA.client
      .from('memberships')
      .update({ status: 'active' })
      .eq('user_id', memberA.id)
    expect(memUpdateErr).not.toBeNull()

    const { error: modeRpcErr } = await memberA.client.rpc('admin_set_registration_mode', {
      p_mode: 'open',
    })
    expect(modeRpcErr?.message).toContain('forbidden')

    const { error: issueRpcErr } = await memberA.client.rpc('issue_registration_invite', {
      p_expires_in_hours: 24,
    })
    expect(issueRpcErr?.message).toContain('forbidden')
  })

  it('10. Suspended user loses access to private data while able to read own suspended status', async () => {
    const { error: suspErr } = await adminUser.client.rpc('admin_set_membership_status', {
      p_target_user_id: memberB.id,
      p_status: 'suspended',
    })
    expect(suspErr).toBeNull()

    const { data: state } = await memberB.client.rpc('get_my_account_state')
    expect((state as { membership_status: string }).membership_status).toBe('suspended')

    const { data: prof } = await memberB.client.from('profiles').select('*')
    expect(prof ?? []).toHaveLength(0)

    const { error: privRpcErr } = await memberB.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })
    expect(privRpcErr?.message).toContain('forbidden')

    // Reactivate Member B for subsequent tests
    const { error: reactErr } = await adminUser.client.rpc('admin_set_membership_status', {
      p_target_user_id: memberB.id,
      p_status: 'active',
    })
    expect(reactErr).toBeNull()
  })

  it('11. Username collision (case-insensitive) and reserved usernames are rejected', async () => {
    const { error: collisionErr } = await memberB.client.rpc('set_my_username', {
      p_username: `MEMBER_A_${runSuffix.toUpperCase()}`,
    })
    expect(collisionErr?.message).toContain('username_taken')

    const { error: reservedErr } = await memberB.client.rpc('set_my_username', {
      p_username: 'admin',
    })
    expect(reservedErr?.message).toContain('invalid_username')
  })

  it('12. Private avatar storage isolates objects per active user', async () => {
    const tinyWebp = new Uint8Array([82, 73, 70, 70, 20, 0, 0, 0, 87, 69, 66, 80])
    const pathA = `${memberA.id}/avatar.webp`

    const { error: upErr } = await memberA.client.storage
      .from('avatars')
      .upload(pathA, tinyWebp, { contentType: 'image/webp', upsert: true })
    expect(upErr).toBeNull()

    // Member A can sign own avatar
    const { data: ownSigned, error: ownSignErr } = await memberA.client.storage
      .from('avatars')
      .createSignedUrl(pathA, 300)
    expect(ownSignErr).toBeNull()
    expect(ownSigned?.signedUrl).toContain('token=')

    // Member B CANNOT sign or download Member A's avatar
    const { data: otherDownload, error: otherDownErr } = await memberB.client.storage
      .from('avatars')
      .download(pathA)
    expect(otherDownload).toBeNull()
    expect(otherDownErr).not.toBeNull()

    // Member B CANNOT overwrite Member A's folder
    const { error: crossUpErr } = await memberB.client.storage
      .from('avatars')
      .upload(pathA, tinyWebp, { contentType: 'image/webp', upsert: true })
    expect(crossUpErr).not.toBeNull()
  })

  it('13 & 14. Consent defaults to all FALSE and revocation persists server-side', async () => {
    const { data: initial, error: initErr } = await memberA.client
      .from('privacy_settings')
      .select('*')
      .eq('user_id', memberA.id)
      .single()
    expect(initErr).toBeNull()
    expect(initial?.directory_visible).toBe(false)
    expect(initial?.share_daily_count).toBe(false)
    expect(initial?.share_prayer_indicators).toBe(false)
    expect(initial?.share_weekly_summary).toBe(false)
    expect(initial?.share_monthly_summary).toBe(false)
    expect(initial?.share_current_streak).toBe(false)

    // Enable two categories
    const { error: enableErr } = await memberA.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: true,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })
    expect(enableErr).toBeNull()

    // Revoke all
    const { error: revokeErr } = await memberA.client.rpc('set_my_privacy', {
      p_directory_visible: false,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })
    expect(revokeErr).toBeNull()

    const { data: afterRevoke } = await memberA.client
      .from('privacy_settings')
      .select('directory_visible, share_daily_count')
      .eq('user_id', memberA.id)
      .single()
    expect(afterRevoke?.directory_visible).toBe(false)
    expect(afterRevoke?.share_daily_count).toBe(false)
  })

  it('18. Invite redemption rate limit triggers on 6th failed attempt within 1 hour', async () => {
    for (let i = 0; i < 5; i++) {
      const { data, error } = await rateLimitUser.client.rpc('redeem_registration_invite', {
        p_token: `invalid_token_attempt_${i}_00000000`,
      })
      expect(error).toBeNull()
      expect((data as { ok: boolean; error: string }).ok).toBe(false)
      expect((data as { ok: boolean; error: string }).error).toBe('invite_invalid')
    }

    const { data: sixthData, error: sixthErr } = await rateLimitUser.client.rpc(
      'redeem_registration_invite',
      { p_token: 'invalid_token_attempt_6_00000000' },
    )
    expect(sixthErr).toBeNull()
    expect((sixthData as { ok: boolean; error: string }).ok).toBe(false)
    expect((sixthData as { ok: boolean; error: string }).error).toBe('rate_limited')
  })

  it('19. Open single-step registration auto-generates unique usernames, activates membership, and keeps sharing OFF', async () => {
    const user1 = await createTestUser({ label: 'open_one' })
    const user2 = await createTestUser({ label: 'open_two' })

    // Both provide identical display name -> server must auto-generate two distinct valid usernames
    const { data: act1, error: err1 } = await user1.client.rpc('register_and_activate_account', {
      p_display_name: 'Same Name Tester',
      p_city: 'Lahore, Pakistan',
      p_city_lat: 31.5204,
      p_city_lng: 74.3587,
      p_timezone: 'Asia/Karachi',
      p_calculation_method: 'Karachi',
      p_madhab: 'Hanafi',
      p_terms_accepted: true,
    })
    expect(err1).toBeNull()

    const { data: act2, error: err2 } = await user2.client.rpc('register_and_activate_account', {
      p_display_name: 'Same Name Tester',
      p_city: 'Islamabad, Pakistan',
      p_city_lat: 33.6844,
      p_city_lng: 73.0479,
      p_timezone: 'Asia/Karachi',
      p_calculation_method: 'Karachi',
      p_madhab: 'Hanafi',
      p_terms_accepted: true,
    })
    expect(err2).toBeNull()

    const u1 = (act1 as { username: string; status: string }).username
    const u2 = (act2 as { username: string; status: string }).username
    expect((act1 as { status: string }).status).toBe('active')
    expect((act2 as { status: string }).status).toBe('active')
    expect(u1).toMatch(/^[a-z0-9_]{3,30}$/)
    expect(u2).toMatch(/^[a-z0-9_]{3,30}$/)
    expect(u1).not.toBe(u2)

    // Privacy flags MUST remain all FALSE by default
    const { data: priv } = await user1.client
      .from('privacy_settings')
      .select(
        'directory_visible, share_daily_count, share_prayer_indicators, share_weekly_summary, share_monthly_summary, share_current_streak',
      )
      .eq('user_id', user1.id)
      .single()
    expect(priv).toEqual({
      directory_visible: false,
      share_daily_count: false,
      share_prayer_indicators: false,
      share_weekly_summary: false,
      share_monthly_summary: false,
      share_current_streak: false,
    })

    // Ordinary open-registered user CANNOT grant themselves admin privileges
    const { error: selfAdminErr } = await user1.client
      .from('admin_roles')
      .insert({ user_id: user1.id, role: 'super_admin' })
    expect(selfAdminErr).not.toBeNull()
  })

  it('20. Confirmation-free signup signs in immediately, activates membership/defaults, rejects duplicate email, supports password change & account deletion', async () => {
    const email = `instant_signup_${runSuffix}@example.test`
    const password = `InstantSign!_${runSuffix}_44`
    const nextPassword = `UpdatedSign!_${runSuffix}_88`

    const signupClient = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // 1. Standard Supabase email/password signup returns live session immediately (no email confirmation/OTP)
    const { data: signUpData, error: signUpErr } = await signupClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: 'Zainab Tariq',
          city: 'Lahore, Pakistan',
          city_lat: 31.5204,
          city_lng: 74.3587,
          timezone: 'Asia/Karachi',
          calculation_method: 'Karachi',
          madhab: 'Hanafi',
          accepted_terms: true,
        },
      },
    })
    expect(signUpErr).toBeNull()
    expect(signUpData.user).not.toBeNull()
    expect(signUpData.session).not.toBeNull()
    if (signUpData.user) createdUserIds.push(signUpData.user.id)

    // 2. Single-step activation creates membership, auto-username, Lahore defaults, all-OFF privacy, and records rate-limit event
    const { data: activated, error: actErr } = await signupClient.rpc('register_and_activate_account')
    expect(actErr).toBeNull()
    expect((activated as { status: string; username: string }).status).toBe('active')
    expect((activated as { username: string }).username).toMatch(/^zainab_tariq/)

    const { data: settings } = await signupClient
      .from('user_settings')
      .select('city, timezone, calculation_method, madhab')
      .eq('user_id', signUpData.user!.id)
      .single()
    expect(settings).toEqual({
      city: 'Lahore, Pakistan',
      timezone: 'Asia/Karachi',
      calculation_method: 'Karachi',
      madhab: 'Hanafi',
    })

    // Verify signup abuse event was recorded server-side
    const { data: rlEvents } = await adminClient
      .from('rate_limit_events')
      .select('action')
      .eq('user_id', signUpData.user!.id)
      .eq('action', 'open_signup_activated')
    expect(rlEvents ?? []).toHaveLength(1)

    // 3. Duplicate email registration is cleanly rejected and does not overwrite existing user
    const dupClient = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { error: dupErr } = await dupClient.auth.signUp({
      email,
      password: 'OtherPassword!999',
    })
    expect(dupErr).not.toBeNull()

    // 4. Authenticated password change & subsequent login work cleanly
    const { error: pwdErr } = await signupClient.auth.updateUser({ password: nextPassword })
    expect(pwdErr).toBeNull()

    const reloginClient = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { error: reloginErr } = await reloginClient.auth.signInWithPassword({
      email,
      password: nextPassword,
    })
    expect(reloginErr).toBeNull()

    // 5. Account deletion revokes active access immediately
    const { error: delErr } = await reloginClient.rpc('request_account_deletion', {
      p_delete_owned_circles: true,
    })
    expect(delErr).toBeNull()

    const { error: postDelErr } = await reloginClient.rpc('list_community_directory', {
      p_local_date: '2026-12-11',
    })
    expect(postDelErr?.message).toContain('forbidden')
  })
})

