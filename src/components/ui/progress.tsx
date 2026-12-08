import { cn } from '@/lib/cn'

interface ProgressProps {
  value: number
  max?: number
  label: string
  valueText?: string
  className?: string
}

export function Progress({ value, max = 100, label, valueText, className }: ProgressProps) {
  const safeMax = max <= 0 ? 1 : max
  const clamped = Math.min(Math.max(value, 0), safeMax)
  const percent = Math.round((clamped / safeMax) * 100)

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium text-text">{label}</span>
        <span className="tabular-nums text-text-muted">{valueText ?? `${percent}%`}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-valuetext={valueText ?? `${percent}%`}
        className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle border border-border"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

