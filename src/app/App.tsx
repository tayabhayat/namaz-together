import { QueryClientProvider } from '@tanstack/react-query'
import { CheckCircle2, Layers, Lock, ShieldCheck } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { MotionConfig } from 'motion/react'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { RequireActiveMember, RequireSession } from '@/app/guards/RouteGuards'
import { ThemeProvider } from '@/app/ThemeProvider'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/states'
import { Toaster } from '@/components/ui/toaster'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { AuthCallbackPage } from '@/features/auth/pages/AuthCallbackPage'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { InvitePage } from '@/features/auth/pages/InvitePage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { OnboardingPage } from '@/features/auth/pages/OnboardingPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage'
import { SuspendedPage } from '@/features/auth/pages/SuspendedPage'
import { UnauthorizedPage } from '@/features/auth/pages/UnauthorizedPage'
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage'
import { PrivacySettingsPage } from '@/features/settings/pages/PrivacySettingsPage'
import { ProfileSettingsPage } from '@/features/settings/pages/ProfileSettingsPage'
import { queryClient } from '@/lib/query-client'

const DevDesignShowcasePage = import.meta.env.DEV
  ? lazy(() => import('@/features/dev-showcase/DesignShowcasePage'))
  : null

function FoundationOverviewPage() {
  return (
    <AppShell
      title="Namaz Together"
      subtitle="Private, consent-based daily prayer tracking for friends and family"
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Private by Default</CardTitle>
                <Lock className="h-4 w-4 text-primary-text" aria-hidden="true" />
              </div>
              <CardDescription>
                All sharing categories start disabled. Missed, excused, and Qaza records stay
                strictly private.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="completed">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Deny-by-default RLS
              </Badge>
              <Button asChild size="sm" variant="outline">
                <Link to="/settings/privacy">Privacy settings</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Invite-Only Access</CardTitle>
                <ShieldCheck className="h-4 w-4 text-primary-text" aria-hidden="true" />
              </div>
              <CardDescription>
                Server-enforced membership with single-use expiring tokens and admin-controlled
                registration mode.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="completed">Active Membership</Badge>
            </CardContent>
          </Card>

          <Card className="sm:col-span-2 lg:col-span-1">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>WCAG 2.2 AA Themes</CardTitle>
                <Layers className="h-4 w-4 text-primary-text" aria-hidden="true" />
              </div>
              <CardDescription>
                Light, dark, and system themes verified for contrast, keyboard navigation, and
                reduced motion.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {import.meta.env.DEV ? (
                <Button asChild size="sm">
                  <Link to="/dev/showcase">Open UI Showcase (Dev)</Link>
                </Button>
              ) : (
                <Badge variant="completed">Foundation Verified</Badge>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Modules</CardTitle>
            <CardDescription>
              Daily prayer tracking, analytics, and community circles are scheduled for Phases 3–6.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5">
              <p className="font-medium text-text">Phase 3 — Prayer Tracking</p>
              <p className="mt-1 text-xs text-text-muted">
                Five daily prayers, local timezone boundaries, history calendar, streaks, and
                analytics.
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5">
              <p className="font-medium text-text">Phase 4 — Community &amp; Circles</p>
              <p className="mt-1 text-xs text-text-muted">
                Granular consented summaries, private prayer circles, follow/block, and reactions.
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5">
              <p className="font-medium text-text">Phases 5–6 — Prayer Times &amp; Ops</p>
              <p className="mt-1 text-xs text-text-muted">
                Adhan timings, private Qaza, reminders, announcements, export, and account deletion.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}

function PlannedPhaseRoute({ title, phase }: { title: string; phase: string }) {
  return (
    <AppShell title={title} subtitle={`Scheduled for ${phase}`}>
      <EmptyState
        title={`${title} is scheduled for ${phase}`}
        description="This route is protected by your active membership and will be implemented in its designated phase."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/">Return to Overview</Link>
          </Button>
        }
      />
    </AppShell>
  )
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <MotionConfig reducedMotion="user">
              <BrowserRouter>
                <Routes>
                  {/* Public / Auth routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/invite" element={<InvitePage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/auth/callback" element={<AuthCallbackPage />} />
                  <Route path="/unauthorized" element={<UnauthorizedPage />} />

                  {/* Authenticated lifecycle routes */}
                  <Route
                    path="/onboarding"
                    element={
                      <RequireSession>
                        <OnboardingPage />
                      </RequireSession>
                    }
                  />
                  <Route
                    path="/suspended"
                    element={
                      <RequireSession>
                        <SuspendedPage />
                      </RequireSession>
                    }
                  />

                  {/* Active-member protected routes */}
                  <Route
                    path="/"
                    element={
                      <RequireActiveMember>
                        <FoundationOverviewPage />
                      </RequireActiveMember>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <RequireActiveMember>
                        <ProfileSettingsPage />
                      </RequireActiveMember>
                    }
                  />
                  <Route
                    path="/settings/privacy"
                    element={
                      <RequireActiveMember>
                        <PrivacySettingsPage />
                      </RequireActiveMember>
                    }
                  />
                  <Route
                    path="/calendar"
                    element={
                      <RequireActiveMember>
                        <PlannedPhaseRoute title="Prayer History" phase="Phase 3" />
                      </RequireActiveMember>
                    }
                  />
                  <Route
                    path="/analytics"
                    element={
                      <RequireActiveMember>
                        <PlannedPhaseRoute title="Analytics" phase="Phase 3" />
                      </RequireActiveMember>
                    }
                  />
                  <Route
                    path="/prayer-times"
                    element={
                      <RequireActiveMember>
                        <PlannedPhaseRoute title="Prayer Times" phase="Phase 5" />
                      </RequireActiveMember>
                    }
                  />
                  <Route
                    path="/community"
                    element={
                      <RequireActiveMember>
                        <PlannedPhaseRoute title="Community" phase="Phase 4" />
                      </RequireActiveMember>
                    }
                  />

                  {/* Dev-only showcase (stripped from production bundle) */}
                  {import.meta.env.DEV && DevDesignShowcasePage ? (
                    <Route
                      path="/dev/showcase"
                      element={
                        <Suspense
                          fallback={
                            <div className="p-6">
                              <Skeleton className="h-32 w-full" />
                            </div>
                          }
                        >
                          <DevDesignShowcasePage />
                        </Suspense>
                      }
                    />
                  ) : null}

                  <Route
                    path="*"
                    element={
                      <RequireActiveMember>
                        <FoundationOverviewPage />
                      </RequireActiveMember>
                    }
                  />
                </Routes>
              </BrowserRouter>
              <Toaster />
            </MotionConfig>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
