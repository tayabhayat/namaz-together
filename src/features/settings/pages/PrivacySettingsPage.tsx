import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Eye, Lock, ShieldOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import { fetchMyPrivacy, fetchMyProfile, updateMyPrivacy } from '@/features/auth/api'
import type { PrivacySettings } from '@/features/auth/types'
import { toSafeErrorMessage } from '@/lib/errors'

const ALL_OFF: PrivacySettings = {
  directory_visible: false,
  share_daily_count: false,
  share_prayer_indicators: false,
  share_weekly_summary: false,
  share_monthly_summary: false,
  share_current_streak: false,
}

const CONSENT_ITEMS: {
  key: keyof Omit<PrivacySettings, 'updated_at'>
  label: string
  description: string
}[] = [
  {
    key: 'directory_visible',
    label: 'Appear in registered member directory',
    description: 'Allows other registered, non-blocked members to find your display name and username.',
  },
  {
    key: 'share_daily_count',
    label: 'Share daily completed prayer count',
    description: 'Shows only completed count (never denominators or excused status).',
  },
  {
    key: 'share_prayer_indicators',
    label: 'Share individual completed prayer indicators',
    description: 'Shows completed checkmarks per prayer; absent indicators never imply a missed prayer.',
  },
  {
    key: 'share_weekly_summary',
    label: 'Share weekly completed total',
    description: 'Shows total completed prayers over the week with no exemption-adjusted denominator.',
  },
  {
    key: 'share_monthly_summary',
    label: 'Share monthly completed total',
    description: 'Shows total completed prayers over the month with no exemption-adjusted denominator.',
  },
  {
    key: 'share_current_streak',
    label: 'Share current streak count',
    description: 'Shows your current personal streak to authorized members (never publicly ranked).',
  },
]

