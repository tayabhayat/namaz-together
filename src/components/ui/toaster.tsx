import { Toaster as SonnerToaster } from 'sonner'
import { useTheme } from '@/app/theme-context'

export function Toaster() {
  const { resolvedTheme } = useTheme()

  return (
    <SonnerToaster
      theme={resolvedTheme}
      position="bottom-right"
      mobileOffset={{
        bottom: 'calc(4.75rem + env(safe-area-inset-bottom, 0px))',
        left: '16px',
        right: '16px',
      }}
      toastOptions={{
        classNames: {
          toast:
            'rounded-[var(--radius-card)] border border-border bg-surface text-text shadow-[var(--shadow-md)]',
          description: 'text-text-muted',
        },
      }}
    />
  )
}
