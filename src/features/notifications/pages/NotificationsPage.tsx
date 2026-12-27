import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  BellOff,
  CheckCheck,
  Laptop,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_PUSH_PREFERENCES,
  fetchPushPreferences,
  listMyNotifications,
  listMyPushDevices,
  markAllNotificationsRead,
  markNotificationRead,
  registerPushDevice,
  revokePushDevice,
  sendTestPush,
  updatePushPreferences,
  type PushNotificationPreferences,
} from '@/features/notifications/api'
import {
  detectPushSupport,
  getCurrentPushEndpoint,
  subscribeBrowserToPush,
} from '@/features/notifications/push'
import { PRAYER_LABELS, PRAYERS } from '@/features/prayers/domain/prayer-analytics'
import { usePwa } from '@/features/pwa/pwa-context'
import { toSafeErrorMessage } from '@/lib/errors'

const OFFSET_OPTIONS = [
  { value: 0, label: 'At prayer time' },
  { value: 5, label: '5 minutes before' },
  { value: 10, label: '10 minutes before' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
] as const

const FOLLOW_UP_OPTIONS = [15, 30, 45, 60] as const

function safeInternalPath(raw: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null
  return trimmed
}

export function NotificationsPage() {
  const qc = useQueryClient()
  const { isIos, isStandalone, isOnline } = usePwa()

  const notifQuery = useQuery({ queryKey: ['my-notifications'], queryFn: listMyNotifications })
  const prefsQuery = useQuery({
    queryKey: ['push-preferences'],
    queryFn: fetchPushPreferences,
  })
  const endpointQuery = useQuery({
    queryKey: ['current-push-endpoint'],
    queryFn: getCurrentPushEndpoint,
  })
  const devicesQuery = useQuery({
    queryKey: ['my-push-devices', endpointQuery.data ?? null],
    queryFn: () => listMyPushDevices(endpointQuery.data ?? null),
  })

  const [prefs, setPrefs] = useState<PushNotificationPreferences>(DEFAULT_PUSH_PREFERENCES)
  const [saving, setSaving] = useState(false)
  const [subscribing, setSubscribing] = useState(false)
  const [testing, setTesting] = useState(false)
  const [setupDismissed, setSetupDismissed] = useState(false)
  const [browserPermission, setBrowserPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  )

  useEffect(() => {
    if (prefsQuery.data) setPrefs(prefsQuery.data)
  }, [prefsQuery.data])

  const pushSupport = detectPushSupport({ isIos, isStandalone })
  const activeDevices = devicesQuery.data ?? []
  const currentDeviceSubscribed = activeDevices.some((d) => d.is_current)

  async function handleEnablePush() {
    if (!isOnline) {
      toast.error('Connect to the internet to enable notifications on this device.')
      return
    }
    if (pushSupport !== 'supported') {
      toast.info('Web Push is not supported in this browser state.')
      return
    }
    setSubscribing(true)
    try {
      const permission = await Notification.requestPermission()
      setBrowserPermission(permission)
      if (permission !== 'granted') {
        toast.info('Browser notification permission was not granted.')
        return
      }
      const sub = await subscribeBrowserToPush()
      await registerPushDevice(sub)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['current-push-endpoint'] }),
        qc.invalidateQueries({ queryKey: ['my-push-devices'] }),
        qc.invalidateQueries({ queryKey: ['push-preferences'] }),
      ])
      toast.success('Prayer notifications enabled on this device')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSubscribing(false)
    }
  }

  async function handleRemoveDevice(id: string, isCurrent: boolean) {
    try {
      await revokePushDevice(id)
      if (isCurrent && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/')
        const sub = await reg?.pushManager?.getSubscription()
        await sub?.unsubscribe().catch(() => undefined)
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['current-push-endpoint'] }),
        qc.invalidateQueries({ queryKey: ['my-push-devices'] }),
      ])
      toast.success('Device removed from push notifications')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    }
  }

  async function handleSendTest() {
    if (!isOnline) {
      toast.error('Connect to the internet to send a test notification.')
      return
    }
    setTesting(true)
    try {
      const res = await sendTestPush()
      if (res.sent > 0) {
        toast.success(`Test notification sent to ${res.sent} device${res.sent === 1 ? '' : 's'}`)
      } else {
        toast.info('No active device received the test notification. Try re-enabling this device.')
      }
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setTesting(false)
    }
  }

  async function handleSavePrefs() {
    setSaving(true)
    try {
      const updated = await updatePushPreferences(prefs)
      setPrefs(updated)
      await qc.invalidateQueries({ queryKey: ['push-preferences'] })
      toast.success('Notification preferences saved')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead()
      await qc.invalidateQueries({ queryKey: ['my-notifications'] })
      toast.success('All notifications marked read')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    }
  }

  const notifications = notifQuery.data ?? []
  const unreadCount = notifications.filter((n) => !n.read_at).length

  return (
    <AppShell
      title="Notifications & Reminders"
      subtitle="In-app updates, background prayer push notifications, and connected devices."
    >
      <div className="space-y-6">
        {/* Contextual Permission Setup Prompt */}
        {!setupDismissed && !currentDeviceSubscribed ? (
          <Card className="border-primary/25 bg-primary-subtle/30">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary-text" aria-hidden="true" />
                <CardTitle>Enable prayer reminders</CardTitle>
              </div>
              <CardDescription className="text-xs text-text">
                Get notified when it is time to pray, even when Namaz Together is closed on
                supported devices.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-text-muted">
              {pushSupport === 'ios_needs_homescreen' ? (
                <div className="rounded-[var(--radius-control)] border border-border bg-surface p-3">
                  <p className="font-medium text-text">Home Screen installation required on iOS</p>
                  <p className="mt-1">
                    On iPhone and iPad, Safari requires adding Namaz Together to your Home Screen
                    before background notifications can be enabled.{' '}
                    <Link to="/help" className="font-medium text-primary-text hover:underline">
                      See installation steps
                    </Link>
                    .
                  </p>
                </div>
              ) : pushSupport === 'unsupported' ? (
                <p>
                  Background Web Push is not supported in this browser. In-app notifications will
                  still appear here when you open Namaz Together.
                </p>
              ) : pushSupport === 'missing_vapid' ? (
                <p>
                  Background Web Push keys are not configured for this environment yet. In-app
                  notifications remain active.
                </p>
              ) : browserPermission === 'denied' ? (
                <div className="rounded-[var(--radius-control)] border border-border bg-surface p-3">
                  <p className="font-medium text-text">Notifications are blocked in browser settings</p>
                  <p className="mt-1">
                    To allow reminders, open your browser site permissions for this page, set
                    Notifications to <strong>Allow</strong>, and reload.
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={subscribing || !isOnline}
                    onClick={() => void handleEnablePush()}
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    {subscribing ? 'Enabling…' : 'Enable notifications'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSetupDismissed(true)}
                  >
                    Not now
                  </Button>
                  <a
                    href="#notification-preferences"
                    className="inline-flex min-h-11 items-center px-2 text-xs font-medium text-primary-text hover:underline"
                  >
                    Manage preferences
                  </a>
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Notification Inbox */}
          <Card className="lg:col-span-6">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CardTitle>In-app inbox</CardTitle>
                  {unreadCount > 0 ? (
                    <Badge variant="completed" className="tabular-nums">
                      {unreadCount} unread
                    </Badge>
                  ) : null}
                </div>
                {unreadCount > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleMarkAllRead()}
                  >
                    <CheckCheck className="h-4 w-4" aria-hidden="true" />
                    Mark all read
                  </Button>
                ) : null}
              </div>
              <CardDescription className="text-xs">
                Account updates, circle invitations, and encouragement reactions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {notifQuery.isLoading ? (
                <Skeleton className="h-36 w-full" />
              ) : notifQuery.isError ? (
                <ErrorState
                  description="Couldn't load notifications."
                  onRetry={() => void notifQuery.refetch()}
                />
              ) : notifications.length === 0 ? (
                <EmptyState
                  title="No notifications yet"
                  description="Circle invitations, encouragement reactions, and announcements appear here."
                  icon={<Bell className="h-4 w-4" aria-hidden="true" />}
                />
              ) : (
                <ul className="divide-y divide-border">
                  {notifications.map((n) => {
                    const target = safeInternalPath(n.link_path)
                    return (
                      <li
                        key={n.id}
                        className="flex items-start justify-between gap-3 py-3 first:pt-0"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-text">{n.title}</p>
                            {!n.read_at ? <Badge variant="completed">New</Badge> : null}
                          </div>
                          <p className="text-xs text-text-muted">{n.body}</p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-text-muted">
                            <span className="tabular-nums">
                              {n.created_at.slice(0, 16).replace('T', ' ')} UTC
                            </span>
                            {target ? (
                              <Link
                                to={target}
                                className="font-medium text-primary-text hover:underline"
                              >
                                Open
                              </Link>
                            ) : null}
                          </div>
                        </div>
                        {!n.read_at ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              void markNotificationRead(n.id).then(() =>
                                qc.invalidateQueries({ queryKey: ['my-notifications'] }),
                              )
                            }
                          >
                            Mark read
                          </Button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Preferences & Multi-Device Push */}
          <div id="notification-preferences" className="space-y-6 lg:col-span-6">
            <Card>
              <CardHeader>
                <CardTitle>Prayer reminder preferences</CardTitle>
                <CardDescription className="text-xs">
                  Scheduled in your selected timezone using your calculation method. Best-effort
                  delivery; Focus or battery saver modes may delay alerts.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-text">Background push notifications</p>
                    <p className="text-xs text-text-muted">
                      Master switch for scheduled Web Push alerts across your devices.
                    </p>
                  </div>
                  <Switch
                    checked={prefs.push_enabled}
                    onCheckedChange={(v) => setPrefs((p) => ({ ...p, push_enabled: v }))}
                    aria-label="Enable background push notifications"
                  />
                </div>

                <div className="border-t border-border pt-4 space-y-2">
                  <p className="text-xs font-medium text-text">Prayers to notify</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {PRAYERS.map((prayer) => (
                      <label
                        key={prayer}
                        className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface-subtle/50 px-3 py-2 text-xs font-medium text-text cursor-pointer"
                      >
                        <span>{PRAYER_LABELS[prayer]}</span>
                        <Switch
                          checked={prefs.prayers[prayer]}
                          onCheckedChange={(v) =>
                            setPrefs((p) => ({
                              ...p,
                              prayers: { ...p.prayers, [prayer]: v },
                            }))
                          }
                          aria-label={`${PRAYER_LABELS[prayer]} reminder`}
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="offset-select" className="text-xs font-medium text-text">
                      Reminder timing
                    </label>
                    <select
                      id="offset-select"
                      value={prefs.offset_minutes}
                      onChange={(e) =>
                        setPrefs((p) => ({
                          ...p,
                          offset_minutes: Number(e.target.value) as 0 | 5 | 10 | 15 | 30,
                        }))
                      }
                      className="h-11 min-h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      {OFFSET_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="daily-log-hour" className="text-xs font-medium text-text">
                      Daily check-in hour
                    </label>
                    <select
                      id="daily-log-hour"
                      disabled={!prefs.daily_logging_reminder_enabled}
                      value={prefs.daily_logging_reminder_hour}
                      onChange={(e) =>
                        setPrefs((p) => ({
                          ...p,
                          daily_logging_reminder_hour: Number(e.target.value),
                        }))
                      }
                      className="h-11 min-h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm text-text disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      {Array.from({ length: 24 }).map((_, h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-3 border-t border-border pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-text">Follow-up if unlogged</p>
                      <p className="text-xs text-text-muted">
                        Gentle reminder after prayer time if you haven&apos;t logged it yet.
                      </p>
                    </div>
                    <Switch
                      checked={prefs.follow_up_enabled}
                      onCheckedChange={(v) => setPrefs((p) => ({ ...p, follow_up_enabled: v }))}
                      aria-label="Follow-up reminder if unlogged"
                    />
                  </div>

                  {prefs.follow_up_enabled ? (
                    <div className="flex items-center gap-2 pl-1">
                      <span className="text-xs text-text-muted">Remind after:</span>
                      <select
                        aria-label="Follow-up delay"
                        value={prefs.follow_up_minutes}
                        onChange={(e) =>
                          setPrefs((p) => ({
                            ...p,
                            follow_up_minutes: Number(e.target.value) as 15 | 30 | 45 | 60,
                          }))
                        }
                        className="h-11 min-h-11 rounded-[var(--radius-control)] border border-border bg-surface px-3 text-xs text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                      >
                        {FOLLOW_UP_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m} minutes
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-text">Daily prayer record check-in</p>
                      <p className="text-xs text-text-muted">
                        Ask &ldquo;Have you updated today&apos;s prayer record?&rdquo; once a day.
                      </p>
                    </div>
                    <Switch
                      checked={prefs.daily_logging_reminder_enabled}
                      onCheckedChange={(v) =>
                        setPrefs((p) => ({ ...p, daily_logging_reminder_enabled: v }))
                      }
                      aria-label="Daily prayer record check-in"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-text">Community &amp; circles</p>
                      <p className="text-xs text-text-muted">
                        Circle invitations, reactions, and important announcements.
                      </p>
                    </div>
                    <Switch
                      checked={prefs.community_enabled}
                      onCheckedChange={(v) => setPrefs((p) => ({ ...p, community_enabled: v }))}
                      aria-label="Community notifications"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-text">Weekly personal recap</p>
                      <p className="text-xs text-text-muted">
                        Optional summary of your completed week.
                      </p>
                    </div>
                    <Switch
                      checked={prefs.weekly_recap_enabled}
                      onCheckedChange={(v) => setPrefs((p) => ({ ...p, weekly_recap_enabled: v }))}
                      aria-label="Weekly personal recap"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-text">Milestone celebrations</p>
                      <p className="text-xs text-text-muted">
                        Subtle in-app celebration when you reach a personal milestone.
                      </p>
                    </div>
                    <Switch
                      checked={prefs.celebrations_enabled}
                      onCheckedChange={(v) => setPrefs((p) => ({ ...p, celebrations_enabled: v }))}
                      aria-label="Milestone celebrations"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-text">Quiet hours</p>
                      <p className="text-xs text-text-muted">
                        Skip scheduled push alerts between {prefs.quiet_hours_start}:00 and{' '}
                        {prefs.quiet_hours_end}:00.
                      </p>
                    </div>
                    <Switch
                      checked={prefs.quiet_hours_enabled}
                      onCheckedChange={(v) => setPrefs((p) => ({ ...p, quiet_hours_enabled: v }))}
                      aria-label="Quiet hours"
                    />
                  </div>
                </div>
              </CardContent>
              <CardFooter className="border-t border-border pt-4">
                <Button
                  type="button"
                  disabled={saving || !isOnline}
                  onClick={() => void handleSavePrefs()}
                >
                  {saving ? 'Saving…' : 'Save preferences'}
                </Button>
              </CardFooter>
            </Card>

            {/* Connected Devices */}
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>Connected devices</CardTitle>
                  <CardDescription className="text-xs">
                    Signing out automatically removes the current browser&apos;s push subscription.
                  </CardDescription>
                </div>
                {activeDevices.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={testing || !isOnline}
                    onClick={() => void handleSendTest()}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {testing ? 'Sending…' : 'Send test notification'}
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-3">
                {devicesQuery.isLoading ? (
                  <Skeleton className="h-16 w-full" />
                ) : activeDevices.length === 0 ? (
                  <EmptyState
                    title="No push devices registered"
                    description="Enable notifications above on any supported phone or desktop browser."
                    icon={<BellOff className="h-4 w-4" aria-hidden="true" />}
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {activeDevices.map((d) => {
                      const IsPhone =
                        d.device_label.includes('iPhone') || d.device_label.includes('Android')
                      return (
                        <li
                          key={d.id}
                          className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {IsPhone ? (
                              <Smartphone className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                            ) : (
                              <Laptop className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-medium text-text">
                                  {d.device_label}
                                </span>
                                {d.is_current ? <Badge variant="completed">This device</Badge> : null}
                              </div>
                              <p className="text-[11px] text-text-muted tabular-nums">
                                Added {d.created_at.slice(0, 10)}
                                {d.last_success_at
                                  ? ` · Last sent ${d.last_success_at.slice(0, 10)}`
                                  : ''}
                              </p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove ${d.device_label}`}
                            onClick={() => void handleRemoveDevice(d.id, d.is_current)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
