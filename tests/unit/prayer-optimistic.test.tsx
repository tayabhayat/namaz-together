import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import * as prayerApi from '@/features/prayers/api'
import { PrayerDayEditor } from '@/features/prayers/components/PrayerDayEditor'
import { summarizeDay } from '@/features/prayers/domain/prayer-analytics'
import { usePrayerLogsRange, useSetPrayerStatus } from '@/features/prayers/hooks/usePrayerLogs'

function Harness() {
  const localDate = '2026-12-09'
  const logsQuery = usePrayerLogsRange('2026-12-01', '2026-12-09')
  const mutation = useSetPrayerStatus()
  const summary = summarizeDay(localDate, logsQuery.data ?? [])

  return (
    <PrayerDayEditor
      localDate={localDate}
      summary={summary}
      isFuture={false}
      pendingPrayer={mutation.isPending ? (mutation.variables?.prayer ?? null) : null}
      onChangeStatus={(prayer, nextStatus) =>
        mutation.mutate({
          localDate,
          prayer,
          nextStatus,
          timezone: 'Asia/Karachi',
        })
      }
    />
  )
}

describe('P15 Optimistic Update & Rollback', () => {
  it('applies an optimistic prayer update immediately and rolls back cleanly on RPC failure', async () => {
    const user = userEvent.setup()

    vi.spyOn(prayerApi, 'listMyPrayers').mockResolvedValue([])

    let rejectMutation!: (err: Error) => void
    vi.spyOn(prayerApi, 'upsertMyPrayer').mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectMutation = reject
        }),
    )

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={qc}>
        <Harness />
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('daily-completion-ratio')).toHaveTextContent('0 / 5')
    })

    const fajrBtn = screen.getByRole('button', { name: 'Mark Fajr as prayed' })
    await user.click(fajrBtn)

    // Optimistic state reflected immediately before RPC resolves
    await waitFor(() => {
      expect(screen.getByTestId('daily-completion-ratio')).toHaveTextContent('1 / 5')
      expect(fajrBtn).toHaveAttribute('aria-pressed', 'true')
    })

    // Simulate server failure -> rolls back cleanly to 0 / 5
    rejectMutation(new Error('network_failure'))

    await waitFor(() => {
      expect(screen.getByTestId('daily-completion-ratio')).toHaveTextContent('0 / 5')
      expect(fajrBtn).toHaveAttribute('aria-pressed', 'false')
    })

    vi.restoreAllMocks()
  })
})

