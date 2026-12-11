import { cn } from '@/lib/cn'

export function BrandIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary text-primary-foreground',
        className,
      )}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path
          d="M9.25 23.25V15.4C9.25 11.45 12.25 8.55 16 7.15C19.75 8.55 22.75 11.45 22.75 15.4V23.25"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 23.25H24.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M17.35 13.1A3.15 3.15 0 1 0 18.85 18.55A2.55 2.55 0 1 1 17.35 13.1Z"
          fill="currentColor"
        />
      </svg>
    </span>
  )
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <BrandIcon className={compact ? 'h-7 w-7' : 'h-8 w-8'} />
      <span className="truncate text-[15px] font-semibold tracking-tight text-text">
        Namaz Together
      </span>
    </div>
  )
}

