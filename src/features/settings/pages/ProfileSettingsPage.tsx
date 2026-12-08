import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2, Upload, User } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import {
  fetchMyProfile,
  fetchMySettings,
  getSignedAvatarUrl,
  removeMyAvatar,
  updateMyDisplayName,
  updateMySettings,
  updateMyUsername,
  uploadMyAvatar,
} from '@/features/auth/api'
import {
  CALCULATION_METHODS,
  displayNameSchema,
  MADHABS,
  usernameSchema,
} from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'

const COMMON_TIMEZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Asia/Kolkata',
  'Europe/London',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'America/Toronto',
  'Australia/Sydney',
]

export function ProfileSettingsPage() {
  const qc = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: fetchMyProfile })
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })
  const avatarUrlQuery = useQuery({
    queryKey: ['my-avatar-url', profileQuery.data?.avatar_path ?? null],
    queryFn: () => getSignedAvatarUrl(profileQuery.data?.avatar_path ?? null),
    enabled: Boolean(profileQuery.data?.avatar_path),
    staleTime: 240_000,
  })

  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [city, setCity] = useState('Lahore, Pakistan')
  const [timezone, setTimezone] = useState('Asia/Karachi')
  const [calculationMethod, setCalculationMethod] =
    useState<(typeof CALCULATION_METHODS)[number]>('Karachi')
  const [madhab, setMadhab] = useState<(typeof MADHABS)[number]>('Hanafi')

  const [profileSaving, setProfileSaving] = useState(false)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)

  useEffect(() => {
    if (profileQuery.data) {
      setDisplayName(profileQuery.data.display_name)
      setUsername(profileQuery.data.username)
    }
  }, [profileQuery.data])

  useEffect(() => {
    if (settingsQuery.data) {
      setCity(settingsQuery.data.city)
      setTimezone(settingsQuery.data.timezone)
      setCalculationMethod(settingsQuery.data.calculation_method)
      setMadhab(settingsQuery.data.madhab)
    }
  }, [settingsQuery.data])

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault()
    const dn = displayNameSchema.safeParse(displayName)
    if (!dn.success) {
      toast.error(dn.error.issues[0]?.message ?? 'Invalid display name.')
      return
    }
    const un = usernameSchema.safeParse(username)
    if (!un.success) {
      toast.error(un.error.issues[0]?.message ?? 'Invalid username.')
      return
    }

    setProfileSaving(true)
    try {
      if (dn.data !== profileQuery.data?.display_name) {
        await updateMyDisplayName(dn.data)
      }
      if (un.data !== profileQuery.data?.username) {
        await updateMyUsername(un.data)
      }
      await qc.invalidateQueries({ queryKey: ['my-profile'] })
      toast.success('Profile updated')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setProfileSaving(false)
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault()
    setSettingsSaving(true)
    try {
      await updateMySettings({
        city: city.trim(),
        timezone,
        calculation_method: calculationMethod,
        madhab,
      })
      await qc.invalidateQueries({ queryKey: ['my-settings'] })
      toast.success('Prayer settings saved')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSettingsSaving(false)
    }
  }

  async function handleAvatarSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setAvatarBusy(true)
    try {
      await uploadMyAvatar(file)
      await qc.invalidateQueries({ queryKey: ['my-profile'] })
      await qc.invalidateQueries({ queryKey: ['my-avatar-url'] })
      toast.success('Profile picture updated', {
        description: 'Stored privately with EXIF/GPS metadata removed.',
      })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setAvatarBusy(false)
    }
  }

  async function handleRemoveAvatar() {
    setAvatarBusy(true)
    try {
      await removeMyAvatar(profileQuery.data?.avatar_path ?? null)
      await qc.invalidateQueries({ queryKey: ['my-profile'] })
      await qc.invalidateQueries({ queryKey: ['my-avatar-url'] })
      toast.success('Profile picture removed')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setAvatarBusy(false)
    }
  }

  const isLoading = profileQuery.isLoading || settingsQuery.isLoading
  const hasError = profileQuery.isError || settingsQuery.isError

  return (
    <AppShell
      title="Profile & Settings"
      subtitle="Manage your profile, private avatar, and prayer calculation defaults"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="primary">
            <Link to="/settings">Profile &amp; Prayer Defaults</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/settings/privacy">Privacy &amp; Sharing</Link>
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : hasError ? (
          <ErrorState
            description="Could not load your account settings."
            onRetry={() => {
              void profileQuery.refetch()
              void settingsQuery.refetch()
            }}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Profile & Private Avatar */}
            <Card>
              <CardHeader>
                <CardTitle>Profile &amp; Private Avatar</CardTitle>
                <CardDescription>
                  Avatars are re-encoded to WebP (stripping EXIF/GPS metadata) and stored privately.
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleSaveProfile} noValidate>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-subtle">
                      {avatarUrlQuery.data ? (
                        <img
                          src={avatarUrlQuery.data}
                          alt="Your avatar"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-7 w-7 text-text-muted" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleAvatarSelect}
                        className="sr-only"
                        aria-label="Upload profile picture"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        isLoading={avatarBusy}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        Upload photo
                      </Button>
                      {profileQuery.data?.avatar_path ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={avatarBusy}
                          onClick={handleRemoveAvatar}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <FormField id="settings-display-name" label="Display name" required>
                    <Input
                      id="settings-display-name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </FormField>

                  <FormField
                    id="settings-username"
                    label="Username"
                    hint="Unique, lowercase, 3–30 characters."
                    required
                  >
                    <Input
                      id="settings-username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </FormField>
                </CardContent>
                <CardFooter className="justify-end">
                  <Button type="submit" size="sm" isLoading={profileSaving}>
                    Save profile
                  </Button>
                </CardFooter>
              </form>
            </Card>

            {/* Prayer Calculation Defaults */}
            <Card>
              <CardHeader>
                <CardTitle>Prayer Calculation Defaults</CardTitle>
                <CardDescription>
                  Used for local Adhan JS estimates. Changing timezone never rewrites past logs.
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleSaveSettings} noValidate>
                <CardContent className="space-y-4">
                  <FormField
                    id="settings-city"
                    label="City"
                    hint="City-level only; never shared with other members."
                    required
                  >
                    <Input
                      id="settings-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </FormField>

                  <FormField id="settings-timezone" label="Timezone (IANA)">
                    <select
                      id="settings-timezone"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      {COMMON_TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="settings-method" label="Calculation method">
                    <select
                      id="settings-method"
                      value={calculationMethod}
                      onChange={(e) =>
                        setCalculationMethod(e.target.value as (typeof CALCULATION_METHODS)[number])
                      }
                      className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      {CALCULATION_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="settings-madhab" label="Asr calculation (Madhab)">
                    <select
                      id="settings-madhab"
                      value={madhab}
                      onChange={(e) => setMadhab(e.target.value as (typeof MADHABS)[number])}
                      className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      {MADHABS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </CardContent>
                <CardFooter className="justify-end">
                  <Button type="submit" size="sm" isLoading={settingsSaving}>
                    Save defaults
                  </Button>
                </CardFooter>
              </form>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  )
}

