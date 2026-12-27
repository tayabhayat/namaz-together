import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, describe, expect, it } from 'vitest'
import { getLocalDateInTimeZone } from '@/features/prayers/domain/date-utils'
import type { Database } from '@/types/database'

const SUPABASE_URL = process.env.LOCAL_SUPABASE_URL ?? 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY =
  process.env.LOCAL_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const SECRET_KEY =
  process.env.LOCAL_SUPABASE_SECRET_KEY ?? 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'

const adminService = createClient<Database>(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const anonClient = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const createdUserIds: string[] = []
const runSuffix = Math.random().toString(36).slice(2, 8)

interface V2TestAccount {
  id: string
  email: string
  username: string
  client: SupabaseClient<Database>
}

async function createActiveAccount(
  label: string,
  displayName: string,
  makeAdmin = false,
): Promise<V2TestAccount> {
  const email = `v2sec_${label}_${runSuffix}@example.test`
  const password = `V2SecTest!_${runSuffix}_99`

  await adminService
    .from('app_settings')
    .update({ registration_mode: 'open' })
    .eq('key', 'global')

  const { data, error } = await adminService.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`Create user ${label} failed: ${error?.message}`)
  createdUserIds.push(data.user.id)

  if (makeAdmin) {
    await adminService.from('admin_roles').insert({ user_id: data.user.id, role: 'super_admin' })
  }

  const client = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
  if (signInErr) throw signInErr

  const { error: regErr } = await client.rpc('register_and_activate_account', {
    p_display_name: displayName,
    p_city: 'Lahore, Pakistan',
    p_city_lat: 31.5204,
    p_city_lng: 74.3587,
    p_timezone: 'Asia/Karachi',
    p_calculation_method: 'Karachi',
    p_madhab: 'Hanafi',
    p_terms_accepted: true,
  })
  if (regErr) throw regErr

  const { data: prof, error: profErr } = await client
    .from('profiles')
    .select('username')
    .eq('user_id', data.user.id)
    .single()
  if (profErr || !prof) throw profErr ?? new Error('Profile missing')

  return { id: data.user.id, email, username: prof.username, client }
}

afterAll(async () => {
  await adminService
    .from('app_settings')
    .update({
      registration_mode: 'open',
      pwa_install_prompts_enabled: true,
      push_notifications_enabled: true,
      circle_progress_v2_enabled: true,
      friends_feed_enabled: true,
      motivational_features_enabled: true,
    })
    .eq('key', 'global')

  for (const uid of createdUserIds) {
    await adminService.auth.admin.deleteUser(uid)
  }
})

