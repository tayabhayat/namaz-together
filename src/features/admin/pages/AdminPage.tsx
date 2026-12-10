import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, KeyRound, ShieldAlert, Volume2 } from 'lucide-react'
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
  adminSetMembershipStatus,
  adminSetRegistrationMode,
} from '@/features/admin/api'
import { useAuth } from '@/features/auth/auth-context'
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

  if (!isAdmin) {
    return (
      <AppShell title="Administration" subtitle="Restricted area">
        <EmptyState
          title="Administrator permissions required"
          description="Only server-assigned administrators can access operational moderation tools."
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
    ])
  }

  async function handleToggleRegistrationMode() {
    const current = metricsQuery.data?.registration_mode ?? 'invite_only'
    const next = current === 'invite_only' ? 'open' : 'invite_only'
    setBusy(true)
    try {
      await adminSetRegistrationMode(next)
      await refreshAll()
      toast.success(`Registration mode updated to ${next.replace('_', ' ')}`)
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
      toast.success('Single-use registration invite generated (expires in 7 days)')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handlePublishAnnouncement(e: FormEvent) {
    e.preventDefault()
    if (annTitle.trim().length < 3 || annBody.trim().length < 3) {
      toast.error('Title and body must each be at least 3 characters.')
      return
    }
    setBusy(true)
    try {
      await adminPublishAnnouncement(annTitle, annBody)
      setAnnTitle('')
      setAnnBody('')
      await refreshAll()
      toast.success('Community announcement published')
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
      subtitle="Aggregate operational controls only — administrators never have access to private prayer or Qaza records"
    >
      <div className="space-y-6">
        {metricsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : metricsQuery.isError || !metrics ? (
          <ErrorState
            description="Unable to load administrative metrics."
            onRetry={() => void metricsQuery.refetch()}
          />
        ) : (
          <section
            aria-label="Aggregate operational metrics"
            className="grid grid-cols-2 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface shadow-[var(--shadow-sm)] sm:grid-cols-5 sm:divide-x sm:divide-y-0"
          >
            <div className="p-4">
              <p className="text-xs text-text-muted">Active members</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-text">
                {metrics.active_members}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-text-muted">Pending onboarding</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-text">
                {metrics.pending_onboarding}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-text-muted">Suspended</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-text">
                {metrics.suspended_members}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-text-muted">Open reports</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-text">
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

        {/* Access Mode & Registration Invitations */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Registration Access &amp; Invitations</CardTitle>
              <CardDescription>
                Default is open registration; switch to invite-only anytime. Tokens are 256-bit
                random, SHA-256 hashed, expiring, and single-use.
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
                  <p className="font-medium text-text">
                    One-time invite link (copied via fragment, never logged):
                  </p>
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

          {/* Community Announcements */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-primary-text" aria-hidden="true" />
                <CardTitle>Community Announcements</CardTitle>
              </div>
              <CardDescription>
                Published announcements appear calmly on the Community page for active members.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handlePublishAnnouncement} noValidate>
              <CardContent className="space-y-3">
                <FormField id="ann-title" label="Announcement title" required>
                  <Input
                    id="ann-title"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="e.g. Ramadan reminder"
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

        {/* Member Management */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Member Management</CardTitle>
                <CardDescription>
                  Membership status administration only (no access to private worship data).
                </CardDescription>
              </div>
              <Input
                aria-label="Filter members"
                placeholder="Filter by username or name"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="w-60"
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
                        <span className="text-xs text-text-muted">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Moderation Reports Queue & Audit Log */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Moderation Reports Queue</CardTitle>
              <CardDescription>Review and resolve member-submitted reports.</CardDescription>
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
              <CardTitle>Operational Audit Log</CardTitle>
              <CardDescription>
                Administrative actions only — never logs raw prayer data or secrets.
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

