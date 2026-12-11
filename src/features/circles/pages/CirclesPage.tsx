import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Plus, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { acceptCircleInvite, createCircle, listMyCircles } from '@/features/circles/api'
import { toSafeErrorMessage } from '@/lib/errors'

export function CirclesPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()

  const circlesQuery = useQuery({ queryKey: ['my-circles'], queryFn: listMyCircles })

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [inviteToken, setInviteToken] = useState('')
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)

  // Capture /circles#t=... fragment safely and strip from URL immediately
  useEffect(() => {
    const hash = window.location.hash
    if (hash && hash.length > 1) {
      const params = new URLSearchParams(hash.slice(1))
      const t = params.get('t')?.trim()
      if (t) {
        setInviteToken(t)
        window.history.replaceState(null, '', window.location.pathname)
      }
    }
  }, [])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) {
      toast.error('Circle name must be at least 2 characters.')
      return
    }
    setCreating(true)
    try {
      const created = await createCircle(name, description)
      setName('')
      setDescription('')
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success('Private prayer circle created')
      navigate(`/circles/${created.id}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault()
    if (inviteToken.trim().length < 16) {
      toast.error('Enter a valid circle invitation code.')
      return
    }
    setJoining(true)
    try {
      const { circle_id } = await acceptCircleInvite(inviteToken.trim())
      setInviteToken('')
      await qc.invalidateQueries({ queryKey: ['my-circles'] })
      toast.success('Joined private circle. Circle sharing starts off by default.')
      navigate(`/circles/${circle_id}`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setJoining(false)
    }
  }

  return (
    <AppShell
      title="Private Prayer Circles"
      subtitle="Invite-only circles for friends and family. No rankings, and sharing starts off."
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Primary: Your Circles */}
        <section aria-labelledby="my-circles-heading" className="space-y-3 lg:col-span-7">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="my-circles-heading" className="text-sm font-semibold text-text">
              Your Circles
            </h2>
            {circlesQuery.data ? (
              <span className="tabular-nums text-xs text-text-muted">
                {circlesQuery.data.length}{' '}
                {circlesQuery.data.length === 1 ? 'circle' : 'circles'}
              </span>
            ) : null}
          </div>

          {circlesQuery.isLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : circlesQuery.isError ? (
            <ErrorState
              description="Couldn't load your prayer circles."
              onRetry={() => void circlesQuery.refetch()}
            />
          ) : (circlesQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="No prayer circles yet"
              description="Create a private circle for family or friends, or paste an invite code to join one."
            />
          ) : (
            <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
              {circlesQuery.data?.map((circle) => (
                <li
                  key={circle.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/circles/${circle.id}`}
                        className="truncate text-[15px] font-semibold text-text hover:underline"
                      >
                        {circle.name}
                      </Link>
                      <Badge variant={circle.my_role === 'owner' ? 'completed' : 'neutral'}>
                        {circle.my_role}
                      </Badge>
                    </div>
                    {circle.description ? (
                      <p className="line-clamp-2 text-xs text-text-muted">{circle.description}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {circle.member_count} {circle.member_count === 1 ? 'member' : 'members'}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span>
                        Sharing:{' '}
                        <strong className="font-medium text-text">
                          {circle.my_share_progress ? 'On' : 'Off'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <Button asChild size="sm" variant="outline">
                    <Link to={`/circles/${circle.id}`}>Open circle</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Secondary Sidebar: Create & Join in one unified hairline-divided panel */}
        <aside className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface lg:col-span-5">
          <form onSubmit={handleCreate} noValidate className="p-5 space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[15px] font-semibold tracking-tight text-text">
                Create a Circle
              </h2>
              <p className="text-xs text-text-muted">
                Only invited members can see membership. Sharing starts off per circle.
              </p>
            </div>

            <FormField id="circle-name" label="Circle name" required>
              <Input
                id="circle-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Family Fajr Circle"
                maxLength={80}
              />
            </FormField>

            <FormField id="circle-desc" label="Description (optional)">
              <Input
                id="circle-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Quiet daily accountability"
                maxLength={300}
              />
            </FormField>

            <div className="flex justify-end">
              <Button type="submit" size="sm" isLoading={creating}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create circle
              </Button>
            </div>
          </form>

          <form onSubmit={handleJoin} noValidate className="p-5 space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[15px] font-semibold tracking-tight text-text">
                Join with an Invite
              </h2>
              <p className="text-xs text-text-muted">
                Joining never turns on progress sharing automatically.
              </p>
            </div>

            <FormField id="circle-invite-token" label="Circle invitation code" required>
              <Input
                id="circle-invite-token"
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                placeholder="Paste circle invite code"
                autoComplete="off"
                spellCheck={false}
              />
            </FormField>

            <div className="flex justify-end">
              <Button type="submit" variant="outline" size="sm" isLoading={joining}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Join circle
              </Button>
            </div>
          </form>
        </aside>
      </div>
    </AppShell>
  )
}
