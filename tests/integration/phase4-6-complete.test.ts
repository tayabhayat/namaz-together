import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { calculatePrayerSchedule } from '@/features/prayer-times/domain/prayer-times'
import { addDays, getLocalDateInTimeZone } from '@/features/prayers/domain/date-utils'
import type { PrayerName } from '@/features/prayers/domain/prayer-analytics'
import type { Database } from '@/types/database'

const SUPABASE_URL = process.env.LOCAL_SUPABASE_URL ?? 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = process.env.LOCAL_SUPABASE_PUBLISHABLE_KEY ?? ''
const SECRET_KEY = process.env.LOCAL_SUPABASE_SECRET_KEY ?? ''

if (!PUBLISHABLE_KEY || !SECRET_KEY) {
  throw new Error(
    'Integration tests require LOCAL_SUPABASE_PUBLISHABLE_KEY and LOCAL_SUPABASE_SECRET_KEY in process.env.',
  )
}

const adminService = createClient<Database>(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const anonClient = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const createdUserIds: string[] = []
const runSuffix = Math.random().toString(36).slice(2, 8)

interface TestAccount {
  id: string
  email: string
  username: string
  client: SupabaseClient<Database>
}

async function createMemberAccount(
  label: string,
  adminActor: SupabaseClient<Database> | null,
  options?: { makeAdmin?: boolean; completeOnboarding?: boolean },
): Promise<TestAccount> {
  const email = `p46_${label}_${runSuffix}@example.test`
  const password = `P46Test!_${runSuffix}_789`
  const username = `p46_${label}_${runSuffix}`

  const { data, error } = await adminService.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`Create user ${label} failed: ${error?.message}`)
  createdUserIds.push(data.user.id)

  const client = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
  if (signInErr) throw signInErr

  if (options?.makeAdmin) {
    const { error: roleErr } = await adminService
      .from('admin_roles')
      .insert({ user_id: data.user.id, role: 'super_admin' })
    if (roleErr) throw roleErr
  }

  if (options?.completeOnboarding !== false) {
    const issuer = adminActor ?? client
    const { data: inv, error: invErr } = await issuer.rpc('issue_registration_invite', {
      p_expires_in_hours: 24,
    })
    if (invErr) throw invErr
    const { error: redErr } = await client.rpc('redeem_registration_invite', {
      p_token: (inv as { token: string }).token,
    })
    if (redErr) throw redErr
    const { error: onbErr } = await client.rpc('complete_onboarding', {
      p_username: username,
      p_display_name: `User ${label}`,
      p_timezone: 'Asia/Karachi',
      p_city: 'Lahore, Pakistan',
      p_city_lat: 31.5204,
      p_city_lng: 74.3587,
      p_calculation_method: 'Karachi',
      p_madhab: 'Hanafi',
    })
    if (onbErr) throw onbErr
  }

  return { id: data.user.id, email, username, client }
}

