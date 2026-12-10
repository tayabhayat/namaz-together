import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { MotionConfig } from 'motion/react'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import {
  RequireActiveMember,
  RequireAdmin,
  RequireSession,
  RequireVerifiedEmail,
} from '@/app/guards/RouteGuards'
import { ThemeProvider } from '@/app/ThemeProvider'
import { Skeleton } from '@/components/ui/skeleton'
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
import { NotFoundPage, PrivacyPolicyPage, TermsPage } from '@/features/legal/pages/LegalPages'
import { DashboardPage } from '@/features/prayers/pages/DashboardPage'
import { queryClient } from '@/lib/query-client'

const LazyHistoryCalendarPage = lazy(() =>
  import('@/features/prayers/pages/HistoryCalendarPage').then((m) => ({
    default: m.HistoryCalendarPage,
  })),
)
const LazyAnalyticsPage = lazy(() =>
  import('@/features/analytics/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const LazyPrayerTimesPage = lazy(() =>
  import('@/features/prayer-times/pages/PrayerTimesPage').then((m) => ({
    default: m.PrayerTimesPage,
  })),
)
const LazyCommunityPage = lazy(() =>
  import('@/features/community/pages/CommunityPage').then((m) => ({
    default: m.CommunityPage,
  })),
)
const LazyMemberProfilePage = lazy(() =>
  import('@/features/community/pages/MemberProfilePage').then((m) => ({
    default: m.MemberProfilePage,
  })),
)
const LazyCirclesPage = lazy(() =>
  import('@/features/circles/pages/CirclesPage').then((m) => ({ default: m.CirclesPage })),
)
const LazyCircleDetailPage = lazy(() =>
  import('@/features/circles/pages/CircleDetailPage').then((m) => ({
    default: m.CircleDetailPage,
  })),
)
const LazyChallengesPage = lazy(() =>
  import('@/features/challenges/pages/ChallengesPage').then((m) => ({
    default: m.ChallengesPage,
  })),
)
const LazyQazaPage = lazy(() =>
  import('@/features/qaza/pages/QazaPage').then((m) => ({ default: m.QazaPage })),
)
const LazyNotificationsPage = lazy(() =>
  import('@/features/notifications/pages/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  })),
)
const LazyProfileSettingsPage = lazy(() =>
  import('@/features/settings/pages/ProfileSettingsPage').then((m) => ({
    default: m.ProfileSettingsPage,
  })),
)
const LazyPrivacySettingsPage = lazy(() =>
  import('@/features/settings/pages/PrivacySettingsPage').then((m) => ({
    default: m.PrivacySettingsPage,
  })),
)
const LazyAdminPage = lazy(() =>
  import('@/features/admin/pages/AdminPage').then((m) => ({ default: m.AdminPage })),
)

const DevDesignShowcasePage = import.meta.env.DEV
  ? lazy(() => import('@/features/dev-showcase/DesignShowcasePage'))
  : null

function RouteSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-bg p-6">
          <div className="mx-auto max-w-4xl space-y-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

function ProtectedLazy({ children }: { children: ReactNode }) {
  return (
    <RequireActiveMember>
      <RouteSuspense>{children}</RouteSuspense>
    </RequireActiveMember>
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
                  {/* Public / Auth / Legal routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/invite" element={<InvitePage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/auth/callback" element={<AuthCallbackPage />} />
                  <Route path="/unauthorized" element={<UnauthorizedPage />} />
                  <Route path="/privacy" element={<PrivacyPolicyPage />} />
                  <Route path="/terms" element={<TermsPage />} />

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
                      <ProtectedLazy>
                        <LazyHistoryCalendarPage />
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/analytics"
                    element={
                      <ProtectedLazy>
                        <LazyAnalyticsPage />
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/prayer-times"
                    element={
                      <ProtectedLazy>
                        <LazyPrayerTimesPage />
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/qaza"
                    element={
                      <ProtectedLazy>
                        <LazyQazaPage />
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/community"
                    element={
                      <ProtectedLazy>
                        <RequireVerifiedEmail title="Community">
                          <LazyCommunityPage />
                        </RequireVerifiedEmail>
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/u/:username"
                    element={
                      <ProtectedLazy>
                        <RequireVerifiedEmail title="Member Profile">
                          <LazyMemberProfilePage />
                        </RequireVerifiedEmail>
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/circles"
                    element={
                      <ProtectedLazy>
                        <RequireVerifiedEmail title="Private Prayer Circles">
                          <LazyCirclesPage />
                        </RequireVerifiedEmail>
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/circles/:id"
                    element={
                      <ProtectedLazy>
                        <RequireVerifiedEmail title="Private Prayer Circle">
                          <LazyCircleDetailPage />
                        </RequireVerifiedEmail>
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/challenges"
                    element={
                      <ProtectedLazy>
                        <RequireVerifiedEmail title="Consistency Challenges">
                          <LazyChallengesPage />
                        </RequireVerifiedEmail>
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/notifications"
                    element={
                      <ProtectedLazy>
                        <LazyNotificationsPage />
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <ProtectedLazy>
                        <LazyProfileSettingsPage />
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/settings/privacy"
                    element={
                      <ProtectedLazy>
                        <LazyPrivacySettingsPage />
                      </ProtectedLazy>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <RequireActiveMember>
                        <RequireAdmin>
                          <RouteSuspense>
                            <LazyAdminPage />
                          </RouteSuspense>
                        </RequireAdmin>
                      </RequireActiveMember>
                    }
                  />

                  {/* Dev-only showcase (stripped from production bundle) */}
                  {import.meta.env.DEV && DevDesignShowcasePage ? (
                    <Route
                      path="/dev/showcase"
                      element={
                        <RouteSuspense>
                          <DevDesignShowcasePage />
                        </RouteSuspense>
                      }
                    />
                  ) : null}

                  <Route path="*" element={<NotFoundPage />} />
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
