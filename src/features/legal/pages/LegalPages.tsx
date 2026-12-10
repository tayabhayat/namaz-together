import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthLayout } from '@/features/auth/components/AuthLayout'

export function PrivacyPolicyPage() {
  return (
    <AuthLayout
      title="Privacy Policy"
      subtitle="How Namaz Together collects, protects, and lets you control your personal data"
      wide
    >
      <Card>
        <CardHeader>
          <CardTitle>Core Privacy Commitments</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-text-muted leading-relaxed">
          <p>
            Namaz Together is a free, non-commercial personal prayer tracking and voluntary
            friends-and-family accountability web application. We treat religious activity as
            sensitive personal data.
          </p>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">1. What We Collect</h2>
            <p>
              We collect only the minimum information required to operate your account: your email
              address (for authentication and password recovery), chosen username, display name,
              optional profile picture (stored privately with EXIF/GPS metadata stripped), city-level
              prayer timing preferences, and the prayer/Qaza records you explicitly enter.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">2. Sharing Is Off by Default</h2>
            <p>
              Directory discoverability and all five progress-sharing categories (daily completed
              count, completed prayer indicators, weekly total, monthly total, and current streak)
              are disabled by default. Missed prayers, excused statuses and reasons, private
              denominators, Qaza records, email addresses, and exact locations are never shared with
              other members or administrators.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">3. Consent Revocation &amp; Blocking</h2>
            <p>
              You may revoke any sharing category or block another member at any time. Revocation
              takes effect immediately on all subsequent server requests; however, information
              previously viewed or screenshotted by another member cannot be recalled.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">4. Data Export &amp; Account Deletion</h2>
            <p>
              You may export your own records (JSON/CSV) or permanently delete your account at any
              time from Profile &amp; Settings. Account deletion immediately revokes access and
              removes your profile, prayer logs, Qaza records, relationships, private avatar, and
              authentication identity.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">5. Contact</h2>
            <p>
              For privacy questions or data inquiries, contact the community operator at:{' '}
              <span className="font-medium text-text">[OWNER_CONTACT_EMAIL_PLACEHOLDER]</span>.
            </p>
          </section>
          <div className="pt-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Namaz Together
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}

export function TermsPage() {
  return (
    <AuthLayout
      title="Terms of Use & Community Guidelines"
      subtitle="Respectful, non-commercial use of Namaz Together"
      wide
    >
      <Card>
        <CardHeader>
          <CardTitle>Terms &amp; Guidelines</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-text-muted leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">1. Personal Tool, Not a Religious Authority</h2>
            <p>
              Namaz Together is a personal consistency tracking and supportive community tool.
              Calculated prayer timings are astronomical estimates that may differ from local mosque
              schedules. Nothing in this application constitutes a religious ruling (fatwa) or a
              measure of religious merit.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">2. Adult Friends-and-Family Audience</h2>
            <p>
              The initial release is intended for adult friends and family invited by an
              administrator. Registration is completely free and non-commercial.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">3. Respectful Community Conduct</h2>
            <p>
              Supportive encouragement is meant to uplift others gently. Harassment, impersonation,
              sharing screenshots of others&apos; activity without permission, or attempting to bypass
              privacy boundaries may result in account suspension.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">4. Availability &amp; Operator Contact</h2>
            <p>
              This non-commercial service is provided on a best-effort basis using free-tier hosting.
              You are encouraged to export your personal logs periodically. Operator contact:{' '}
              <span className="font-medium text-text">[OWNER_CONTACT_EMAIL_PLACEHOLDER]</span>.
            </p>
          </section>
          <div className="pt-2 flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Namaz Together
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/privacy">Privacy Policy</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}

export function NotFoundPage() {
  return (
    <AuthLayout title="Page not found" subtitle="The page you requested does not exist">
      <Card>
        <CardContent className="space-y-4 pt-6 text-center">
          <p className="text-sm text-text-muted">
            Check the web address or return to your dashboard.
          </p>
          <Button asChild size="sm">
            <Link to="/">Return to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}