export function PrivacySettingsPage() {
  const qc = useQueryClient()
  const privacyQuery = useQuery({ queryKey: ['my-privacy'], queryFn: fetchMyPrivacy })
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: fetchMyProfile })

  const [draft, setDraft] = useState<PrivacySettings>(ALL_OFF)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (privacyQuery.data) {
      setDraft({
        directory_visible: privacyQuery.data.directory_visible,
        share_daily_count: privacyQuery.data.share_daily_count,
        share_prayer_indicators: privacyQuery.data.share_prayer_indicators,
        share_weekly_summary: privacyQuery.data.share_weekly_summary,
        share_monthly_summary: privacyQuery.data.share_monthly_summary,
        share_current_streak: privacyQuery.data.share_current_streak,
      })
    }
  }, [privacyQuery.data])

  async function saveSettings(next: PrivacySettings, successMessage: string) {
    setSaving(true)
    try {
      const updated = await updateMyPrivacy(next)
      setDraft({
        directory_visible: updated.directory_visible,
        share_daily_count: updated.share_daily_count,
        share_prayer_indicators: updated.share_prayer_indicators,
        share_weekly_summary: updated.share_weekly_summary,
        share_monthly_summary: updated.share_monthly_summary,
        share_current_streak: updated.share_current_streak,
      })
      await qc.invalidateQueries({ queryKey: ['my-privacy'] })
      toast.success(successMessage)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const anyEnabled = Object.entries(draft).some(
    ([key, val]) => key !== 'updated_at' && val === true,
  )

  return (
    <AppShell
      title="Privacy & Consent"
      subtitle="All sharing starts disabled — control every category independently"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/settings">Profile &amp; Prayer Defaults</Link>
          </Button>
          <Button asChild size="sm" variant="primary">
            <Link to="/settings/privacy">Privacy &amp; Sharing</Link>
          </Button>
        </div>

        {privacyQuery.isLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : privacyQuery.isError ? (
          <ErrorState
            description="Could not load your privacy preferences."
            onRetry={() => void privacyQuery.refetch()}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Granular Consent Controls</CardTitle>
                <CardDescription>
                  Changes take effect immediately on all subsequent server requests. Previously
                  viewed information or screenshots cannot be recalled.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-text-muted">Directory discoverability</p>
                  {CONSENT_ITEMS.slice(0, 1).map((item) => (
                    <div
                      key={item.key}
                      className="flex items-start justify-between gap-4 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5"
                    >
                      <div className="space-y-0.5">
                        <label
                          htmlFor={`privacy-${item.key}`}
                          className="text-sm font-medium text-text"
                        >
                          {item.label}
                        </label>
                        <p className="text-xs text-text-muted">{item.description}</p>
                      </div>
                      <Switch
                        id={`privacy-${item.key}`}
                        checked={Boolean(draft[item.key])}
                        onCheckedChange={(checked) =>
                          setDraft((prev) => ({ ...prev, [item.key]: checked }))
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-text-muted">
                    Progress sharing categories (5 independent controls)
                  </p>
                  <div className="space-y-2.5">
                    {CONSENT_ITEMS.slice(1).map((item) => (
                      <div
                        key={item.key}
                        className="flex items-start justify-between gap-4 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5"
                      >
                        <div className="space-y-0.5">
                          <label
                            htmlFor={`privacy-${item.key}`}
                            className="text-sm font-medium text-text"
                          >
                            {item.label}
                          </label>
                          <p className="text-xs text-text-muted">{item.description}</p>
                        </div>
                        <Switch
                          id={`privacy-${item.key}`}
                          checked={Boolean(draft[item.key])}
                          onCheckedChange={(checked) =>
                            setDraft((prev) => ({ ...prev, [item.key]: checked }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!anyEnabled || saving}
                  onClick={() => void saveSettings(ALL_OFF, 'All sharing consent revoked')}
                >
                  <ShieldOff className="h-4 w-4" aria-hidden="true" />
                  Revoke all sharing
                </Button>
                <Button
                  type="button"
                  size="sm"
                  isLoading={saving}
                  onClick={() => void saveSettings(draft, 'Privacy preferences saved')}
                >
                  Save preferences
                </Button>
              </CardFooter>
            </Card>

            {/* Live shared-field preview */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  <CardTitle>What authorized members can see</CardTitle>
                </div>
                <CardDescription>
                  Live preview of fields visible to non-blocked registered members.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {!anyEnabled ? (
                  <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle p-4 text-center space-y-1.5">
                    <Lock className="mx-auto h-5 w-5 text-primary-text" aria-hidden="true" />
                    <p className="font-medium text-text">Completely private</p>
                    <p className="text-xs text-text-muted">
                      No other member can discover your profile or view any prayer summaries.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-text">
                        {profileQuery.data?.display_name ?? 'Your Name'}
                      </span>
                      <Badge variant="neutral">@{profileQuery.data?.username ?? 'username'}</Badge>
                    </div>
                    <ul className="space-y-1.5 pt-2 text-xs text-text-muted">
                      {draft.directory_visible ? (
                        <li className="flex items-center gap-1.5 text-text">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                          Discoverable in registered member directory
                        </li>
                      ) : null}
                      {draft.share_daily_count ? (
                        <li className="flex items-center gap-1.5 text-text">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                          Daily completed count (e.g. &ldquo;3 completed&rdquo;)
                        </li>
                      ) : null}
                      {draft.share_prayer_indicators ? (
                        <li className="flex items-center gap-1.5 text-text">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                          Completed prayer checkmarks only
                        </li>
                      ) : null}
                      {draft.share_weekly_summary ? (
                        <li className="flex items-center gap-1.5 text-text">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                          Weekly completed total
                        </li>
                      ) : null}
                      {draft.share_monthly_summary ? (
                        <li className="flex items-center gap-1.5 text-text">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                          Monthly completed total
                        </li>
                      ) : null}
                      {draft.share_current_streak ? (
                        <li className="flex items-center gap-1.5 text-text">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                          Current streak count
                        </li>
                      ) : null}
                    </ul>
                  </div>
                )}

                <div className="rounded-[var(--radius-control)] border border-border p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-text">Always strictly private</p>
                  <p className="text-xs text-text-muted">
                    Missed prayers, excused statuses and reasons, private denominators, Qaza
                    records, email address, and exact location are never exposed to other members or
                    administrators.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  )
}

