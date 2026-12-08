import { Toaster as SonnerToaster } from 'sonner'
import { useTheme } from '@/app/theme-context'

export function Toaster() {
  const { resolvedTheme } = useTheme()

  return (
    <SonnerToaster
      theme={resolvedTheme}
      position="bottom-right"
      closeButton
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