describe('V2 Database Security, Push Ownership, Independent Circle Consent & Account Cleanup', () => {
  it('denies anonymous and direct table access to all V2 tables and service-only RPCs', async () => {
    const member = await createActiveAccount('rls', 'Rls Check')

    for (const table of [
      'notification_preferences',
      'push_subscriptions',
      'notification_jobs',
      'notification_delivery_logs',
      'user_milestones',
      'circle_member_invites',
    ] as const) {
      const anonRes = await anonClient.from(table).select('*')
      expect(anonRes.error).not.toBeNull()

      const authRes = await member.client.from(table).select('*')
      expect(authRes.error).not.toBeNull()
    }

    // Service-only job claimer must reject anon and authenticated callers
    const anonClaim = await anonClient.rpc('claim_due_notification_jobs_srv', { p_limit: 5 })
    expect(anonClaim.error).not.toBeNull()

    const authClaim = await member.client.rpc('claim_due_notification_jobs_srv', { p_limit: 5 })
    expect(authClaim.error).not.toBeNull()
  })

  it('enforces push subscription ownership, device handoff on shared browser, and preference job invalidation', async () => {
    const userA = await createActiveAccount('pusha', 'Push User A')
    const userB = await createActiveAccount('pushb', 'Push User B')
    const sharedEndpoint = `https://fcm.googleapis.com/fcm/send/v2-shared-${runSuffix}`

    const { data: subA, error: errA } = await userA.client.rpc('register_push_subscription', {
      p_endpoint: sharedEndpoint,
      p_p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtf8',
      p_auth: 'tBHItJI5svbpez7KI4CCXg',
      p_device_label: 'Android Browser',
    })
    expect(errA).toBeNull()
    expect(subA).toBeTruthy()

    // Seed a pending prayer reminder job for User A
    await adminService.from('notification_jobs').insert({
      user_id: userA.id,
      notification_type: 'prayer_reminder',
      scheduled_at: new Date(Date.now() + 600_000).toISOString(),
      expires_at: new Date(Date.now() + 1800_000).toISOString(),
      deduplication_key: `test-job-${runSuffix}`,
      payload: { title: 'Asr prayer time', body: 'Time for Asr' },
    })

    // User B cannot revoke User A's subscription ID
    const { data: crossRevoke } = await userB.client.rpc('revoke_push_subscription', {
      p_subscription_id: subA as string,
    })
    expect(crossRevoke).toBe(false)

    // When User B logs in on the same browser and registers the same endpoint, User A's row is auto-revoked
    const { error: errB } = await userB.client.rpc('register_push_subscription', {
      p_endpoint: sharedEndpoint,
      p_p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtf8',
      p_auth: 'tBHItJI5svbpez7KI4CCXg',
      p_device_label: 'Android Browser',
    })
    expect(errB).toBeNull()

    const { data: devicesA } = await userA.client.rpc('list_my_push_devices', {
      p_current_endpoint: sharedEndpoint,
    })
    expect(devicesA ?? []).toHaveLength(0)

    const { data: devicesB } = await userB.client.rpc('list_my_push_devices', {
      p_current_endpoint: sharedEndpoint,
    })
    expect(devicesB ?? []).toHaveLength(1)
    expect(devicesB?.[0]?.is_current).toBe(true)
    // Sensitive keys must not appear in device listing
    expect(devicesB?.[0]).not.toHaveProperty('p256dh')
    expect(devicesB?.[0]).not.toHaveProperty('auth')
    expect(devicesB?.[0]).not.toHaveProperty('endpoint')

    // Changing User A's timezone/city or notification preferences cancels pending prayer jobs immediately
    await userA.client.rpc('update_my_notification_preferences', {
      p_offset_minutes: 10,
    })
    const { data: jobAfter } = await adminService
      .from('notification_jobs')
      .select('status')
      .eq('deduplication_key', `test-job-${runSuffix}`)
      .single()
    expect(jobAfter?.status).toBe('cancelled')

    // Sign-out endpoint revocation works for User B
    const { data: signedOutRevoke } = await userB.client.rpc('revoke_my_push_by_endpoint', {
      p_endpoint: sharedEndpoint,
    })
    expect(signedOutRevoke).toBe(true)
  })

  it('keeps circle-specific sharing independent of global privacy_settings and respects revocation & blocks', async () => {
    const owner = await createActiveAccount('cowner', 'Circle Owner')
    const memberPrivate = await createActiveAccount('cpriv', 'Private Circle Member')
    const outsider = await createActiveAccount('cout', 'Outsider')

    const today = getLocalDateInTimeZone(new Date(), 'Asia/Karachi')
    const yesterday = '2026-12-20'

    // Private member logs 1 prayed, 1 missed, 1 excused on yesterday; keeps global privacy 100% OFF
    await memberPrivate.client.rpc('upsert_my_prayer', {
      p_local_date: yesterday,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    await memberPrivate.client.rpc('upsert_my_prayer', {
      p_local_date: yesterday,
      p_prayer: 'dhuhr',
      p_status: 'missed',
    })
    await memberPrivate.client.rpc('upsert_my_prayer', {
      p_local_date: yesterday,
      p_prayer: 'asr',
      p_status: 'excused',
    })

    const { data: circleData } = await owner.client.rpc('create_circle', {
      p_name: 'V2 Family Circle',
      p_description: 'Independent consent check',
    })
    const circleId = (circleData as { id: string }).id

    // Private member cannot be invited directly by username because directory_visible = false and no follow exists
    const hiddenInvite = await owner.client.rpc('send_circle_member_invite', {
      p_circle_id: circleId,
      p_target_username: memberPrivate.username,
    })
    expect(hiddenInvite.error).not.toBeNull()

    // Reusable invite link works and defaults all sharing flags to false
    const { data: linkInv } = await owner.client.rpc('issue_circle_invite_v2', {
      p_circle_id: circleId,
      p_expires_in_hours: 24,
      p_max_uses: 2,
    })
    const token = (linkInv as { token: string }).token

    const { error: joinErr } = await memberPrivate.client.rpc('join_circle_with_invite_v2', {
      p_token: token,
    })
    expect(joinErr).toBeNull()

    // Outsider cannot view circle progress
    const outsiderRead = await outsider.client.rpc('list_circle_progress', {
      p_circle_id: circleId,
      p_local_date: yesterday,
    })
    expect(outsiderRead.error).not.toBeNull()

    // Before enabling circle sharing, owner sees circle_sharing_enabled = false and empty shared_progress
    const { data: beforeConsent } = await owner.client.rpc('list_circle_progress', {
      p_circle_id: circleId,
      p_local_date: yesterday,
    })
    const membersBefore = (
      beforeConsent as {
        members: { username: string; circle_sharing_enabled: boolean; shared_progress: Record<string, unknown> }[]
      }
    ).members
    const privBefore = membersBefore.find((m) => m.username === memberPrivate.username)
    expect(privBefore?.circle_sharing_enabled).toBe(false)
    expect(privBefore?.shared_progress).toEqual({})

    // Private member enables ONLY daily count + prayer indicators for THIS circle (global privacy still OFF!)
    await memberPrivate.client.rpc('set_my_circle_sharing_v2', {
      p_circle_id: circleId,
      p_share_daily_count: true,
      p_share_prayer_indicators: true,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })

    const { data: afterConsent } = await owner.client.rpc('list_circle_progress', {
      p_circle_id: circleId,
      p_local_date: yesterday,
    })
    const privAfter = (
      afterConsent as {
        members: { username: string; circle_sharing_enabled: boolean; shared_progress: Record<string, unknown> }[]
      }
    ).members.find((m) => m.username === memberPrivate.username)

    expect(privAfter?.circle_sharing_enabled).toBe(true)
    expect(privAfter?.shared_progress).toEqual({
      daily_completed_count: 1,
      completed_prayers: ['fajr'],
    })
    // Still completely absent from Find Friends directory!
    const { data: dirRows } = await owner.client.rpc('list_community_directory', {
      p_local_date: today,
      p_search: memberPrivate.username,
    })
    expect((dirRows ?? []).some((r) => r.username === memberPrivate.username)).toBe(false)

    // Revoking circle sharing takes effect immediately
    await memberPrivate.client.rpc('set_my_circle_sharing_v2', {
      p_circle_id: circleId,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
    })
    const { data: afterRevoke } = await owner.client.rpc('list_circle_progress', {
      p_circle_id: circleId,
      p_local_date: yesterday,
    })
    const privRevoked = (
      afterRevoke as {
        members: { username: string; circle_sharing_enabled: boolean; shared_progress: Record<string, unknown> }[]
      }
    ).members.find((m) => m.username === memberPrivate.username)
    expect(privRevoked?.circle_sharing_enabled).toBe(false)
    expect(privRevoked?.shared_progress).toEqual({})
  })

  it('supports discoverable in-app circle invitations, mark_day_excused safety, admin rollout flags, and full deletion cleanup', async () => {
    const admin = await createActiveAccount('v2adm', 'Admin Rollout', true)
    const inviter = await createActiveAccount('vinv', 'Circle Inviter')
    const invitee = await createActiveAccount('vtarget', 'Discoverable Friend')

    // Invitee opts into directory discovery
    await invitee.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })

    const { data: cRes } = await inviter.client.rpc('create_circle', {
      p_name: 'Direct Invite Circle',
      p_description: 'Testing direct invite',
    })
    const cId = (cRes as { id: string }).id

    const { data: inviteId, error: sendErr } = await inviter.client.rpc(
      'send_circle_member_invite',
      {
        p_circle_id: cId,
        p_target_username: invitee.username,
      },
    )
    expect(sendErr).toBeNull()
    expect(inviteId).toBeTruthy()

    const { data: pending } = await invitee.client.rpc('list_my_pending_circle_invites')
    expect((pending ?? []).some((p) => p.id === inviteId)).toBe(true)

    const { data: acceptRes, error: accErr } = await invitee.client.rpc(
      'respond_circle_member_invite',
      {
        p_invite_id: inviteId as string,
        p_accept: true,
      },
    )
    expect(accErr).toBeNull()
    expect((acceptRes as { accepted: boolean }).accepted).toBe(true)

    // mark_day_excused preserves existing prayed records when p_overwrite_existing = false
    const pastDay = '2026-12-18'
    await invitee.client.rpc('upsert_my_prayer', {
      p_local_date: pastDay,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    const { data: changedCount } = await invitee.client.rpc('mark_day_excused', {
      p_local_date: pastDay,
      p_overwrite_existing: false,
    })
    expect(changedCount).toBe(4)

    const { data: dayLogs } = await invitee.client.rpc('list_my_prayers', {
      p_start_date: pastDay,
      p_end_date: pastDay,
    })
    expect(dayLogs?.find((l) => l.prayer === 'fajr')?.status).toBe('prayed')
    expect(dayLogs?.filter((l) => l.status === 'excused')).toHaveLength(4)

    // No Qaza records auto-created for excused prayers
    const { data: qazaRows } = await invitee.client.from('qaza_records').select('id')
    expect(qazaRows ?? []).toHaveLength(0)

    // Ordinary user denied admin_set_feature_flags; admin allowed
    const nonAdminFlags = await invitee.client.rpc('admin_set_feature_flags', {
      p_motivational_features_enabled: false,
    })
    expect(nonAdminFlags.error).not.toBeNull()

    const adminFlags = await admin.client.rpc('admin_set_feature_flags', {
      p_motivational_features_enabled: true,
    })
    expect(adminFlags.error).toBeNull()

    // Register push + milestone for invitee, then run request_account_deletion and verify full cleanup
    await invitee.client.rpc('register_push_subscription', {
      p_endpoint: `https://fcm.googleapis.com/fcm/send/del-${runSuffix}`,
      p_p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtf8',
      p_auth: 'tBHItJI5svbpez7KI4CCXg',
      p_device_label: 'iPhone / iPad',
    })
    await invitee.client.rpc('record_my_milestones', { p_keys: ['first_prayer'] })

    const { error: delErr } = await invitee.client.rpc('request_account_deletion', {
      p_delete_owned_circles: true,
    })
    expect(delErr).toBeNull()

    const { count: remSubs } = await adminService
      .from('push_subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', invitee.id)
    const { count: remMilestones } = await adminService
      .from('user_milestones')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', invitee.id)
    const { count: remInvites } = await adminService
      .from('circle_member_invites')
      .select('id', { count: 'exact', head: true })
      .eq('invitee_id', invitee.id)

    expect(remSubs).toBe(0)
    expect(remMilestones).toBe(0)
    expect(remInvites).toBe(0)
  })
})

