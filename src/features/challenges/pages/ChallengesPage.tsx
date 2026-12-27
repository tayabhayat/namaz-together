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

  function applyTemplate(days: number, label: string, desc: string) {
    setTitle(label)
    setDescription(desc)
    setStartDate(today)
    setEndDate(addDays(today, days - 1))
  }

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
      toast.success('Challenge created')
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
      subtitle="Optional milestones over a chosen date range. No rankings or public scores."
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Primary: Active Challenges List */}
        <section aria-labelledby="challenges-list-heading" className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-text-muted">Quick templates:</span>
            {[
              {
                days: 7,
                label: '7-day consistency challenge',
                desc: 'Log your daily prayers for 7 days. Exempt days remain neutral.',
              },
              {
                days: 14,
                label: '14-day consistency challenge',
                desc: 'Two weeks of steady prayer logging.',
              },
              {
                days: 30,
                label: '30-day consistency challenge',
                desc: 'Build a full month of consistent prayer tracking.',
              },
            ].map((tpl) => (
              <Button
                key={tpl.days}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyTemplate(tpl.days, tpl.label, tpl.desc)}
                className="text-xs"
              >
                {tpl.days}-day
              </Button>
            ))}
          </div>

          <h2 id="challenges-list-heading" className="text-sm font-semibold text-text">
            Active Challenges
          </h2>

          {challengesQuery.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : challengesQuery.isError ? (
            <ErrorState
              description="Couldn't load challenges."
              onRetry={() => void challengesQuery.refetch()}
            />
          ) : (challengesQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="No consistency challenges yet"
              description="Create a date-range challenge on the right to track your own steady progress."
            />
          ) : (
            <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
              {challengesQuery.data?.map((ch) => (
                <li
                  key={ch.id}
                  className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-text">{ch.title}</h3>
                      {ch.is_joined ? <Badge variant="completed">Joined</Badge> : null}
                    </div>
                    {ch.description ? (
                      <p className="text-xs text-text-muted">{ch.description}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-text-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                        {ch.start_date} to {ch.end_date}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {ch.participant_count}{' '}
                        {ch.participant_count === 1 ? 'participant' : 'participants'}
                      </span>
                    </div>
                    {ch.is_joined ? (
                      <p className="pt-1 text-xs font-medium text-text tabular-nums">
                        Your recorded prayers in range: {ch.my_prayed_count}
                      </p>
                    ) : null}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={ch.is_joined ? 'outline' : 'primary'}
                    disabled={busyId === ch.id}
                    onClick={() => void handleToggleJoin(ch.id, ch.is_joined)}
                  >
                    {ch.is_joined ? 'Leave' : 'Participate'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Secondary: Create Challenge Form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Start a Challenge</CardTitle>
            <CardDescription className="text-xs">
              Personal prayer counts stay private to each participant.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleCreate} noValidate>
            <CardContent className="space-y-4">
              <FormField id="ch-title" label="Challenge title" required>
                <Input
                  id="ch-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="30 Days of Fajr"
                  maxLength={100}
                />
              </FormField>
              <FormField id="ch-desc" label="Description (optional)">
                <Input
                  id="ch-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Personal note or goal"
                  maxLength={400}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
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
              </div>
            </CardContent>
            <CardFooter className="justify-end">
              <Button type="submit" size="sm" isLoading={creating}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create challenge
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </AppShell>
  )
}
