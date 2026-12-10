import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarRange, Plus, Users } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { fetchMySettings } from '@/features/auth/api'
import {
  createChallenge,
  joinChallenge,
  leaveChallenge,
  listChallenges,
} from '@/features/challenges/api'
import {
  addDays,
  getLocalDateInTimeZone,
  resolveTimeZone,
} from '@/features/prayers/domain/date-utils'
import { toSafeErrorMessage } from '@/lib/errors'

export function ChallengesPage() {
  const qc = useQueryClient()
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const timeZone = resolveTimeZone(settingsQuery.data?.timezone)
  const today = useMemo(() => getLocalDateInTimeZone(new Date(), timeZone), [timeZone])

  const challengesQuery = useQuery({ queryKey: ['challenges'], queryFn: listChallenges })

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(() => addDays(today, 29))
  const [creating, setCreating] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (title.trim().length < 3) {
      toast.error('Challenge title must be at least 3 characters.')
      return
    }
    setCreating(true)
    try {
      await createChallenge({ title, description, startDate, endDate })
      setTitle('')
      setDescription('')
      await qc.invalidateQueries({ queryKey: ['challenges'] })
      toast.success('Consistency challenge created')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  async function handleToggleJoin(id: string, isJoined: boolean) {
    setBusyId(id)
    try {
      if (isJoined) {
        await leaveChallenge(id)
        toast.success('Left challenge')
      } else {
        await joinChallenge(id)
        toast.success('Joined challenge')
      }
      await qc.invalidateQueries({ queryKey: ['challenges'] })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AppShell
      title="Consistency Challenges"
      subtitle="Optional, non-competitive personal milestones — no rankings or public scores"
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Start a Personal or Community Challenge</CardTitle>
            <CardDescription>
              Encourage steady habits over a chosen date range. Personal counts stay private.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleCreate} noValidate>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField id="ch-title" label="Challenge title" required>
                <Input
                  id="ch-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 30 Days of Fajr Consistency"
                  maxLength={100}
                />
              </FormField>
              <FormField id="ch-desc" label="Description (optional)">
                <Input
                  id="ch-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Gentle personal commitment"
                  maxLength={400}
                />
              </FormField>
              <FormField id="ch-start" label="Start date" required>
                <Input
                  id="ch-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </FormField>
              <FormField id="ch-end" label="End date" required>
                <Input
                  id="ch-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </FormField>
            </CardContent>
            <CardFooter className="justify-end">
              <Button type="submit" size="sm" isLoading={creating}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create challenge
              </Button>
            </CardFooter>
          </form>
        </Card>

        {challengesQuery.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : challengesQuery.isError ? (
          <ErrorState
            description="Could not load challenges."
            onRetry={() => void challengesQuery.refetch()}
          />
        ) : (challengesQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            title="No consistency challenges yet"
            description="Create an optional date-range challenge above to track your own steady progress."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {challengesQuery.data?.map((ch) => (
              <Card key={ch.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{ch.title}</CardTitle>
                    {ch.is_joined ? <Badge variant="completed">Joined</Badge> : null}
                  </div>
                  {ch.description ? <CardDescription>{ch.description}</CardDescription> : null}
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-text-muted">
                  <p className="flex items-center gap-1.5 tabular-nums">
                    <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                    {ch.start_date} to {ch.end_date}
                  </p>
                  <p className="flex items-center gap-1.5 tabular-nums">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {ch.participant_count}{' '}
                    {ch.participant_count === 1 ? 'participant' : 'participants'}
                  </p>
                  {ch.is_joined ? (
                    <p className="pt-1 text-sm font-medium text-text tabular-nums">
                      Your recorded prayers in range: {ch.my_prayed_count}
                    </p>
                  ) : null}
                </CardContent>
                <CardFooter className="justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant={ch.is_joined ? 'outline' : 'primary'}
                    disabled={busyId === ch.id}
                    onClick={() => void handleToggleJoin(ch.id, ch.is_joined)}
                  >
                    {ch.is_joined ? 'Leave' : 'Participate'}
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  )
}

