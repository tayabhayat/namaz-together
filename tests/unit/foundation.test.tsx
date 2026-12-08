import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { App } from '@/app/App'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { EmptyState, ErrorState } from '@/components/ui/states'

describe('Phase 1 UI Foundation', () => {
  it('renders the responsive application shell and overview', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Namaz Together' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument()
  })

  it('toggles between light and dark themes via accessible buttons', async () => {
    const user = userEvent.setup()
    render(<App />)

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

