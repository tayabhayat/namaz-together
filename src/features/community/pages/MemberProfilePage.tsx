import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, Flag, Heart, UserCheck, UserPlus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { fetchMySettings } from '@/features/auth/api'
import {
  blockMember,
  followMember,
  getMemberProfile,
  listMySentReactions,
  sendReaction,
  submitReport,
  unfollowMember,
} from '@/features/community/api'
import { MemberAvatar } from '@/features/community/components/MemberAvatar'
import { SharedProgressView } from '@/features/community/components/SharedProgressView'
import { hasAnySharedProgress, REACTION_LABELS, type ReactionKind } from '@/features/community/types'
import { getLocalDateInTimeZone, resolveTimeZone } from '@/features/prayers/domain/date-utils'
import { toSafeErrorMessage } from '@/lib/errors'

const REACTION_KINDS: ReactionKind[] = ['dua', 'mashallah', 'keep_going', 'encouragement']

export function MemberProfilePage() {
  const { username = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])

  const profileQuery = useQuery({
    queryKey: ['member-profile', username, today],
    queryFn: () => getMemberProfile(username, today),
    enabled: Boolean(username),
    retry: false,
  })

  const sentReactionsQuery = useQuery({
    queryKey: ['sent-reactions', username, today],
    queryFn: () => listMySentReactions(username, today),
    enabled: Boolean(username) && Boolean(profileQuery.data) && !profileQuery.data?.is_self,
  })

  const [busyAction, setBusyAction] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [reportOpen, setReportOpen] = useState(false)

  const profile = profileQuery.data
  const canReact = Boolean(profile && !profile.is_self && hasAnySharedProgress(profile.shared_progress))
  const sentSet = new Set(sentReactionsQuery.data ?? [])

  async function handleToggleFollow() {
    if (!profile) return
    setBusyAction(true)
    try {
      if (profile.is_following) {
        await unfollowMember(profile.username)
        toast.success(`Unfollowed @${profile.username}`)
      } else {
        await followMember(profile.username)
        toast.success(`Following @${profile.username}`)
      }
      await qc.invalidateQueries({ queryKey: ['member-profile', username] })
      await qc.invalidateQueries({ queryKey: ['community-directory'] })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyAction(false)
    }
  }

  async function handleBlock() {
    if (!profile) return
    setBusyAction(true)
    try {
      await blockMember(profile.username)
      toast.success(`Blocked @${profile.username}`)
      navigate('/community', { replace: true })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyAction(false)
    }
  }

  async function handleSendReaction(kind: ReactionKind) {
    if (!profile) return
    setBusyAction(true)
    try {
      await sendReaction({
        recipientUsername: profile.username,
        localDate: today,
        kind,
      })
      await qc.invalidateQueries({ queryKey: ['sent-reactions', username, today] })
      toast.success(`Sent ${REACTION_LABELS[kind]} to ${profile.display_name}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyAction(false)
    }
  }

  async function handleReportSubmit(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    setBusyAction(true)
    try {
      await submitReport(profile.username, reportReason)
      setReportReason('')
      setReportOpen(false)
      toast.success('Report submitted for administrator review')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyAction(false)
    }
  }

  return (
    <AppShell
      title={profile ? profile.display_name : 'Member Profile'}
      subtitle={profile ? `@${profile.username}` : 'Registered member summary'}
    >
      <div className="space-y-6">
        <Button asChild variant="ghost" size="sm">
          <Link to="/community">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Community
          </Link>
        </Button>

        {profileQuery.isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : profileQuery.isError || !profile ? (
          <EmptyState
            title="Member unavailable"
            description="This member does not exist, has chosen to remain private, or is unavailable to your account."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/community">Return to directory</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <MemberAvatar
                      avatarPath={profile.avatar_path}
                      displayName={profile.display_name}
                      size="lg"
                    />
                    <div>
                      <CardTitle className="text-lg">{profile.display_name}</CardTitle>
                      <CardDescription>@{profile.username}</CardDescription>
                    </div>
                  </div>

                  {!profile.is_self ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant={profile.is_following ? 'secondary' : 'primary'}
                        size="sm"
                        disabled={busyAction}
                        onClick={() => void handleToggleFollow()}
                      >
                        {profile.is_following ? (
                          <>
                            <UserCheck className="h-4 w-4" aria-hidden="true" />
                            Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-4 w-4" aria-hidden="true" />
                            Follow
                          </>
                        )}
                      </Button>

                      <Dialog>
                        <DialogTrigger asChild>
                          <Button type="button" variant="outline" size="sm" disabled={busyAction}>
                            <Ban className="h-4 w-4" aria-hidden="true" />
                            Block
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Block @{profile.username}?</DialogTitle>
                            <DialogDescription>
                              Blocking is bilateral: neither of you will see each other in the
                              directory, member profiles, circles, or send reactions. Any follow
                              relationships will be removed.
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter>
                            <DialogClose asChild>
                              <Button type="button" variant="secondary">
                                Cancel
                              </Button>
                            </DialogClose>
                            <DialogClose asChild>
                              <Button type="button" variant="danger" onClick={() => void handleBlock()}>
                                Block member
                              </Button>
                            </DialogClose>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>

                      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
                        <DialogTrigger asChild>
                          <Button type="button" variant="ghost" size="sm" aria-label="Report member">
                            <Flag className="h-4 w-4" aria-hidden="true" />
                            Report
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <form onSubmit={handleReportSubmit}>
                            <DialogHeader>
                              <DialogTitle>Report @{profile.username}</DialogTitle>
                              <DialogDescription>
                                Describe the concern for an administrator to review. Reports are
                                rate-limited and audited.
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-2">
                              <label htmlFor="report-reason" className="text-sm font-medium text-text">
                                Reason (10–500 characters)
                              </label>
                              <textarea
                                id="report-reason"
                                required
                                minLength={10}
                                maxLength={500}
                                rows={4}
                                value={reportReason}
                                onChange={(e) => setReportReason(e.target.value)}
                                className="w-full rounded-[var(--radius-control)] border border-border-strong bg-surface p-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                                placeholder="Explain what happened..."
                              />
                            </div>
                            <DialogFooter>
                              <DialogClose asChild>
                                <Button type="button" variant="secondary">
                                  Cancel
                                </Button>
                              </DialogClose>
                              <Button type="submit" isLoading={busyAction}>
                                Submit report
                              </Button>
                            </DialogFooter>
                          </form>
                        </DialogContent>
                      </Dialog>
                    </div>
                  ) : null}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-text">
                    Authorized Shared Progress ({today})
                  </h3>
                  <SharedProgressView progress={profile.shared_progress} />
                </div>
              </CardContent>
            </Card>

            {/* Supportive Encouragement Panel */}
            <Card className="lg:col-span-4">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Send Encouragement</CardTitle>
                  <Heart className="h-4 w-4 text-primary-text" aria-hidden="true" />
                </div>
                <CardDescription>
                  Positive, respectful encouragement for today&apos;s shared activity.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!canReact ? (
                  <p className="text-xs text-text-muted">
                    {profile.is_self
                      ? 'You cannot send reactions to your own profile.'
                      : 'Supportive reactions are only available when a member shares progress categories.'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {REACTION_KINDS.map((kind) => {
                      const alreadySent = sentSet.has(kind)
                      return (
                        <Button
                          key={kind}
                          type="button"
                          variant={alreadySent ? 'primary' : 'outline'}
                          size="sm"
                          disabled={alreadySent || busyAction}
                          onClick={() => void handleSendReaction(kind)}
                        >
                          {REACTION_LABELS[kind]}
                          {alreadySent ? ' (Sent)' : ''}
                        </Button>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  )
}

