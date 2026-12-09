import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { clearMyPrayer, listMyPrayers, upsertMyPrayer } from '@/features/prayers/api'
import type { LocalDate } from '@/features/prayers/domain/date-utils'
import type {
  PrayerLogRecord,
  PrayerName,
  PrayerStatus,
} from '@/features/prayers/domain/prayer-analytics'
import { toSafeErrorMessage } from '@/lib/errors'

export const PRAYER_LOGS_QUERY_PREFIX = 'prayer-logs' as const

export function prayerLogsQueryKey(startDate: LocalDate, endDate: LocalDate) {
  return [PRAYER_LOGS_QUERY_PREFIX, startDate, endDate] as const
}

export function usePrayerLogsRange(startDate: LocalDate, endDate: LocalDate, enabled = true) {
  return useQuery({
    queryKey: prayerLogsQueryKey(startDate, endDate),
    queryFn: () => listMyPrayers(startDate, endDate),
    enabled,
  })
}

export interface SetPrayerMutationInput {
  localDate: LocalDate
  prayer: PrayerName
  /** null clears the record back to the unlogged (absent) state */
  nextStatus: PrayerStatus | null
  timezone: string
}

function applyOptimisticLogChange(
  existing: PrayerLogRecord[] | undefined,
  rangeStart: LocalDate,
  rangeEnd: LocalDate,
  input: SetPrayerMutationInput,
): PrayerLogRecord[] | undefined {
  if (!existing) return existing
  if (input.localDate < rangeStart || input.localDate > rangeEnd) return existing

  const filtered = existing.filter(
    (row) => !(row.local_date === input.localDate && row.prayer === input.prayer),
  )

  if (input.nextStatus === null) {
    return filtered
  }

  const optimisticRow: PrayerLogRecord = {
    local_date: input.localDate,
    prayer: input.prayer,
    status: input.nextStatus,
    timezone_at_entry: input.timezone,
    updated_at: new Date().toISOString(),
  }

  return [optimisticRow, ...filtered]
}

export function useSetPrayerStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: SetPrayerMutationInput) => {
      if (input.nextStatus === null) {
        await clearMyPrayer({ localDate: input.localDate, prayer: input.prayer })
        return null
      }
      return upsertMyPrayer({
        localDate: input.localDate,
        prayer: input.prayer,
        status: input.nextStatus,
      })
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: [PRAYER_LOGS_QUERY_PREFIX] })

      const snapshots = queryClient.getQueriesData<PrayerLogRecord[]>({
        queryKey: [PRAYER_LOGS_QUERY_PREFIX],
      })

      for (const [key, data] of snapshots) {
        const rangeStart = key[1] as LocalDate | undefined
        const rangeEnd = key[2] as LocalDate | undefined
        if (!rangeStart || !rangeEnd) continue

        queryClient.setQueryData<PrayerLogRecord[]>(
          key,
          applyOptimisticLogChange(data, rangeStart, rangeEnd, input),
        )
      }

      return { snapshots }
    },
    onError: (error, _input, context) => {
      if (context?.snapshots) {
        for (const [key, data] of context.snapshots) {
          queryClient.setQueryData(key, data)
        }
      }
      toast.error(toSafeErrorMessage(error, 'Could not save prayer update. Your previous status was restored.'))
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [PRAYER_LOGS_QUERY_PREFIX] })
    },
  })
}