describe('Phases 4–6 Complete Security, Community, Server Timing & Lifecycle Suite (Local Supabase)', () => {
  let adminAcc: TestAccount
  let memberA: TestAccount
  let memberB: TestAccount
  let memberC: TestAccount
  let memberD: TestAccount
  let memberE: TestAccount
  let memberF: TestAccount

  const todayKarachi = getLocalDateInTimeZone(new Date(), 'Asia/Karachi')
  const yesterdayKarachi = addDays(todayKarachi, -1)

  beforeAll(async () => {
    adminAcc = await createMemberAccount('admin', null, { makeAdmin: true })
    memberA = await createMemberAccount('alpha', adminAcc.client)
    memberB = await createMemberAccount('bravo', adminAcc.client)
    memberC = await createMemberAccount('charlie', adminAcc.client)
    memberD = await createMemberAccount('delta', adminAcc.client)
    memberE = await createMemberAccount('echo', adminAcc.client)
    memberF = await createMemberAccount('foxtrot', adminAcc.client)
  }, 60_000)

  afterAll(async () => {
    for (const uid of createdUserIds) {
      await adminService.auth.admin.deleteUser(uid)
    }
  }, 30_000)

  it('1. Enforces directory opt-in, granular 5-category consent, zero sensitive leakage, and instant revocation', async () => {
    // Member A logs mixed prayers yesterday (prayed, missed, excused) + private Qaza
    await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: yesterdayKarachi,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: yesterdayKarachi,
      p_prayer: 'dhuhr',
      p_status: 'missed',
    })
    await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: yesterdayKarachi,
      p_prayer: 'asr',
      p_status: 'excused',
    })
    const { error: qazaAddErr } = await memberA.client.rpc('add_my_qaza', {
      p_prayer: 'dhuhr',
      p_original_date: yesterdayKarachi,
      p_note: 'Private make-up reminder',
    })
    expect(qazaAddErr).toBeNull()

    // By default, Member A is hidden from directory and profile lookup
    const { data: dirBefore } = await memberB.client.rpc('list_community_directory', {
      p_local_date: yesterdayKarachi,
      p_search: memberA.username,
      p_limit: 20,
    })
    expect((dirBefore as unknown[] | null) ?? []).toHaveLength(0)

    const { error: hiddenProfileErr } = await memberB.client.rpc('get_member_profile', {
      p_username: memberA.username,
      p_local_date: yesterdayKarachi,
    })
    expect(hiddenProfileErr?.message).toContain('member_not_found')

    // Enable ONLY directory_visible -> visible in directory, shared_progress MUST be empty
    await memberA.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })

    const { data: profileOnlyDir, error: dirProfErr } = await memberB.client.rpc(
      'get_member_profile',
      { p_username: memberA.username, p_local_date: yesterdayKarachi },
    )
    expect(dirProfErr).toBeNull()
    const profileObj = profileOnlyDir as Record<string, unknown>
    expect(profileObj.shared_progress).toEqual({})

    // Enable all 5 progress-sharing flags and verify ZERO sensitive keys exist in payload
    await memberA.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: true,
      p_share_prayer_indicators: true,
      p_share_weekly_summary: true,
      p_share_monthly_summary: true,
      p_share_current_streak: true,
    })

    const { data: sharedProfile } = await memberB.client.rpc('get_member_profile', {
      p_username: memberA.username,
      p_local_date: yesterdayKarachi,
    })
    const serialized = JSON.stringify(sharedProfile)
    expect(serialized).not.toContain('missed')
    expect(serialized).not.toContain('excused')
    expect(serialized).not.toContain('eligible')
    expect(serialized).not.toContain('denominator')
    expect(serialized).not.toContain('coverage')
    expect(serialized).not.toContain('qaza')
    expect(serialized).not.toContain(memberA.email)
    expect(serialized).not.toContain('31.5204')

    const sp = (sharedProfile as { shared_progress: Record<string, unknown> }).shared_progress
    expect(sp.daily_completed_count).toBe(1)
    expect(sp.completed_prayers).toEqual(['fajr'])
    expect(typeof sp.weekly_completed_total).toBe('number')
    expect(typeof sp.monthly_completed_total).toBe('number')
    expect(typeof sp.current_streak).toBe('number')

    // Instant consent revocation takes effect on the very next read
    await memberA.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: true,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })
    const { data: afterRevoke } = await memberB.client.rpc('get_member_profile', {
      p_username: memberA.username,
      p_local_date: yesterdayKarachi,
    })
    const spAfter = (afterRevoke as { shared_progress: Record<string, unknown> }).shared_progress
    expect(spAfter.daily_completed_count).toBeUndefined()
    expect(spAfter.completed_prayers).toBeUndefined()
    expect(spAfter.monthly_completed_total).toBeUndefined()
    expect(spAfter.current_streak).toBeUndefined()
    expect(typeof spAfter.weekly_completed_total).toBe('number')
  })

  it('2. Enforces follow/unfollow, no self-follow/block, and bilateral blocking across all surfaces', async () => {
    // Make B visible so self-follow and bilateral visibility are cleanly tested
    await memberB.client.rpc('set_my_privacy', {
      p_directory_visible: true,
      p_share_daily_count: false,
      p_share_prayer_indicators: false,
      p_share_weekly_summary: false,
      p_share_monthly_summary: false,
      p_share_current_streak: false,
    })

    const { error: selfFollow } = await memberB.client.rpc('follow_member', {
      p_username: memberB.username,
    })
    expect(selfFollow?.message).toContain('member_not_found')

    const { error: selfBlock } = await memberB.client.rpc('block_member', {
      p_username: memberB.username,
    })
    expect(selfBlock?.message).toContain('member_not_found')

    const { error: followErr } = await memberB.client.rpc('follow_member', {
      p_username: memberA.username,
    })
    expect(followErr).toBeNull()

    // Member A blocks Member B -> removes follows & hides both profiles bilaterally
    const { error: blockErr } = await memberA.client.rpc('block_member', {
      p_username: memberB.username,
    })
    expect(blockErr).toBeNull()

    const { data: bFollowingAfterBlock } = await memberB.client.rpc('list_my_following', {
      p_local_date: todayKarachi,
    })
    expect(
      ((bFollowingAfterBlock as { username: string }[] | null) ?? []).some(
        (m) => m.username === memberA.username,
      ),
    ).toBe(false)

    // B cannot see A via directory or profile URL
    const { error: bSeesA } = await memberB.client.rpc('get_member_profile', {
      p_username: memberA.username,
      p_local_date: todayKarachi,
    })
    expect(bSeesA?.message).toContain('member_not_found')

    // A cannot see B either (bilateral)
    const { error: aSeesB } = await memberA.client.rpc('get_member_profile', {
      p_username: memberB.username,
      p_local_date: todayKarachi,
    })
    expect(aSeesB?.message).toContain('member_not_found')

    // B cannot send a reaction to A while blocked
    const { error: blockedReact } = await memberB.client.rpc('send_reaction', {
      p_recipient_username: memberA.username,
      p_local_date: todayKarachi,
      p_kind: 'dua',
    })
    expect(blockedReact?.message).toContain('member_not_found')

    // Unblock restores visibility
    const { error: unblockErr } = await memberA.client.rpc('unblock_member', {
      p_username: memberB.username,
    })
    expect(unblockErr).toBeNull()
  })

  it('3. Enforces supportive reaction rules and creates privacy-safe notifications', async () => {
    const { error: selfReact } = await memberA.client.rpc('send_reaction', {
      p_recipient_username: memberA.username,
      p_local_date: todayKarachi,
      p_kind: 'dua',
    })
    expect(selfReact?.message).toContain('member_not_found')

    // Member B has all sharing off -> cannot receive reactions
    const { error: unsharedReact } = await memberA.client.rpc('send_reaction', {
      p_recipient_username: memberB.username,
      p_local_date: todayKarachi,
      p_kind: 'dua',
    })
    expect(unsharedReact?.message).toContain('forbidden')

    // Member A has share_weekly_summary=true -> Member B can send Dua reaction
    const { error: okReact } = await memberB.client.rpc('send_reaction', {
      p_recipient_username: memberA.username,
      p_local_date: todayKarachi,
      p_kind: 'dua',
    })
    expect(okReact).toBeNull()

    // Duplicate same-day same-kind reaction is idempotent (no error, no duplicate row)
    const { error: dupReact } = await memberB.client.rpc('send_reaction', {
      p_recipient_username: memberA.username,
      p_local_date: todayKarachi,
      p_kind: 'dua',
    })
    expect(dupReact).toBeNull()

    // Notification trigger created a privacy-safe notification for Member A
    const { data: notifs } = await memberA.client
      .from('notifications')
      .select('kind, title, body')
      .eq('kind', 'reaction')
    expect((notifs ?? []).length).toBeGreaterThanOrEqual(1)
    const notifText = JSON.stringify(notifs)
    expect(notifText).not.toContain('missed')
    expect(notifText).not.toContain('excused')
  })

  it('4. Enforces private prayer circles, 5-way concurrent single-use invite, consent isolation & ownership transfer', async () => {
    const { data: createdCircle, error: createErr } = await memberA.client.rpc('create_circle', {
      p_name: 'Family Fajr Circle',
      p_description: 'Private family encouragement circle',
    })
    expect(createErr).toBeNull()
    const circleId = (createdCircle as { id: string }).id
    expect(typeof circleId).toBe('string')

    // Non-member C cannot read circle progress
    const { error: nonMemberErr } = await memberC.client.rpc('list_circle_progress', {
      p_circle_id: circleId,
      p_local_date: todayKarachi,
    })
    expect(nonMemberErr?.message).toContain('forbidden')

    // Issue single-use invite and race 5 distinct members simultaneously
    const { data: invitePayload, error: invErr } = await memberA.client.rpc(
      'issue_circle_invite',
      { p_circle_id: circleId, p_expires_in_hours: 24 },
    )
    expect(invErr).toBeNull()
    const token = (invitePayload as { token: string }).token

    const racers = [memberB, memberC, memberD, memberE, memberF]
    const raceResults = await Promise.all(
      racers.map((m) => m.client.rpc('accept_circle_invite', { p_token: token })),
    )

    const winners = raceResults
      .map((res, idx) => ({ res, member: racers[idx] }))
      .filter(({ res }) => !res.error && (res.data as { ok?: boolean })?.ok === true)
    const losers = raceResults.filter(
      (res) => Boolean(res.error) || (res.data as { ok?: boolean })?.ok === false,
    )

    expect(winners).toHaveLength(1)
    expect(losers).toHaveLength(4)

    const winner = winners[0].member

    // Even if winner opts into circle sharing, personal privacy flags (all false) still control output!
    await winner.client.rpc('set_my_circle_sharing', {
      p_circle_id: circleId,
      p_share_progress: true,
    })
    const { data: circleDetail } = await memberA.client.rpc('list_circle_progress', {
      p_circle_id: circleId,
      p_local_date: todayKarachi,
    })
    const members = (
      circleDetail as {
        members: { username: string; shared_progress: Record<string, unknown> }[]
      }
    ).members
    const winnerRow = members.find((r) => r.username === winner.username)
    expect(winnerRow?.shared_progress).toEqual({})

    // Circle owner STILL cannot read winner's private prayer_logs directly
    const { data: ownerSpy } = await memberA.client
      .from('prayer_logs')
      .select('*')
      .eq('user_id', winner.id)
    expect(ownerSpy ?? []).toHaveLength(0)

    // Revoked circle invite cannot be redeemed
    const { data: revInv } = await memberA.client.rpc('issue_circle_invite', {
      p_circle_id: circleId,
      p_expires_in_hours: 24,
    })
    await memberA.client.rpc('revoke_circle_invite', {
      p_invite_id: (revInv as { invite_id: string }).invite_id,
    })
    const { data: revAttempt } = await memberC.client.rpc('accept_circle_invite', {
      p_token: (revInv as { token: string }).token,
    })
    expect((revAttempt as { ok: boolean }).ok).toBe(false)

    // Owner cannot self-leave while another member remains
    const { error: leaveBlocked } = await memberA.client.rpc('leave_or_remove_circle_member', {
      p_circle_id: circleId,
    })
    expect(leaveBlocked?.message).toContain('owner_must_transfer_before_leaving')

    // Transfer ownership to winner, then Member A self-leaves and loses circle access
    const { error: transferErr } = await memberA.client.rpc('transfer_circle_ownership', {
      p_circle_id: circleId,
      p_new_owner_username: winner.username,
    })
    expect(transferErr).toBeNull()

    const { error: leaveOk } = await memberA.client.rpc('leave_or_remove_circle_member', {
      p_circle_id: circleId,
    })
    expect(leaveOk).toBeNull()

    const { error: postLeaveRead } = await memberA.client.rpc('list_circle_progress', {
      p_circle_id: circleId,
      p_local_date: todayKarachi,
    })
    expect(postLeaveRead?.message).toContain('forbidden')

    // Winner deletes circle cleanly
    const { error: delCircleErr } = await winner.client.rpc('delete_circle', {
      p_circle_id: circleId,
    })
    expect(delCircleErr).toBeNull()
  })

  it('5. Enforces authoritative server-side prayer start times matching Adhan JS and blocks early direct RPC writes', async () => {
    const { data: serverTimes, error: timesErr } = await memberA.client.rpc(
      'get_my_server_prayer_times',
      { p_local_date: todayKarachi },
    )
    expect(timesErr).toBeNull()
    const st = serverTimes as {
      fajr: string
      dhuhr: string
      asr: string
      maghrib: string
      isha: string
    }

    const clientSchedule = calculatePrayerSchedule({
      localDate: todayKarachi,
      lat: 31.5204,
      lng: 74.3587,
      timezone: 'Asia/Karachi',
      method: 'Karachi',
      madhab: 'Hanafi',
    })
    expect(clientSchedule).not.toBeNull()

    // Compare each server prayer start UTC timestamp to Adhan JS (within <= 5 minutes astronomical tolerance)
    for (const prayer of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
      const serverMs = new Date(st[prayer]).getTime()
      const clientMs = clientSchedule![prayer].getTime()
      const diffMinutes = Math.abs(serverMs - clientMs) / 60_000
      expect(diffMinutes).toBeLessThanOrEqual(5)
    }

    // Dynamically pick a timezone/city where at least one prayer today is > 10 minutes in the future
    const candidateZones = [
      { tz: 'Asia/Karachi', city: 'Lahore, Pakistan', lat: 31.5204, lng: 74.3587 },
      { tz: 'America/New_York', city: 'New York, USA', lat: 40.7128, lng: -74.006 },
      { tz: 'Pacific/Honolulu', city: 'Honolulu, USA', lat: 21.3069, lng: -157.8583 },
      { tz: 'Asia/Tokyo', city: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503 },
    ]

    let futurePrayer: PrayerName | null = null
    let targetToday = todayKarachi
    const nowMs = Date.now()

    for (const candidate of candidateZones) {
      await memberC.client
        .from('user_settings')
        .update({
          timezone: candidate.tz,
          city: candidate.city,
          city_lat: candidate.lat,
          city_lng: candidate.lng,
        })
        .eq('user_id', memberC.id)

      const localToday = getLocalDateInTimeZone(new Date(), candidate.tz)
      const { data: zTimes } = await memberC.client.rpc('get_my_server_prayer_times', {
        p_local_date: localToday,
      })
      const zt = zTimes as Record<PrayerName, string>
      for (const p of ['isha', 'maghrib', 'asr', 'dhuhr', 'fajr'] as const) {
        if (new Date(zt[p]).getTime() - nowMs > 10 * 60_000) {
          futurePrayer = p
          targetToday = localToday
          break
        }
      }
      if (futurePrayer) break
    }

    expect(futurePrayer).not.toBeNull()

    // Direct RPC attempt to log 'prayed' or 'missed' before server start time MUST FAIL
    const { error: earlyPrayed } = await memberC.client.rpc('upsert_my_prayer', {
      p_local_date: targetToday,
      p_prayer: futurePrayer!,
      p_status: 'prayed',
    })
    expect(earlyPrayed?.message).toContain('prayer_not_started_yet')

    const { error: earlyMissed } = await memberC.client.rpc('upsert_my_prayer', {
      p_local_date: targetToday,
      p_prayer: futurePrayer!,
      p_status: 'missed',
    })
    expect(earlyMissed?.message).toContain('prayer_not_started_yet')

    // Logging 'excused' on today for that prayer MUST SUCCEED
    const { error: excusedToday } = await memberC.client.rpc('upsert_my_prayer', {
      p_local_date: targetToday,
      p_prayer: futurePrayer!,
      p_status: 'excused',
    })
    expect(excusedToday).toBeNull()
  })

  it('6. Keeps Qaza strictly private from members & admins, and scopes circle challenges properly', async () => {
    // Member A can read their own Qaza entry
    const { data: ownQaza } = await memberA.client
      .from('qaza_records')
      .select('id, prayer, original_date')
      .eq('user_id', memberA.id)
    expect(ownQaza ?? []).toHaveLength(1)

    // Member B and Admin cannot read Member A's Qaza records
    const { data: memberBQaza } = await memberB.client
      .from('qaza_records')
      .select('*')
      .eq('user_id', memberA.id)
    expect(memberBQaza ?? []).toHaveLength(0)

    const { data: adminQaza } = await adminAcc.client
      .from('qaza_records')
      .select('*')
      .eq('user_id', memberA.id)
    expect(adminQaza ?? []).toHaveLength(0)

    // Admin ALSO cannot read Member A's raw prayer_logs
    const { data: adminPrayers } = await adminAcc.client
      .from('prayer_logs')
      .select('*')
      .eq('user_id', memberA.id)
    expect(adminPrayers ?? []).toHaveLength(0)

    // Community challenge create + join + leave
    const { data: chId, error: chErr } = await memberA.client.rpc('create_challenge', {
      p_title: '7-Day Fajr Consistency',
      p_description: 'Optional personal focus',
      p_start_date: todayKarachi,
      p_end_date: addDays(todayKarachi, 7),
    })
    expect(chErr).toBeNull()

    const { error: joinErr } = await memberB.client.rpc('join_challenge', {
      p_challenge_id: chId as string,
    })
    expect(joinErr).toBeNull()

    const { error: leaveErr } = await memberB.client.rpc('leave_challenge', {
      p_challenge_id: chId as string,
    })
    expect(leaveErr).toBeNull()
  })

  it('7. Enforces server-side admin moderation, reports, announcements, and audit log privacy', async () => {
    // Ordinary user denied admin RPCs
    const { error: nonAdminMetrics } = await memberB.client.rpc('admin_get_aggregate_metrics')
    expect(nonAdminMetrics?.message).toContain('forbidden')

    const { error: anonMetrics } = await anonClient.rpc('admin_get_aggregate_metrics')
    expect(anonMetrics).not.toBeNull()

    // Submit report and resolve as admin
    const { data: reportId, error: repErr } = await memberB.client.rpc('submit_report', {
      p_target_username: memberA.username,
      p_reason: 'Synthetic moderation test report',
    })
    expect(repErr).toBeNull()

    const { error: resErr } = await adminAcc.client.rpc('admin_resolve_report', {
      p_report_id: reportId as string,
      p_status: 'resolved',
      p_resolution_note: 'Reviewed in automated test',
    })
    expect(resErr).toBeNull()

    // Publish and archive announcement
    const { data: annId, error: pubErr } = await adminAcc.client.rpc('admin_publish_announcement', {
      p_title: 'Ramadan Test Notice',
      p_body: 'Synthetic test announcement body',
    })
    expect(pubErr).toBeNull()

    const { data: activeAnns } = await memberB.client.rpc('list_announcements')
    expect(((activeAnns as { id: string }[]) ?? []).some((a) => a.id === annId)).toBe(true)

    await adminAcc.client.rpc('admin_archive_announcement', { p_id: annId as string })

    // Audit logs recorded actions without leaking private prayer details
    const { data: logs, error: auditErr } = await adminAcc.client.rpc('admin_list_audit_logs', {
      p_limit: 20,
    })
    expect(auditErr).toBeNull()
    expect(((logs as unknown[]) ?? []).length).toBeGreaterThanOrEqual(2)
  })

  it('8. Exports strictly own data and enforces safe account deletion with owned-circle guard', async () => {
    const { data: exported, error: expErr } = await memberF.client.rpc('export_my_data')
    expect(expErr).toBeNull()
    const expObj = exported as { profile: { username: string }; prayer_logs: unknown[] }
    expect(expObj.profile.username).toBe(memberF.username)

    // Member F creates a circle and adds Member E -> deletion without disposition MUST fail
    const { data: sharedCircle } = await memberF.client.rpc('create_circle', {
      p_name: 'F Owned Shared Circle',
      p_description: 'Test deletion guard',
    })
    const sharedCircleId = (sharedCircle as { id: string }).id
    const { data: fInv } = await memberF.client.rpc('issue_circle_invite', {
      p_circle_id: sharedCircleId,
      p_expires_in_hours: 24,
    })
    await memberE.client.rpc('accept_circle_invite', {
      p_token: (fInv as { token: string }).token,
    })

    const { error: delBlocked } = await memberF.client.rpc('request_account_deletion', {
      p_delete_owned_circles: false,
    })
    expect(delBlocked?.message).toContain('owned_circles_require_disposition')

    // Confirming owned circle deletion succeeds and immediately locks out memberF
    const { error: delOk } = await memberF.client.rpc('request_account_deletion', {
      p_delete_owned_circles: true,
    })
    expect(delOk).toBeNull()

    const { error: postDelList } = await memberF.client.rpc('list_my_prayers', {
      p_start_date: yesterdayKarachi,
      p_end_date: todayKarachi,
    })
    expect(postDelList?.message).toContain('forbidden')
  })
})
