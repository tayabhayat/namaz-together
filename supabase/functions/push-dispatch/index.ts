// Supabase Edge Function: push-dispatch
// Handles:
//   1. action: 'send_test' -> Authenticated user sends a rate-limited test push to their own active devices.
//   2. action: 'sync_and_dispatch' -> Protected by CRON_SECRET or service_role key; precomputes prayer jobs
//      via Adhan JS and dispatches due Web Push notifications with VAPID + retries + 404/410 cleanup.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8'
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'npm:adhan@4.4.3'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

const PRAYERS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
}

function resolveCalculationMethod(name: string) {
  switch (name) {
    case 'MuslimWorldLeague':
      return CalculationMethod.MuslimWorldLeague()
    case 'Egyptian':
      return CalculationMethod.Egyptian()
    case 'UmmAlQura':
      return CalculationMethod.UmmAlQura()
    case 'Dubai':
      return CalculationMethod.Dubai()
    case 'MoonsightingCommittee':
      return CalculationMethod.MoonsightingCommittee()
    case 'NorthAmerica':
      return CalculationMethod.NorthAmerica()
    case 'Kuwait':
      return CalculationMethod.Kuwait()
    case 'Qatar':
      return CalculationMethod.Qatar()
    case 'Singapore':
      return CalculationMethod.Singapore()
    case 'Tehran':
      return CalculationMethod.Tehran()
    case 'Turkey':
      return CalculationMethod.Turkey()
    case 'Karachi':
    default:
      return CalculationMethod.Karachi()
  }
}

function getLocalDateParts(date: Date, timeZone: string): {
  localDate: string
  year: number
  month: number
  day: number
  hour: number
  minute: number
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const map: Record<string, string> = {}
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value
  }
  const year = Number(map.year)
  const month = Number(map.month)
  const day = Number(map.day)
  const hour = Number(map.hour) % 24
  const minute = Number(map.minute) || 0
  return {
    localDate: `${map.year}-${map.month}-${map.day}`,
    year,
    month,
    day,
    hour,
    minute,
  }
}

function addDaysToYmd(year: number, month: number, day: number, delta: number) {
  const dt = new Date(Date.UTC(year, month - 1, day + delta))
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
    localDate: `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`,
  }
}

function isInQuietHours(hour: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return false
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour
  }
  return hour >= startHour || hour < endHour
}

function computeLocalHourTimestamp(localDate: string, targetHour: number, timeZone: string): Date {
  // Two-pass IANA offset solver: handles day wraparounds, 30/45-min offsets (e.g. Asia/Kolkata), and DST transitions
  const [yStr, mStr, dStr] = localDate.split('-')
  const targetAsUtcMs = Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr), targetHour, 0, 0)

  let candidateMs = targetAsUtcMs
  for (let pass = 0; pass < 2; pass += 1) {
    const p = getLocalDateParts(new Date(candidateMs), timeZone)
    const zonedAsUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0)
    const offsetMs = zonedAsUtcMs - candidateMs
    candidateMs = targetAsUtcMs - offsetMs
  }
  return new Date(candidateMs)
}

function configureVapid(): boolean {
  const pub = Deno.env.get('VAPID_PUBLIC_KEY')
  const priv = Deno.env.get('VAPID_PRIVATE_KEY')
  const subject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:support@namaz-together.local'
  if (!pub || !priv) return false
  webpush.setVapidDetails(subject, pub, priv)
  return true
}

