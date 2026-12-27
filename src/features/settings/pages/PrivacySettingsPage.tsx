import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Lock, ShieldOff } from 'lucide-react'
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
    description: 'Lets non-blocked members find your display name and username.',
  },
  {
    key: 'share_daily_count',
    label: 'Share daily completed prayer count',
    description: 'Shows only your completed count, never denominators or excused status.',
  },
  {
    key: 'share_prayer_indicators',
    label: 'Share individual completed prayer indicators',
    description: 'Shows completed prayers only. Unmarked prayers never imply missed status.',
  },
  {
    key: 'share_weekly_summary',
    label: 'Share weekly completed total',
    description: 'Shows your weekly completed count without exemption-adjusted denominators.',
  },
  {
    key: 'share_monthly_summary',
    label: 'Share monthly completed total',
    description: 'Shows your monthly completed count without exemption-adjusted denominators.',
  },
  {
    key: 'share_current_streak',
    label: 'Share current streak count',
    description: 'Shows your current personal streak without public rankings.',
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
      subtitle="All sharing starts off. Choose each option independently."
    >
      <div className="space-y-6">
        <nav aria-label="Settings sections" className="flex gap-6 border-b border-border">
          <Link
            to="/settings"
            className="inline-flex min-h-11 items-center border-b-2 border-transparent px-1 pb-2 pt-2 text-sm font-medium text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            Profile &amp; Prayer Defaults
          </Link>
          <Link
            to="/settings/privacy"
            aria-current="page"
            className="inline-flex min-h-11 items-center border-b-2 border-primary px-1 pb-2 pt-2 text-sm font-medium text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            Privacy &amp; Sharing
          </Link>
        </nav>

        {privacyQuery.isLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : privacyQuery.isError ? (
          <ErrorState
            description="Couldn't load your privacy preferences."
            onRetry={() => void privacyQuery.refetch()}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* Granular Consent Controls — flat hairline-divided rows */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Sharing Controls</CardTitle>
                <CardDescription className="text-xs">
                  Changes apply immediately on future requests. Anything another member already saw
                  or screenshotted can&apos;t be recalled.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <p className="pb-1.5 text-xs font-medium text-text-muted">Directory</p>
                  <div className="border-y border-border">
                    {CONSENT_ITEMS.slice(0, 1).map((item) => (
                      <div key={item.key} className="flex items-start justify-between gap-4 py-3.5">
                        <div className="min-w-0 space-y-0.5">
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

                <div>
                  <p className="pb-1.5 text-xs font-medium text-text-muted">Progress sharing</p>
                  <div className="divide-y divide-border border-y border-border">
                    {CONSENT_ITEMS.slice(1).map((item) => (
                      <div key={item.key} className="flex items-start justify-between gap-4 py-3.5">
                        <div className="min-w-0 space-y-0.5">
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
                  onClick={() => void saveSettings(ALL_OFF, 'All sharing revoked')}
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

            {/* Live shared-field preview — single clean divided panel */}
            <aside className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface lg:col-span-5">
              <div className="p-5 space-y-4">
                <div className="space-y-0.5">
                  <h2 className="text-[15px] font-semibold tracking-tight text-text">
                    What members can see
                  </h2>
                  <p className="text-xs text-text-muted">
                    Preview of fields visible to non-blocked registered members.
                  </p>
                </div>

                {!anyEnabled ? (
                  <div className="space-y-1.5 py-4 text-center">
                    <Lock className="mx-auto h-5 w-5 text-primary-text" aria-hidden="true" />
                    <p className="text-sm font-medium text-text">Completely private</p>
                    <p className="text-xs text-text-muted">
                      Other members can&apos;t find your profile or view any prayer summaries.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-text">
                        {profileQuery.data?.display_name ?? 'Your Name'}
                      </span>
                      <Badge variant="neutral">@{profileQuery.data?.username ?? 'username'}</Badge>
                    </div>
                    <ul className="space-y-1.5 text-xs text-text">
                      {draft.directory_visible ? (
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                          Discoverable in member directory
                        </li>
                      ) : null}
                      {draft.share_daily_count ? (
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                          Daily completed count (e.g. &ldquo;3 completed&rdquo;)
                        </li>
                      ) : null}
                      {draft.share_prayer_indicators ? (
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                          Completed prayer checkmarks only
                        </li>
                      ) : null}
                      {draft.share_weekly_summary ? (
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                          Weekly completed total
                        </li>
                      ) : null}
                      {draft.share_monthly_summary ? (
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                          Monthly completed total
                        </li>
                      ) : null}
                      {draft.share_current_streak ? (
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                          Current streak count
                        </li>
                      ) : null}
                    </ul>
                  </div>
                )}
              </div>

              <div className="p-5 space-y-1">
                <p className="text-xs font-semibold text-text">Always private</p>
                <p className="text-xs leading-relaxed text-text-muted">
                  Missed prayers, excused statuses, private denominators, Qaza records, email
                  addresses, and exact locations are never shared with other members or
                  administrators.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  )
}
