import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { AuthLayout } from '@/features/auth/components/AuthLayout'

export function PrivacyPolicyPage() {
  return (
    <AuthLayout
      title="Privacy Policy"
      subtitle="How Namaz Together stores and protects your personal prayer data."
      wide
    >
      <Card>
        <CardContent className="space-y-5 pt-6 text-sm leading-relaxed text-text-muted">
          <p>
            Namaz Together is a free, non-commercial prayer tracker built for friends and family.
            Religious activity is private by default.
          </p>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">1. What we store and how sign-in works</h2>
            <p>
              We store only what your account needs: your email address (used to sign in), full
              name, username, optional profile photo (converted to WebP with EXIF and GPS metadata
              removed), city-level prayer timing settings, and the prayer or Qaza records you enter.
              This initial release does not use third-party email verification, so email addresses
              act as sign-in credentials rather than independently verified identities. Permissions
              and ownership are tied to your internal account ID.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">2. Sharing starts off</h2>
            <p>
              Directory visibility and all five sharing options (daily completed count, completed
              prayer indicators, weekly total, monthly total, and current streak) start disabled.
              Missed prayers, excused statuses, private denominators, Qaza records, email addresses,
              and exact locations are never shared with other members or administrators.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">3. Revoking consent and blocking</h2>
            <p>
              You can turn off any sharing setting or block another member at any time. Changes
              apply immediately to new requests, though anything another person already saw or
              captured in a screenshot cannot be recalled.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">4. Push notifications &amp; connected devices</h2>
            <p>
              If you choose to enable background prayer notifications, we store your browser&apos;s
              Web Push subscription endpoint, encryption keys, and a simple device label (such as
              &ldquo;Android Browser&rdquo; or &ldquo;iPhone / iPad&rdquo;) solely to deliver
              reminders you configured. Push notifications never expose private missed or excused
              statuses on your lock screen. Signing out automatically removes the current
              browser&apos;s subscription, and you can remove any device anytime in Notifications.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">5. Passwords, exports, and deletion</h2>
            <p>
              Automated email password reset is not enabled in this release because no external
              email service is connected. While signed in, you can change your password anytime in
              Profile &amp; Settings after confirming your current password. You can also export
              your logs as JSON or CSV, or permanently delete your account, which immediately removes
              your profile, prayer logs, Qaza records, push subscriptions, relationships, private
              photo, and login.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">6. Contact</h2>
            <p>
              For privacy questions or data requests, contact:{' '}
              <span className="font-medium text-text">tayabhayat36@gmail.com</span>.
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
      title="Terms of Use"
      subtitle="Simple ground rules for using Namaz Together."
      wide
    >
      <Card>
        <CardContent className="space-y-5 pt-6 text-sm leading-relaxed text-text-muted">
          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">1. Personal tool, not a religious ruling</h2>
            <p>
              Namaz Together helps you keep a personal prayer log and optionally share updates with
              friends and family. Prayer timings are astronomical estimates and may differ from your
              local mosque. Nothing in this app is a religious ruling (fatwa) or a measure of
              religious standing.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">2. Audience and account security</h2>
            <p>
              This app is free, non-commercial, and intended for adult friends and family. Keep your
              password saved somewhere safe, since automated email password reset is not turned on
              in this initial release. You can change your password anytime in Profile &amp;
              Settings while signed in.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">3. Community conduct</h2>
            <p>
              Respect other members&apos; privacy. Harassment, impersonation, sharing screenshots of
              another member&apos;s activity without permission, or trying to bypass privacy controls
              may lead to account suspension.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-sm font-semibold text-text">4. Availability and contact</h2>
            <p>
              This personal service runs on free-tier hosting on a best-effort basis. Export your
              prayer logs from Settings whenever you want a local backup. Operator contact:{' '}
              <span className="font-medium text-text">tayabhayat36@gmail.com</span>.
            </p>
          </section>

          <div className="flex gap-2 pt-2">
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
    <AuthLayout title="Page not found" subtitle="That address doesn't match any page here.">
      <Card>
        <CardContent className="space-y-4 pt-6 text-center">
          <p className="text-sm text-text-muted">
            Check the link or head back to your dashboard.
          </p>
          <Button asChild size="sm">
            <Link to="/">Return to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
