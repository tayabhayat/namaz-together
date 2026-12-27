import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, KeyRound, ShieldAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  adminArchiveAnnouncement,
  adminGetMetrics,
  adminIssueInvite,
  adminListAnnouncements,
  adminListAuditLogs,
  adminListInvites,
  adminListMembers,
  adminListReports,
  adminPublishAnnouncement,
  adminResolveReport,
  adminRevokeInvite,
  adminSetFeatureFlags,
  adminSetMembershipStatus,
  adminSetRegistrationMode,
} from '@/features/admin/api'
import { useAuth } from '@/features/auth/auth-context'
import { fetchFeatureFlags, type AppFeatureFlags } from '@/features/pwa/feature-flags'
import { toSafeErrorMessage } from '@/lib/errors'

export function AdminPage() {
  const qc = useQueryClient()
  const { accountState } = useAuth()
  const isAdmin = Boolean(accountState?.is_admin)

  const [memberSearch, setMemberSearch] = useState('')
  const [issuedToken, setIssuedToken] = useState<string | null>(null)
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [busy, setBusy] = useState(false)

  const metricsQuery = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: adminGetMetrics,
    enabled: isAdmin,
  })
  const invitesQuery = useQuery({
    queryKey: ['admin-invites'],
    queryFn: adminListInvites,
    enabled: isAdmin,
  })
  const membersQuery = useQuery({
    queryKey: ['admin-members', memberSearch],
    queryFn: () => adminListMembers(memberSearch),
    enabled: isAdmin,
  })
  const reportsQuery = useQuery({
    queryKey: ['admin-reports'],
    queryFn: adminListReports,
    enabled: isAdmin,
  })
  const announcementsQuery = useQuery({
    queryKey: ['admin-announcements'],
    queryFn: adminListAnnouncements,
    enabled: isAdmin,
  })
  const auditQuery = useQuery({
    queryKey: ['admin-audit'],
    queryFn: adminListAuditLogs,
    enabled: isAdmin,
  })
  const flagsQuery = useQuery({
    queryKey: ['feature-flags'],
    queryFn: fetchFeatureFlags,
    enabled: isAdmin,
  })

  if (!isAdmin) {
    return (
      <AppShell title="Administration" subtitle="Restricted area">
        <EmptyState
          title="Administrator permissions required"
          description="Only server-assigned administrators can access moderation tools."
          icon={<ShieldAlert className="h-5 w-5 text-danger-text" aria-hidden="true" />}
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/">Return to Dashboard</Link>
            </Button>
          }
        />
      </AppShell>
    )
  }

  async function refreshAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['admin-metrics'] }),
      qc.invalidateQueries({ queryKey: ['admin-invites'] }),
      qc.invalidateQueries({ queryKey: ['admin-members'] }),
      qc.invalidateQueries({ queryKey: ['admin-reports'] }),
      qc.invalidateQueries({ queryKey: ['admin-announcements'] }),
      qc.invalidateQueries({ queryKey: ['admin-audit'] }),
      qc.invalidateQueries({ queryKey: ['community-announcements'] }),
      qc.invalidateQueries({ queryKey: ['feature-flags'] }),
    ])
  }

  async function handleToggleFeatureFlag(key: keyof AppFeatureFlags, value: boolean) {
    setBusy(true)
    try {
      await adminSetFeatureFlags({ [key]: value })
      await refreshAll()
      toast.success(`Updated ${key.replaceAll('_', ' ')}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleRegistrationMode() {
    const current = metricsQuery.data?.registration_mode ?? 'invite_only'
    const next = current === 'invite_only' ? 'open' : 'invite_only'
    setBusy(true)
    try {
      await adminSetRegistrationMode(next)
      await refreshAll()
      toast.success(`Registration mode switched to ${next.replace('_', ' ')}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleIssueInvite() {
    setBusy(true)
    try {
      const res = await adminIssueInvite(168)
      setIssuedToken(res.token)
      await refreshAll()
      toast.success('Single-use invite created (expires in 7 days)')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handlePublishAnnouncement(e: FormEvent) {
    e.preventDefault()
    if (annTitle.trim().length < 3 || annBody.trim().length < 3) {
      toast.error('Title and message must each be at least 3 characters.')
      return
    }
    setBusy(true)
    try {
      await adminPublishAnnouncement(annTitle, annBody)
      setAnnTitle('')
      setAnnBody('')
      await refreshAll()
      toast.success('Announcement published')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const inviteUrl = issuedToken ? `${window.location.origin}/invite#t=${issuedToken}` : null
  const metrics = metricsQuery.data

  return (
    <AppShell
      title="Administration & Moderation"
      subtitle="Operational controls only. Administrators never see private prayer or Qaza records."
    >
      <div className="space-y-6">
        {metricsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : metricsQuery.isError || !metrics ? (
          <ErrorState
            description="Couldn't load administrative metrics."
            onRetry={() => void metricsQuery.refetch()}
          />
        ) : (
          <section
            aria-label="Aggregate operational metrics"
            className="grid grid-cols-2 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface sm:grid-cols-5 sm:divide-x sm:divide-y-0"
          >
            <div className="p-4">
              <p className="text-xs text-text-muted">Active members</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text">
                {metrics.active_members}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-text-muted">Pending onboarding</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text">
                {metrics.pending_onboarding}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-text-muted">Suspended</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text">
                {metrics.suspended_members}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-text-muted">Open reports</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold tracking-tight text-text">
                {metrics.open_reports}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-text-muted">Registration mode</p>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge variant={metrics.registration_mode === 'open' ? 'completed' : 'warning'}>
                  {metrics.registration_mode === 'open' ? 'Open signup' : 'Invite only'}
                </Badge>
              </div>
            </div>
          </section>
        )}

        {/* Access Mode & Announcements */}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Card>
            <CardHeader>
              <CardTitle>Registration Access &amp; Invitations</CardTitle>
              <CardDescription className="text-xs">
                Switch between open registration and invite-only mode anytime. Invite tokens expire
                after 7 days and work once.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  isLoading={busy}
                  onClick={() => void handleIssueInvite()}
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Issue registration invite
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleToggleRegistrationMode()}
                >
                  Switch to{' '}
                  {metrics?.registration_mode === 'invite_only' ? 'Open signup' : 'Invite only'}
                </Button>
              </div>

              {inviteUrl ? (
                <div className="rounded-[var(--radius-control)] border border-primary/30 bg-primary-subtle/50 p-3 space-y-2 text-xs">
                  <p className="font-medium text-text">One-time invite link (shown once):</p>
                  <code className="block break-all rounded bg-surface p-2 text-[11px] text-text">
                    {inviteUrl}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard?.writeText(inviteUrl)
                      toast.success('Invite link copied')
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy invite link
                  </Button>
                </div>
              ) : null}

              {(invitesQuery.data?.length ?? 0) > 0 ? (
                <ul className="divide-y divide-border text-xs">
                  {invitesQuery.data?.slice(0, 8).map((inv) => {
                    const active = !inv.used_at && !inv.revoked_at
                    return (
                      <li key={inv.id} className="flex items-center justify-between gap-2 py-2">
                        <span className="tabular-nums text-text-muted">
                          {inv.used_at
                            ? `Redeemed ${inv.used_at.slice(0, 10)}`
                            : inv.revoked_at
                              ? `Revoked ${inv.revoked_at.slice(0, 10)}`
                              : `Active · expires ${inv.expires_at.slice(0, 10)}`}
                        </span>
                        {active ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() =>
                              void adminRevokeInvite(inv.id)
                                .then(refreshAll)
                                .then(() => toast.success('Invitation revoked'))
                                .catch((e) => toast.error(toSafeErrorMessage(e)))
                            }
                          >
                            Revoke
                          </Button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Community Announcements</CardTitle>
              <CardDescription className="text-xs">
                Published notices appear on the Dashboard and Community pages for active members.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handlePublishAnnouncement} noValidate>
              <CardContent className="space-y-3">
                <FormField id="ann-title" label="Announcement title" required>
                  <Input
                    id="ann-title"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Ramadan schedule note"
                    maxLength={120}
                  />
                </FormField>
                <FormField id="ann-body" label="Message" required>
                  <textarea
                    id="ann-body"
                    rows={3}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    maxLength={2000}
                    className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface p-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                  />
                </FormField>

                {(announcementsQuery.data?.length ?? 0) > 0 ? (
                  <ul className="divide-y divide-border pt-2 text-xs">
                    {announcementsQuery.data?.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-2 py-2">
                        <span className="truncate font-medium text-text">{a.title}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            void adminArchiveAnnouncement(a.id)
                              .then(refreshAll)
                              .then(() => toast.success('Announcement archived'))
                          }
                        >
                          Archive
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </CardContent>
              <CardFooter className="justify-end">
                <Button type="submit" size="sm" isLoading={busy}>
                  Publish announcement
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>

        {/* Runtime Release & Notification Rollout Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Release &amp; Notification Controls</CardTitle>
            <CardDescription className="text-xs">
              Pause background push dispatch or toggle V2 feature rollouts immediately without
              redeploying.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {flagsQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    {
                      key: 'push_scheduler_enabled',
                      label: 'Background push scheduler',
                      desc: 'Allow pg_cron + Edge Function push dispatch.',
                    },
                    {
                      key: 'push_notifications_enabled',
                      label: 'Push device registration',
                      desc: 'Allow members to subscribe browsers to Web Push.',
                    },
                    {
                      key: 'pwa_install_prompts_enabled',
                      label: 'PWA install prompts',
                      desc: 'Show optional Home Screen install card.',
                    },
                    {
                      key: 'circle_progress_v2_enabled',
                      label: 'Circle progress dashboard',
                      desc: 'Daily, weekly, and monthly circle progress views.',
                    },
                    {
                      key: 'friends_feed_enabled',
                      label: 'Friends updates feed',
                      desc: 'Consented updates and supportive reactions.',
                    },
                    {
                      key: 'motivational_features_enabled',
                      label: 'Recaps & milestones',
                      desc: 'Weekly personal recaps, milestones, and share cards.',
                    },
                  ] as const
                ).map((item) => {
                  const checked = flagsQuery.data?.[item.key] ?? true
                  return (
                    <div
                      key={item.key}
                      className="flex items-start justify-between gap-3 rounded-[var(--radius-control)] border border-border bg-surface-subtle/50 p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <label
                          htmlFor={`flag-${item.key}`}
                          className="text-xs font-semibold text-text cursor-pointer"
                        >
                          {item.label}
                        </label>
                        <p className="text-[11px] text-text-muted">{item.desc}</p>
                      </div>
                      <Switch
                        id={`flag-${item.key}`}
                        checked={checked}
                        disabled={busy}
                        onCheckedChange={(v) => void handleToggleFeatureFlag(item.key, v)}
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Member Management */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Member Management</CardTitle>
                <CardDescription className="text-xs">
                  Manage account status without viewing private worship records.
                </CardDescription>
              </div>
              <Input
                aria-label="Filter members"
                placeholder="Filter by username or name"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="w-full sm:w-60"
              />
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(membersQuery.data ?? []).map((m) => (
                  <TableRow key={m.user_id}>
                    <TableCell>
                      <span className="font-medium">{m.display_name}</span>{' '}
                      <span className="text-xs text-text-muted">@{m.username}</span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          m.status === 'active'
                            ? 'completed'
                            : m.status === 'suspended'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {m.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-text-muted">
                      {m.is_admin ? 'Admin' : 'Member'}
                    </TableCell>
                    <TableCell>
                      {m.user_id !== accountState?.user_id &&
                      (m.status === 'active' || m.status === 'suspended') ? (
                        <Button
                          type="button"
                          size="sm"
                          variant={m.status === 'active' ? 'outline' : 'primary'}
                          disabled={busy}
                          onClick={() =>
                            void adminSetMembershipStatus(
                              m.user_id,
                              m.status === 'active' ? 'suspended' : 'active',
                            )
                              .then(refreshAll)
                              .then(() =>
                                toast.success(
                                  m.status === 'active' ? 'Member suspended' : 'Member reactivated',
                                ),
                              )
                              .catch((e) => toast.error(toSafeErrorMessage(e)))
                          }
                        >
                          {m.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </Button>
                      ) : (
                        <span className="text-xs text-text-muted">&ndash;</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Moderation Reports Queue & Audit Log */}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Card>
            <CardHeader>
              <CardTitle>Moderation Reports</CardTitle>
              <CardDescription className="text-xs">
                Review and resolve reports submitted by members.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(reportsQuery.data?.length ?? 0) === 0 ? (
                <p className="text-xs text-text-muted">No reports submitted.</p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {reportsQuery.data?.map((rep) => (
                    <li key={rep.id} className="space-y-2 py-3 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-text">
                          @{rep.reporter_username} reported @{rep.target_username}
                        </span>
                        <Badge variant={rep.status === 'open' ? 'warning' : 'neutral'}>
                          {rep.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-text-muted">{rep.reason}</p>
                      {rep.status === 'open' ? (
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void adminResolveReport(rep.id, 'resolved', 'Reviewed by admin')
                                .then(refreshAll)
                                .then(() => toast.success('Report resolved'))
                            }
                          >
                            Mark resolved
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              void adminResolveReport(rep.id, 'dismissed', 'Dismissed by admin')
                                .then(refreshAll)
                                .then(() => toast.success('Report dismissed'))
                            }
                          >
                            Dismiss
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Audit Log</CardTitle>
              <CardDescription className="text-xs">
                Administrative actions only. Prayer records and secrets are never logged.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(auditQuery.data?.length ?? 0) === 0 ? (
                <p className="text-xs text-text-muted">No administrative actions recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border text-xs">
                  {auditQuery.data?.slice(0, 12).map((row) => (
                    <li key={row.id} className="flex items-center justify-between gap-2 py-2">
                      <div>
                        <span className="font-medium text-text">{row.action}</span>{' '}
                        <span className="text-text-muted">by @{row.actor_username}</span>
                      </div>
                      <span className="tabular-nums text-text-muted">
                        {row.created_at.slice(0, 16).replace('T', ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  )
}
