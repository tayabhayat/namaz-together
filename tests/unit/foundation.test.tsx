import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/ThemeProvider'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context'
import { PwaProvider } from '@/features/pwa/PwaProvider'

const TEST_AUTH: AuthContextValue = {
  session: null,
  user: null,
  accountState: null,
  isLoading: false,
  refreshAccountState: async () => null,
  signOut: async () => {},
}

function renderShell() {
  return render(
    <ThemeProvider>
      <PwaProvider>
        <AuthContext.Provider value={TEST_AUTH}>
          <MemoryRouter>
            <AppShell title="Namaz Together" subtitle="Test subtitle">
              <p>Main content</p>
            </AppShell>
          </MemoryRouter>
        </AuthContext.Provider>
      </PwaProvider>
    </ThemeProvider>,
  )
}

describe('Phase 1 UI Foundation', () => {
  it('renders the responsive application shell and overview', () => {
    renderShell()
    expect(screen.getByRole('heading', { level: 1, name: 'Namaz Together' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument()
  })

  it('toggles between light and dark themes via accessible buttons', async () => {
    const user = userEvent.setup()
    renderShell()

    const darkBtn = screen.getByRole('button', { name: 'Dark theme' })
    await user.click(darkBtn)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true')

    const lightBtn = screen.getByRole('button', { name: 'Light theme' })
    await user.click(lightBtn)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true')
  })

  it('renders Progress safely even when max is 0 (no division by zero)', () => {
    render(<Progress value={0} max={0} label="Eligible prayers" valueText="N/A" />)
    const bar = screen.getByRole('progressbar', { name: 'Eligible prayers' })
    expect(bar).toHaveAttribute('aria-valuetext', 'N/A')
  })

  it('renders Button loading state as disabled and aria-busy', () => {
    render(<Button isLoading>Saving</Button>)
    const btn = screen.getByRole('button', { name: 'Saving' })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
  })

  it('renders EmptyState and ErrorState with retry callback', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(
      <>
        <EmptyState title="Nothing here" description="No entries yet." />
        <ErrorState description="Network timeout." onRetry={onRetry} />
      </>,
    )

    expect(screen.getByText('Nothing here')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
