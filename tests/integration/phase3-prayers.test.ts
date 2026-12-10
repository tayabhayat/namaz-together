import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  addDays,
  getLocalDateInTimeZone,
} from '@/features/prayers/domain/date-utils'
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

async function createUser(label: string): Promise<{
  id: string
  email: string
  password: string
  client: SupabaseClient<Database>
}> {
  const email = `p3_${label}_${runSuffix}@example.test`
  const password = `P3Test!_${runSuffix}_456`
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`Create user failed: ${error?.message}`)
  createdUserIds.push(data.user.id)

  const client = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
  if (signInErr) throw signInErr

  return { id: data.user.id, email, password, client }
}

describe('Phase 3 Prayer Logs Authorization, Constraints & Concurrency (Local Supabase)', () => {
  let adminUser: Awaited<ReturnType<typeof createUser>>
  let memberA: Awaited<ReturnType<typeof createUser>>
  let memberB: Awaited<ReturnType<typeof createUser>>
  let uninvitedUser: Awaited<ReturnType<typeof createUser>>

  const todayKarachi = getLocalDateInTimeZone(new Date(), 'Asia/Karachi')
  const yesterdayKarachi = addDays(todayKarachi, -1)
  const tomorrowKarachi = addDays(todayKarachi, 1)

  beforeAll(async () => {
    adminUser = await createUser('admin')
    memberA = await createUser('member_a')
    memberB = await createUser('member_b')
    uninvitedUser = await createUser('uninvited')

    await adminClient.from('admin_roles').insert({ user_id: adminUser.id, role: 'super_admin' })

    for (const [member, uname] of [
      [memberA, `p3_a_${runSuffix}`],
      [memberB, `p3_b_${runSuffix}`],
    ] as const) {
      const { data: inv, error: invErr } = await adminUser.client.rpc('issue_registration_invite', {
        p_expires_in_hours: 24,
      })
      if (invErr) throw invErr
      const { error: redErr } = await member.client.rpc('redeem_registration_invite', {
        p_token: (inv as { token: string }).token,
      })
      if (redErr) throw redErr
      const { error: onbErr } = await member.client.rpc('complete_onboarding', {
        p_username: uname,
        p_display_name: uname,
      })
      if (onbErr) throw onbErr
    }
  })

  afterAll(async () => {
    for (const uid of createdUserIds) {
      await adminClient.auth.admin.deleteUser(uid)
    }
  })

  it('1. Denies anonymous access to prayer_logs table and all prayer RPCs', async () => {
    const { error: selectErr } = await anonClient.from('prayer_logs').select('*')
    expect(selectErr).not.toBeNull()

    const { error: upsertErr } = await anonClient.rpc('upsert_my_prayer', {
      p_local_date: todayKarachi,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    expect(upsertErr).not.toBeNull()

    const { error: listErr } = await anonClient.rpc('list_my_prayers', {
      p_start_date: yesterdayKarachi,
      p_end_date: todayKarachi,
    })
    expect(listErr).not.toBeNull()
  })

  it('2. Denies uninvited and suspended accounts from reading or writing prayer_logs', async () => {
    const { error: uninvUpsert } = await uninvitedUser.client.rpc('upsert_my_prayer', {
      p_local_date: todayKarachi,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    expect(uninvUpsert?.message).toContain('forbidden')

    const { error: uninvList } = await uninvitedUser.client.rpc('list_my_prayers', {
      p_start_date: yesterdayKarachi,
      p_end_date: todayKarachi,
    })
    expect(uninvList?.message).toContain('forbidden')

    // Suspend Member B and verify full prayer_logs lockout
    const { error: suspErr } = await adminUser.client.rpc('admin_set_membership_status', {
      p_target_user_id: memberB.id,
      p_status: 'suspended',
    })
    expect(suspErr).toBeNull()

    const { error: suspUpsert } = await memberB.client.rpc('upsert_my_prayer', {
      p_local_date: todayKarachi,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    expect(suspUpsert?.message).toContain('forbidden')

    const { error: suspList } = await memberB.client.rpc('list_my_prayers', {
      p_start_date: yesterdayKarachi,
      p_end_date: todayKarachi,
    })
    expect(suspList?.message).toContain('forbidden')

    // Restore Member B
    await adminUser.client.rpc('admin_set_membership_status', {
      p_target_user_id: memberB.id,
      p_status: 'active',
    })
  })

  it('3. Enforces strict cross-account read/write isolation and blocks direct table writes', async () => {
    // Member A logs Fajr on yesterday (deterministic regardless of current time of day)
    const { data: savedA, error: saveErr } = await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: yesterdayKarachi,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    expect(saveErr).toBeNull()
    expect(savedA?.user_id).toBe(memberA.id)
    expect(savedA?.timezone_at_entry).toBe('Asia/Karachi')

    // Member B cannot read Member A's prayer logs
    const { data: crossRead } = await memberB.client
      .from('prayer_logs')
      .select('*')
      .eq('user_id', memberA.id)
    expect(crossRead ?? []).toHaveLength(0)

    // Direct REST INSERT/UPDATE/DELETE is revoked even for own rows (must use validated RPC)
    const { error: directInsertErr } = await memberA.client.from('prayer_logs').insert({
      user_id: memberA.id,
      local_date: yesterdayKarachi,
      prayer: 'dhuhr',
      status: 'prayed',
      timezone_at_entry: 'Asia/Karachi',
    })
    expect(directInsertErr).not.toBeNull()

    const { error: crossUpdateErr } = await memberB.client
      .from('prayer_logs')
      .update({ status: 'missed' })
      .eq('user_id', memberA.id)
    expect(crossUpdateErr).not.toBeNull()
  })

  it('4. Prevents duplicates, handles 10 concurrent updates safely, and supports historical edit + clear', async () => {
    const statuses = ['prayed', 'missed', 'excused', 'prayed', 'excused', 'prayed', 'missed', 'prayed', 'prayed', 'prayed'] as const
    const results = await Promise.all(
      statuses.map((status) =>
        memberA.client.rpc('upsert_my_prayer', {
          p_local_date: yesterdayKarachi,
          p_prayer: 'asr',
          p_status: status,
        }),
      ),
    )
    for (const r of results) {
      expect(r.error).toBeNull()
    }

    const { data: rows, error: listErr } = await memberA.client.rpc('list_my_prayers', {
      p_start_date: yesterdayKarachi,
      p_end_date: yesterdayKarachi,
    })
    expect(listErr).toBeNull()
    const asrRows = (rows ?? []).filter((r) => r.prayer === 'asr')
    expect(asrRows).toHaveLength(1)

    // Clear back to unlogged
    const { data: cleared, error: clearErr } = await memberA.client.rpc('clear_my_prayer', {
      p_local_date: yesterdayKarachi,
      p_prayer: 'asr',
    })
    expect(clearErr).toBeNull()
    expect(cleared).toBe(true)

    const { data: afterClear } = await memberA.client.rpc('list_my_prayers', {
      p_start_date: yesterdayKarachi,
      p_end_date: yesterdayKarachi,
    })
    expect((afterClear ?? []).filter((r) => r.prayer === 'asr')).toHaveLength(0)
  })

  it('5. Rejects invalid prayer names, invalid statuses, future local dates, and oversized ranges', async () => {
    // Future date rejected server-side
    const { error: futureErr } = await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: tomorrowKarachi,
      p_prayer: 'fajr',
      p_status: 'prayed',
    })
    expect(futureErr?.message).toContain('future_date_not_allowed')

    // Invalid prayer enum rejected
    const { error: badPrayerErr } = await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: todayKarachi,
      p_prayer: 'tahajjud' as unknown as 'fajr',
      p_status: 'prayed',
    })
    expect(badPrayerErr).not.toBeNull()

    // Invalid status enum rejected
    const { error: badStatusErr } = await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: todayKarachi,
      p_prayer: 'fajr',
      p_status: 'skipped' as unknown as 'prayed',
    })
    expect(badStatusErr).not.toBeNull()

    // Date range > 366 days rejected
    const { error: bigRangeErr } = await memberA.client.rpc('list_my_prayers', {
      p_start_date: addDays(todayKarachi, -400),
      p_end_date: todayKarachi,
    })
    expect(bigRangeErr?.message).toContain('date_range_too_large')
  })

  it('6. Preserves historical local_date and timezone_at_entry after user changes timezone', async () => {
    const historicalDate = addDays(todayKarachi, -3)
    const { error: logErr } = await memberA.client.rpc('upsert_my_prayer', {
      p_local_date: historicalDate,
      p_prayer: 'maghrib',
      p_status: 'prayed',
    })
    expect(logErr).toBeNull()

    // User switches timezone to America/New_York
    const { error: tzErr } = await memberA.client
      .from('user_settings')
      .update({ timezone: 'America/New_York' })
      .eq('user_id', memberA.id)
    expect(tzErr).toBeNull()

    // Verify existing historical record was NOT silently rewritten
    const { data: rows } = await memberA.client.rpc('list_my_prayers', {
      p_start_date: historicalDate,
      p_end_date: historicalDate,
    })
    const maghrib = (rows ?? []).find((r) => r.prayer === 'maghrib')
    expect(maghrib?.local_date).toBe(historicalDate)
    expect(maghrib?.timezone_at_entry).toBe('Asia/Karachi')
  })
})

