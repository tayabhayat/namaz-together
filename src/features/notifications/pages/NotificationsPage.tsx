import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_REMINDER_PREFERENCES,
  fetchReminderPreferences,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  saveReminderPreferences,
  type ReminderPreferences,
} from '@/features/notifications/api'
import { PRAYER_LABELS, PRAYERS } from '@/features/prayers/domain/prayer-analytics'
import { toSafeErrorMessage } from '@/lib/errors'

export function NotificationsPage() {
  const qc = useQueryClient()
  const notifQuery = useQuery({ queryKey: ['my-notifications'], queryFn: listMyNotifications })
  const prefsQuery = useQuery({
    queryKey: ['reminder-preferences'],
    queryFn: fetchReminderPreferences,
  })

  const [prefs, setPrefs] = useState<ReminderPreferences>(DEFAULT_REMINDER_PREFERENCES)
  const [saving, setSaving] = useState(false)
  const [browserPermission, setBrowserPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  )

  useEffect(() => {
    if (prefsQuery.data) setPrefs(prefsQuery.data)
  }, [prefsQuery.data])

  async function handleSavePrefs() {
    setSaving(true)
    try {
      await saveReminderPreferences(prefs)
      await qc.invalidateQueries({ queryKey: ['reminder-preferences'] })
      toast.success('Reminder preferences saved')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleRequestBrowserPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.info('Browser notifications are not supported on this device.')
      return
    }
    const result = await Notification.requestPermission()
    setBrowserPermission(result)
    if (result === 'granted') {
      setPrefs((prev) => ({ ...prev, browser_enabled: true }))
      toast.success('Browser notification permission granted')
    } else {
      setPrefs((prev) => ({ ...prev, browser_enabled: false }))
      toast.info('Browser notifications stay off. In-site reminders still work.')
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
      subtitle="In-app updates and prayer reminder preferences."
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Notification Inbox */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle>Notifications</CardTitle>
                {unreadCount > 0 ? (
                  <Badge variant="completed" className="tabular-nums">
                    {unreadCount} unread
                  </Badge>
                ) : null}
              </div>
              {unreadCount > 0 ? (
                <Button type="button" variant="outline" size="sm" onClick={() => void handleMarkAllRead()}>
                  <CheckCheck className="h-4 w-4" aria-hidden="true" />
                  Mark all read
                </Button>
              ) : null}
            </div>
            <CardDescription className="text-xs">
              Updates never include private prayer records from other members.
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
                description="Encouragement reactions and account updates appear here."
                icon={<Bell className="h-4 w-4" aria-hidden="true" />}
              />
            ) : (
              <ul className="divide-y divide-border">
                {notifications.map((n) => (
                  <li key={n.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-text">{n.title}</p>
                        {!n.read_at ? <Badge variant="completed">New</Badge> : null}
                      </div>
                      <p className="text-xs text-text-muted">{n.body}</p>
                      <p className="tabular-nums text-[11px] text-text-muted">
                        {n.created_at.slice(0, 16).replace('T', ' ')} UTC
                      </p>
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
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Reminder Preferences — flattened hairline-divided list */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Reminder Preferences</CardTitle>
            <CardDescription className="text-xs">
              Choose which prayers trigger a reminder while this site is open.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="divide-y divide-border border-y border-border">
              <div className="flex items-start justify-between gap-4 py-3.5">
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="rem-insite" className="text-sm font-medium text-text">
                    In-site prayer reminders
                  </label>
                  <p className="text-xs text-text-muted">
                    Shows a notice in the app when a prayer window starts.
                  </p>
                </div>
                <Switch
                  id="rem-insite"
                  checked={prefs.in_site_enabled}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, in_site_enabled: checked }))
                  }
                />
              </div>

              <div className="space-y-2.5 py-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <label htmlFor="rem-browser" className="text-sm font-medium text-text">
                      Browser alerts (optional)
                    </label>
                    <p className="text-xs text-text-muted">
                      Permission: <strong className="font-medium text-text">{browserPermission}</strong>
                    </p>
                  </div>
                  <Switch
                    id="rem-browser"
                    checked={prefs.browser_enabled && browserPermission === 'granted'}
                    disabled={browserPermission !== 'granted'}
                    onCheckedChange={(checked) =>
                      setPrefs((prev) => ({ ...prev, browser_enabled: checked }))
                    }
                  />
                </div>
                {browserPermission !== 'granted' && browserPermission !== 'unsupported' ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleRequestBrowserPermission()}
                  >
                    Allow browser notifications
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <p className="pb-1 text-xs font-medium text-text-muted">Per prayer</p>
              <div className="divide-y divide-border border-y border-border">
                {PRAYERS.map((p) => (
                  <div key={p} className="flex items-center justify-between py-2.5">
                    <label htmlFor={`rem-p-${p}`} className="text-sm text-text">
                      {PRAYER_LABELS[p]}
                    </label>
                    <Switch
                      id={`rem-p-${p}`}
                      checked={prefs.prayers[p]}
                      onCheckedChange={(checked) =>
                        setPrefs((prev) => ({
                          ...prev,
                          prayers: { ...prev.prayers, [p]: checked },
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            <p className="text-xs leading-relaxed text-text-muted">
              Web reminders work while Namaz Together is open in your browser. Delivery isn&apos;t
              guaranteed once the tab is closed.
            </p>
          </CardContent>
          <CardFooter className="justify-end">
            <Button type="button" size="sm" isLoading={saving} onClick={() => void handleSavePrefs()}>
              Save preferences
            </Button>
          </CardFooter>
        </Card>
      </div>
    </AppShell>
  )
}
