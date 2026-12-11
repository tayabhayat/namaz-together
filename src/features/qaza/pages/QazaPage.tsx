import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Lock, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { PRAYER_LABELS, PRAYERS, type PrayerName } from '@/features/prayers/domain/prayer-analytics'
import { addMyQaza, deleteMyQaza, listMyQaza, setMyQazaCompleted } from '@/features/qaza/api'
import { toSafeErrorMessage } from '@/lib/errors'

export function QazaPage() {
  const qc = useQueryClient()
  const qazaQuery = useQuery({ queryKey: ['my-qaza'], queryFn: listMyQaza })

  const [prayer, setPrayer] = useState<PrayerName>('fajr')
  const [originalDate, setOriginalDate] = useState('')
  const [note, setNote] = useState('')
  const [adding, setAdding] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const records = qazaQuery.data ?? []
  const pendingCount = records.filter((r) => !r.completed_at).length
  const completedCount = records.filter((r) => Boolean(r.completed_at)).length

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    setAdding(true)
    try {
      await addMyQaza({
        prayer,
        originalDate: originalDate || null,
        note,
      })
      setOriginalDate('')
      setNote('')
      await qc.invalidateQueries({ queryKey: ['my-qaza'] })
      toast.success('Qaza entry added')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  async function handleToggle(id: string, completed: boolean) {
    setBusyId(id)
    try {
      await setMyQazaCompleted(id, completed)
      await qc.invalidateQueries({ queryKey: ['my-qaza'] })
      toast.success(completed ? 'Marked completed' : 'Marked pending')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id)
    try {
      await deleteMyQaza(id)
      await qc.invalidateQueries({ queryKey: ['my-qaza'] })
      toast.success('Qaza entry removed')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AppShell
      title="Private Qaza Tracker"
      subtitle="Private make-up prayer ledger. Never shared with other members or administrators."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
            Completing a Qaza entry leaves your past daily prayer logs unchanged.
          </span>
          <div className="flex items-center gap-2 tabular-nums">
            <Badge variant="neutral">{pendingCount} pending</Badge>
            <Badge variant="completed">{completedCount} completed</Badge>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Add Qaza Entry</CardTitle>
              <CardDescription className="text-xs">
                Track a make-up prayer privately.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleAdd} noValidate>
              <CardContent className="space-y-4">
                <FormField id="qaza-prayer" label="Prayer" required>
                  <select
                    id="qaza-prayer"
                    value={prayer}
                    onChange={(e) => setPrayer(e.target.value as PrayerName)}
                    className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                  >
                    {PRAYERS.map((p) => (
                      <option key={p} value={p}>
                        {PRAYER_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="qaza-date" label="Original date (optional)">
                  <Input
                    id="qaza-date"
                    type="date"
                    value={originalDate}
                    onChange={(e) => setOriginalDate(e.target.value)}
                  />
                </FormField>

                <FormField id="qaza-note" label="Private note (optional)">
                  <Input
                    id="qaza-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Personal reminder"
                    maxLength={200}
                  />
                </FormField>
              </CardContent>
              <CardFooter className="justify-end">
                <Button type="submit" size="sm" isLoading={adding}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add entry
                </Button>
              </CardFooter>
            </form>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader>
              <CardTitle>Your Qaza Ledger</CardTitle>
              <CardDescription className="text-xs">
                Visible only to your signed-in account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {qazaQuery.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : qazaQuery.isError ? (
                <ErrorState
                  description="Couldn't load your Qaza records."
                  onRetry={() => void qazaQuery.refetch()}
                />
              ) : records.length === 0 ? (
                <EmptyState
                  title="No Qaza records"
                  description="Add a make-up prayer on the left to keep a private record."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {records.map((rec) => {
                    const done = Boolean(rec.completed_at)
                    return (
                      <li
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-text">
                              {PRAYER_LABELS[rec.prayer]}
                            </span>
                            <Badge variant={done ? 'completed' : 'neutral'}>
                              {done ? 'Completed' : 'Pending'}
                            </Badge>
                          </div>
                          <p className="text-xs text-text-muted tabular-nums">
                            {rec.original_date ? rec.original_date : 'Date unspecified'}
                            {rec.note ? ` · ${rec.note}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === rec.id}
                            onClick={() => void handleToggle(rec.id, !done)}
                          >
                            {done ? (
                              <>
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                Undo
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                                Mark completed
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${PRAYER_LABELS[rec.prayer]} Qaza entry`}
                            disabled={busyId === rec.id}
                            onClick={() => void handleDelete(rec.id)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  )
}
