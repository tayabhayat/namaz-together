import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Copy, KeyRound, LogOut, Trash2, UserMinus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import { fetchMySettings } from '@/features/auth/api'
import {
  deleteCircle,
  issueCircleInvite,
  leaveOrRemoveCircleMember,
  listCircleInvites,
  listCircleProgress,
  revokeCircleInvite,
  setMyCircleSharing,
  transferCircleOwnership,
} from '@/features/circles/api'
import { MemberAvatar } from '@/features/community/components/MemberAvatar'
import { SharedProgressView } from '@/features/community/components/SharedProgressView'
import { getLocalDateInTimeZone, resolveTimeZone } from '@/features/prayers/domain/date-utils'
import { toSafeErrorMessage } from '@/lib/errors'

export function CircleDetailPage() {
  const { id: circleId = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])

  const detailQuery = useQuery({
    queryKey: ['circle-detail', circleId, today],
    queryFn: () => listCircleProgress(circleId, today),
    enabled: Boolean(circleId),
    retry: false,
  })

  const isOwner = detailQuery.data?.my_role === 'owner'

  const invitesQuery = useQuery({
    queryKey: ['circle-invites', circleId],
    queryFn: () => listCircleInvites(circleId),
    enabled: Boolean(circleId) && isOwner,
  })

  const [busy, setBusy] = useState(false)
  const [issuedToken, setIssuedToken] = useState<string | null>(null)

  const detail = detailQuery.data

  async function handleToggleSharing(next: boolean) {
    if (!detail) return
    setBusy(true)
    try {
      await setMyCircleSharing(detail.id, next)
      await qc.invalidateQueries({ queryKey: ['circle-detail', circleId] })
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success(next ? 'Circle sharing enabled' : 'Circle sharing disabled')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleIssueInvite() {
    if (!detail) return
    setBusy(true)
    try {
      const res = await issueCircleInvite(detail.id, 168)
      setIssuedToken(res.token)
      await qc.invalidateQueries({ queryKey: ['circle-invites', circleId] })
      toast.success('Single-use invite created (expires in 7 days)')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    setBusy(true)
    try {
      await revokeCircleInvite(inviteId)
      await qc.invalidateQueries({ queryKey: ['circle-invites', circleId] })
      toast.success('Invitation revoked')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleRemoveOrLeave(targetUsername?: string) {
    if (!detail) return
    setBusy(true)
    try {
      await leaveOrRemoveCircleMember(detail.id, targetUsername)
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      if (!targetUsername) {
        toast.success('Left circle')
        navigate('/circles', { replace: true })
      } else {
        await qc.invalidateQueries({ queryKey: ['circle-detail', circleId] })
        toast.success(`Removed @${targetUsername}`)
      }
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleTransferOwnership(newOwnerUsername: string) {
    if (!detail) return
    setBusy(true)
    try {
      await transferCircleOwnership(detail.id, newOwnerUsername)
      await qc.invalidateQueries({ queryKey: ['circle-detail', circleId] })
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success(`Ownership transferred to @${newOwnerUsername}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteCircle() {
    if (!detail) return
    setBusy(true)
    try {
      await deleteCircle(detail.id)
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success('Circle deleted')
      navigate('/circles', { replace: true })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const inviteUrl = issuedToken ? `${window.location.origin}/circles#t=${issuedToken}` : null

  return (
    <AppShell
      title={detail ? detail.name : 'Private Circle'}
      subtitle={detail?.description || 'Members listed alphabetically, never ranked.'}
    >
      <div className="space-y-6">
        <Button asChild variant="ghost" size="sm">
          <Link to="/circles">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Circles
          </Link>
        </Button>

        {detailQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : detailQuery.isError || !detail ? (
          <EmptyState
            title="Circle unavailable"
            description="You aren't a member of this circle, or it no longer exists."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/circles">Return to Circles</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* Members & Circle Sharing in one unified panel */}
            <section
              aria-label="Circle members and sharing"
              className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface lg:col-span-8"
            >
              {/* Sharing Toggle Row — cleanly aligned right, never wraps awkwardly */}
              <div className="flex items-start justify-between gap-4 p-5">
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="circle-share-switch" className="text-sm font-medium text-text">
                    Share my opted-in progress in this circle
                  </label>
                  <p className="text-xs leading-relaxed text-text-muted">
                    Works alongside your{' '}
                    <Link
                      to="/settings/privacy"
                      className="text-primary-text underline underline-offset-2"
                    >
                      personal sharing settings
                    </Link>
                    . Joining a circle never overrides your privacy choices.
                  </p>
                </div>
                <Switch
                  id="circle-share-switch"
                  checked={detail.my_share_progress}
                  disabled={busy}
                  onCheckedChange={(checked) => void handleToggleSharing(checked)}
                />
              </div>

              {/* Member Roster */}
              {detail.members.map((member) => (
                <div key={member.username} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <MemberAvatar
                        avatarPath={member.avatar_path}
                        displayName={member.display_name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/u/${encodeURIComponent(member.username)}`}
                            className="truncate text-sm font-semibold text-text hover:underline"
                          >
                            {member.display_name}
                          </Link>
                          <Badge variant={member.role === 'owner' ? 'completed' : 'neutral'}>
                            {member.role}
                          </Badge>
                          {member.is_self ? <Badge variant="neutral">You</Badge> : null}
                        </div>
                        <p className="text-xs text-text-muted">@{member.username}</p>
                      </div>
                    </div>

                    {isOwner && !member.is_self ? (
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleTransferOwnership(member.username)}
                        >
                          Make owner
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleRemoveOrLeave(member.username)}
                        >
                          <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {member.circle_sharing_enabled ? (
                    <SharedProgressView progress={member.shared_progress} compact />
                  ) : (
                    <p className="text-xs text-text-muted">
                      Circle sharing is turned off for this member.
                    </p>
                  )}
                </div>
              ))}
            </section>

            {/* Right Sidebar: Invitations & Actions in one unified surface */}
            <aside className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface lg:col-span-4">
              {isOwner ? (
                <div className="p-5 space-y-3">
                  <div className="space-y-0.5">
                    <h2 className="text-[15px] font-semibold tracking-tight text-text">
                      Circle Invitations
                    </h2>
                    <p className="text-xs text-text-muted">
                      Single-use invite links expire after 7 days.
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    isLoading={busy}
                    onClick={() => void handleIssueInvite()}
                  >
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    Generate single-use invite
                  </Button>

                  {inviteUrl ? (
                    <div className="rounded-[var(--radius-control)] border border-primary/30 bg-primary-subtle/50 p-3 space-y-2 text-xs">
                      <p className="font-medium text-text">
                        Copy and share now (shown once):
                      </p>
                      <code className="block break-all rounded bg-surface p-2 text-[11px] text-text">
                        {inviteUrl}
                      </code>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          void navigator.clipboard?.writeText(inviteUrl)
                          toast.success('Invite link copied')
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy link
                      </Button>
                    </div>
                  ) : null}

                  {(invitesQuery.data?.length ?? 0) > 0 ? (
                    <ul className="divide-y divide-border pt-1 text-xs">
                      {invitesQuery.data?.slice(0, 6).map((inv) => {
                        const active = !inv.used_at && !inv.revoked_at
                        return (
                          <li
                            key={inv.id}
                            className="flex items-center justify-between gap-2 py-2"
                          >
                            <span className="tabular-nums text-text-muted">
                              {inv.used_at
                                ? 'Redeemed'
                                : inv.revoked_at
                                  ? 'Revoked'
                                  : `Expires ${inv.expires_at.slice(0, 10)}`}
                            </span>
                            {active ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => void handleRevokeInvite(inv.id)}
                              >
                                Revoke
                              </Button>
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              <div className="p-5 space-y-2.5">
                <h2 className="text-xs font-medium text-text-muted">Membership</h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void handleRemoveOrLeave()}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Leave circle
                </Button>

                {isOwner ? (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        className="w-full"
                        disabled={busy}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Delete circle
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Delete &ldquo;{detail.name}&rdquo;?</DialogTitle>
                        <DialogDescription>
                          This deletes the circle, memberships, and invites permanently. Individual
                          prayer logs are untouched.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogFooter>
                        <DialogClose asChild>
                          <Button type="button" variant="secondary">
                            Cancel
                          </Button>
                        </DialogClose>
                        <DialogClose asChild>
                          <Button
                            type="button"
                            variant="danger"
                            onClick={() => void handleDeleteCircle()}
                          >
                            Delete circle
                          </Button>
                        </DialogClose>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                ) : null}
              </div>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  )
}
