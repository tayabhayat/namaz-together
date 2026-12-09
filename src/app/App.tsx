import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import { MotionConfig } from 'motion/react'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { RequireActiveMember, RequireSession } from '@/app/guards/RouteGuards'
import { ThemeProvider } from '@/app/ThemeProvider'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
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
import { DashboardPage } from '@/features/prayers/pages/DashboardPage'
import { PrivacySettingsPage } from '@/features/settings/pages/PrivacySettingsPage'
import { ProfileSettingsPage } from '@/features/settings/pages/ProfileSettingsPage'
import { queryClient } from '@/lib/query-client'

const LazyAnalyticsPage = lazy(() =>
  import('@/features/analytics/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const LazyHistoryCalendarPage = lazy(() =>
  import('@/features/prayers/pages/HistoryCalendarPage').then((m) => ({
    default: m.HistoryCalendarPage,
  })),
)

const DevDesignShowcasePage = import.meta.env.DEV
  ? lazy(() => import('@/features/dev-showcase/DesignShowcasePage'))
  : null

function PlannedPhaseRoute({ title, phase }: { title: string; phase: string }) {
  return (
    <AppShell title={title} subtitle={`Scheduled for ${phase}`}>
      <EmptyState
        title={`${title} is scheduled for ${phase}`}
        description="This route is protected by your active membership and will be implemented in its designated phase."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/">Return to Dashboard</Link>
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
                        <DashboardPage />
                      </RequireActiveMember>
                    }
                  />
                  <Route path="/dashboard" element={<Navigate to="/" replace />} />
                  <Route
                    path="/calendar"
                    element={
                      <RequireActiveMember>
                        <Suspense
                          fallback={
                            <div className="p-6">
                              <Skeleton className="h-64 w-full" />
                            </div>
                          }
                        >
                          <LazyHistoryCalendarPage />
                        </Suspense>
                      </RequireActiveMember>
                    }
                  />
                  <Route
                    path="/analytics"
                    element={
                      <RequireActiveMember>
                        <Suspense
                          fallback={
                            <div className="p-6">
                              <Skeleton className="h-64 w-full" />
                            </div>
                          }
                        >
                          <LazyAnalyticsPage />
                        </Suspense>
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
                        <DashboardPage />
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
