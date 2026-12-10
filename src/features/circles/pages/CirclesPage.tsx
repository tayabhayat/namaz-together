import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Plus, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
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
      toast.success('Joined private circle (circle sharing starts OFF by default)')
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
      subtitle="Invite-only family and friends accountability circles — no rankings or automatic sharing"
    >
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Create Circle */}
          <Card>
            <CardHeader>
              <CardTitle>Create a Private Circle</CardTitle>
              <CardDescription>
                Only invited members can view circle membership. Sharing starts disabled per circle.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleCreate} noValidate>
              <CardContent className="space-y-3">
                <FormField id="circle-name" label="Circle name" required>
                  <Input
                    id="circle-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Family Fajr Circle"
                    maxLength={80}
                  />
                </FormField>
                <FormField id="circle-desc" label="Description (optional)">
                  <Input
                    id="circle-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Encouraging each other gently"
                    maxLength={300}
                  />
                </FormField>
              </CardContent>
              <CardFooter className="justify-end">
                <Button type="submit" size="sm" isLoading={creating}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create circle
                </Button>
              </CardFooter>
            </form>
          </Card>

          {/* Join via Invite Token */}
          <Card>
            <CardHeader>
              <CardTitle>Join with a Circle Invitation</CardTitle>
              <CardDescription>
                Single-use expiring invite codes grant membership without automatically enabling
                progress sharing.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleJoin} noValidate>
              <CardContent className="space-y-3">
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
              </CardContent>
              <CardFooter className="justify-end">
                <Button type="submit" variant="outline" size="sm" isLoading={joining}>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Join circle
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>

        {/* My Circles List */}
        <section aria-labelledby="my-circles-heading" className="space-y-3">
          <h2 id="my-circles-heading" className="text-base font-semibold text-text">
            Your Circles
          </h2>
          {circlesQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : circlesQuery.isError ? (
            <ErrorState
              description="Could not load your prayer circles."
              onRetry={() => void circlesQuery.refetch()}
            />
          ) : (circlesQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="No prayer circles yet"
              description="Create a private circle for family or friends, or join one using an invite code."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {circlesQuery.data?.map((circle) => (
                <Card key={circle.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="truncate">{circle.name}</CardTitle>
                      <Badge variant={circle.my_role === 'owner' ? 'completed' : 'neutral'}>
                        {circle.my_role}
                      </Badge>
                    </div>
                    {circle.description ? (
                      <CardDescription className="line-clamp-2">{circle.description}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent className="text-xs text-text-muted space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="tabular-nums">
                        {circle.member_count} {circle.member_count === 1 ? 'member' : 'members'}
                      </span>
                    </p>
                    <p>
                      Circle sharing:{' '}
                      <strong className="text-text">
                        {circle.my_share_progress ? 'Enabled' : 'Off'}
                      </strong>
                    </p>
                  </CardContent>
                  <CardFooter className="justify-end">
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/circles/${circle.id}`}>Open circle</Link>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  )
}