async function sendToSubscription(
  adminClient: ReturnType<typeof createClient>,
  sub: { id: string; endpoint: string; p256dh: string; auth: string },
  payload: Record<string, unknown>,
  jobId?: string,
): Promise<{ status: 'sent' | 'gone_revoked' | 'retry' | 'failed'; code: number }> {
  try {
    const res = await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify(payload),
      { TTL: 900 },
    )
    const code = res.statusCode ?? 201
    await adminClient
      .from('push_subscriptions')
      .update({ last_success_at: new Date().toISOString() })
      .eq('id', sub.id)
    if (jobId) {
      await adminClient.from('notification_delivery_logs').insert({
        job_id: jobId,
        subscription_id: sub.id,
        delivery_status: 'sent',
        provider_status_code: code,
        provider_response_category: 'ok',
      })
    }
    return { status: 'sent', code }
  } catch (err: unknown) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0

    if (statusCode === 404 || statusCode === 410) {
      await adminClient
        .from('push_subscriptions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('id', sub.id)
      if (jobId) {
        await adminClient.from('notification_delivery_logs').insert({
          job_id: jobId,
          subscription_id: sub.id,
          delivery_status: 'gone_revoked',
          provider_status_code: statusCode,
          provider_response_category: 'subscription_gone',
        })
      }
      return { status: 'gone_revoked', code: statusCode }
    }

    const transient = statusCode === 429 || statusCode >= 500 || statusCode === 0
    if (jobId) {
      await adminClient.from('notification_delivery_logs').insert({
        job_id: jobId,
        subscription_id: sub.id,
        delivery_status: transient ? 'retry' : 'failed',
        provider_status_code: statusCode || null,
        provider_response_category: transient ? 'transient_error' : 'client_rejected',
      })
    }
    return { status: transient ? 'retry' : 'failed', code: statusCode }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const publishableOrAnonKey =
    Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !publishableOrAnonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'server_misconfigured' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  if (!configureVapid()) {
    return new Response(JSON.stringify({ error: 'vapid_not_configured' }), {
      status: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const body = (await req.json().catch(() => ({}))) as { action?: string }
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Action 1: Authenticated user triggers a rate-limited test notification to their own devices
  if (body.action === 'send_test') {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'not_authenticated' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const userClient = createClient(supabaseUrl, publishableOrAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser()

    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'not_authenticated' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Check rate limit (max 5 test notifications per 15 minutes)
    const fifteenMinAgo = new Date(Date.now() - 15 * 60_000).toISOString()
    const { count: recentTests } = await adminClient
      .from('rate_limit_events')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('action', 'push_test')
      .gte('created_at', fifteenMinAgo)

    if ((recentTests ?? 0) >= 5) {
      return new Response(JSON.stringify({ error: 'rate_limited' }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    await adminClient.from('rate_limit_events').insert({
      user_id: user.id,
      action: 'push_test',
    })

    const { data: subs } = await adminClient
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', user.id)
      .is('revoked_at', null)

    if (!subs || subs.length === 0) {
      return new Response(JSON.stringify({ sent: 0, error: 'no_active_subscriptions' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    let sent = 0
    for (const sub of subs) {
      const r = await sendToSubscription(adminClient, sub, {
        title: 'Namaz Together',
        body: 'Test notification delivered. Prayer reminders are ready on this device.',
        url: '/notifications',
        tag: 'namaz-together-test',
      })
      if (r.status === 'sent') sent += 1
    }

    return new Response(JSON.stringify({ sent, total: subs.length }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Action 2: Protected scheduler tick (CRON_SECRET or service_role)
  if (body.action === 'sync_and_dispatch') {
    const cronSecret = Deno.env.get('PUSH_CRON_SECRET')
    const providedSecret = req.headers.get('x-cron-secret')
    const authHeader = req.headers.get('Authorization') ?? ''
    const isServiceBearer = authHeader === `Bearer ${serviceRoleKey}`
    const isValidCron = Boolean(cronSecret && providedSecret && providedSecret === cronSecret)

    if (!isServiceBearer && !isValidCron) {
      return new Response(JSON.stringify({ error: 'forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: appFlags } = await adminClient
      .from('app_settings')
      .select('push_notifications_enabled, push_scheduler_enabled')
      .eq('key', 'global')
      .single()

    if (!appFlags?.push_notifications_enabled || !appFlags?.push_scheduler_enabled) {
      return new Response(JSON.stringify({ paused: true, scheduled: 0, dispatched: 0 }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Step A: Precompute upcoming jobs for users whose jobs_computed_through is missing or stale
    const now = new Date()

    const { data: activeSubsUsers } = await adminClient
      .from('push_subscriptions')
      .select('user_id')
      .is('revoked_at', null)

    const distinctUserIds = [...new Set((activeSubsUsers ?? []).map((r) => r.user_id))]
    let jobsInserted = 0

    if (distinctUserIds.length > 0) {
      const { data: prefsList } = await adminClient
        .from('notification_preferences')
        .select('*')
        .in('user_id', distinctUserIds)
        .eq('push_enabled', true)

      for (const pref of prefsList ?? []) {
        const { data: member } = await adminClient
          .from('memberships')
          .select('status')
          .eq('user_id', pref.user_id)
          .single()
        if (member?.status !== 'active') continue

        const { data: settings } = await adminClient
          .from('user_settings')
          .select('city, city_lat, city_lng, timezone, calculation_method, madhab')
          .eq('user_id', pref.user_id)
          .single()
        if (!settings || settings.city_lat == null || settings.city_lng == null) continue

        const tz = settings.timezone || 'Asia/Karachi'
        const localNow = getLocalDateParts(now, tz)
        const localTomorrow = addDaysToYmd(localNow.year, localNow.month, localNow.day, 1)

        if (pref.jobs_computed_through && pref.jobs_computed_through >= localTomorrow.localDate) {
          continue
        }

        const datesToCompute = [
          { year: localNow.year, month: localNow.month, day: localNow.day, localDate: localNow.localDate },
          localTomorrow,
        ]

        const params = resolveCalculationMethod(settings.calculation_method)
        params.madhab = settings.madhab === 'Shafi' ? Madhab.Shafi : Madhab.Hanafi
        const coords = new Coordinates(settings.city_lat, settings.city_lng)

        const newJobs: Record<string, unknown>[] = []

        for (const d of datesToCompute) {
          const pt = new PrayerTimes(coords, new Date(d.year, d.month - 1, d.day), params)

          for (const prayer of PRAYERS) {
            if (!pref.prayers?.[prayer]) continue
            const startAt = pt[prayer]
            const scheduledAt = new Date(startAt.getTime() - pref.offset_minutes * 60_000)
            if (scheduledAt.getTime() < now.getTime() - 120_000) continue

            const schedLocal = getLocalDateParts(scheduledAt, tz)
            if (
              pref.quiet_hours_enabled &&
              isInQuietHours(schedLocal.hour, pref.quiet_hours_start, pref.quiet_hours_end)
            ) {
              continue
            }

            const expiresAt = new Date(scheduledAt.getTime() + 20 * 60_000)
            const bodyText =
              pref.offset_minutes > 0
                ? `${PRAYER_LABELS[prayer]} starts in ${pref.offset_minutes} minutes.`
                : `It's time for ${PRAYER_LABELS[prayer]} in your selected location.`

            newJobs.push({
              user_id: pref.user_id,
              notification_type: 'prayer_reminder',
              prayer,
              local_date: d.localDate,
              scheduled_at: scheduledAt.toISOString(),
              expires_at: expiresAt.toISOString(),
              deduplication_key: `prayer:${pref.user_id}:${d.localDate}:${prayer}:off${pref.offset_minutes}`,
              payload: {
                title: `${PRAYER_LABELS[prayer]} prayer time`,
                body: bodyText,
                url: '/',
                tag: `prayer-${d.localDate}-${prayer}`,
              },
            })

            if (pref.follow_up_enabled) {
              const followAt = new Date(startAt.getTime() + pref.follow_up_minutes * 60_000)
              const followExpires = new Date(followAt.getTime() + 30 * 60_000)
              newJobs.push({
                user_id: pref.user_id,
                notification_type: 'prayer_followup',
                prayer,
                local_date: d.localDate,
                scheduled_at: followAt.toISOString(),
                expires_at: followExpires.toISOString(),
                deduplication_key: `followup:${pref.user_id}:${d.localDate}:${prayer}:m${pref.follow_up_minutes}`,
                payload: {
                  title: `${PRAYER_LABELS[prayer]} check-in`,
                  body: `Have you logged ${PRAYER_LABELS[prayer]} yet?`,
                  url: '/',
                  tag: `followup-${d.localDate}-${prayer}`,
                },
              })
            }
          }

          // Weekly personal recap: Sunday evening in the user's own timezone.
          if (pref.weekly_recap_enabled) {
            const dayOfWeek = new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()
            if (dayOfWeek === 0) {
              const recapAt = computeLocalHourTimestamp(d.localDate, 20, tz)
              if (
                recapAt.getTime() >= now.getTime() - 120_000 &&
                !(
                  pref.quiet_hours_enabled &&
                  isInQuietHours(20, pref.quiet_hours_start, pref.quiet_hours_end)
                )
              ) {
                newJobs.push({
                  user_id: pref.user_id,
                  notification_type: 'weekly_recap',
                  prayer: null,
                  local_date: d.localDate,
                  scheduled_at: recapAt.toISOString(),
                  expires_at: new Date(recapAt.getTime() + 6 * 3600_000).toISOString(),
                  deduplication_key: `weeklyrecap:${pref.user_id}:${d.localDate}`,
                  payload: {
                    title: 'Your weekly recap is ready',
                    body: 'See your consistency for this week in Progress.',
                    url: '/calendar',
                    tag: `weeklyrecap-${d.localDate}`,
                  },
                })
              }
            }
          }

          if (pref.daily_logging_reminder_enabled) {            const logAt = computeLocalHourTimestamp(
              d.localDate,
              pref.daily_logging_reminder_hour,
              tz,
            )
            if (logAt.getTime() >= now.getTime() - 120_000) {
              newJobs.push({
                user_id: pref.user_id,
                notification_type: 'daily_logging',
                prayer: null,
                local_date: d.localDate,
                scheduled_at: logAt.toISOString(),
                expires_at: new Date(logAt.getTime() + 60 * 60_000).toISOString(),
                deduplication_key: `dailylog:${pref.user_id}:${d.localDate}:h${pref.daily_logging_reminder_hour}`,
                payload: {
                  title: 'Daily prayer record',
                  body: "Have you updated today's prayer record?",
                  url: '/',
                  tag: `dailylog-${d.localDate}`,
                },
              })
            }
          }
        }

        if (newJobs.length > 0) {
          const { error: upsertErr } = await adminClient
            .from('notification_jobs')
            .upsert(newJobs, { onConflict: 'deduplication_key', ignoreDuplicates: true })
          if (!upsertErr) jobsInserted += newJobs.length
        }

        await adminClient
          .from('notification_preferences')
          .update({ jobs_computed_through: localTomorrow.localDate })
          .eq('user_id', pref.user_id)
      }
    }

    // Step B: Claim due jobs atomically and dispatch
    const { data: claimedJobs, error: claimErr } = await adminClient.rpc(
      'claim_due_notification_jobs_srv',
      { p_limit: 50 },
    )
    if (claimErr) {
      return new Response(JSON.stringify({ error: 'claim_failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    let dispatched = 0
    for (const job of claimedJobs ?? []) {
      // Skip follow-up if user already logged that prayer
      if (job.notification_type === 'prayer_followup' && job.prayer && job.local_date) {
        const { data: existingLog } = await adminClient
          .from('prayer_logs')
          .select('id')
          .eq('user_id', job.user_id)
          .eq('local_date', job.local_date)
          .eq('prayer', job.prayer)
          .maybeSingle()

        if (existingLog) {
          await adminClient
            .from('notification_jobs')
            .update({ status: 'cancelled' })
            .eq('id', job.id)
          continue
        }
      }

      const { data: subs } = await adminClient
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('user_id', job.user_id)
        .is('revoked_at', null)

      if (!subs || subs.length === 0) {
        await adminClient
          .from('notification_jobs')
          .update({ status: 'cancelled' })
          .eq('id', job.id)
        continue
      }

      let anySent = false
      let anyRetry = false
      for (const sub of subs) {
        const r = await sendToSubscription(
          adminClient,
          sub,
          (job.payload as Record<string, unknown>) ?? { title: 'Namaz Together', url: '/' },
          job.id,
        )
        if (r.status === 'sent') anySent = true
        if (r.status === 'retry') anyRetry = true
      }

      if (anySent) {
        dispatched += 1
        await adminClient
          .from('notification_jobs')
          .update({ status: 'sent', sent_at: new Date().toISOString() })
          .eq('id', job.id)
      } else if (anyRetry && job.attempt_count < 3) {
        const backoffMs = job.attempt_count * 5 * 60_000
        await adminClient
          .from('notification_jobs')
          .update({
            status: 'pending',
            next_attempt_at: new Date(Date.now() + backoffMs).toISOString(),
          })
          .eq('id', job.id)
      } else {
        await adminClient
          .from('notification_jobs')
          .update({ status: 'failed' })
          .eq('id', job.id)
      }
    }

    return new Response(
      JSON.stringify({
        paused: false,
        jobsInserted,
        claimed: (claimedJobs ?? []).length,
        dispatched,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  }

  return new Response(JSON.stringify({ error: 'invalid_action' }), {
    status: 400,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})

