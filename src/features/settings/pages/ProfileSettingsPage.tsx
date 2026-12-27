import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, EyeOff, KeyRound, Trash2, Upload, User } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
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
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import {
  changeMyPassword,
  fetchMyProfile,
  fetchMySettings,
  getSignedAvatarUrl,
  removeMyAvatar,
  updateMyDisplayName,
  updateMySettings,
  updateMyUsername,
  uploadMyAvatar,
} from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import {
  CALCULATION_METHODS,
  changePasswordSchema,
  displayNameSchema,
  MADHABS,
  usernameSchema,
} from '@/features/auth/schemas'
import { InstallAppCard } from '@/features/pwa/components/InstallAppCard'
import { toSafeErrorMessage } from '@/lib/errors'
import { clearSensitiveCaches } from '@/lib/query-client'
import { getSupabaseClient } from '@/lib/supabase'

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
  const navigate = useNavigate()
  const { signOut } = useAuth()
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
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteOwnedCircles, setDeleteOwnedCircles] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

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
      toast.success('Prayer defaults saved')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSettingsSaving(false)
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmNewPassword,
    })
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Check your password entries.')
      return
    }
    setPasswordSaving(true)
    try {
      await changeMyPassword(parsed.data.currentPassword, parsed.data.newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      toast.success('Password updated')
    } catch (err) {
      toast.error(toSafeErrorMessage(err, "Couldn't change password."))
    } finally {
      setPasswordSaving(false)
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
        description: 'Stored privately with camera metadata removed.',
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

  async function handleExport(format: 'json' | 'csv') {
    setExporting(true)
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase.rpc('export_my_data')
      if (error) throw error

      let content = ''
      let mime = 'application/json'
      let ext = 'json'

      if (format === 'json') {
        content = JSON.stringify(data, null, 2)
      } else {
        mime = 'text/csv;charset=utf-8'
        ext = 'csv'
        const payload = data as {
          prayer_logs?: {
            local_date: string
            prayer: string
            status: string
            timezone_at_entry: string
            updated_at: string
          }[]
        }
        const rows = payload.prayer_logs ?? []
        const lines = [
          'local_date,prayer,status,timezone_at_entry,updated_at',
          ...rows.map(
            (r) =>
              `${r.local_date},${r.prayer},${r.status},"${r.timezone_at_entry}",${r.updated_at}`,
          ),
        ]
        content = lines.join('\n')
      }

      const blob = new Blob([content], { type: mime })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `namaz-together-export.${ext}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Exported ${ext.toUpperCase()} file`)
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm.trim() !== 'DELETE') {
      toast.error('Type DELETE to confirm permanent account deletion.')
      return
    }
    setDeletingAccount(true)
    try {
      const supabase = getSupabaseClient()
      const { error: fnErr } = await supabase.functions.invoke('delete-account', {
        body: { confirmText: 'DELETE', deleteOwnedCircles },
      })

      if (fnErr) {
        const { error: rpcErr } = await supabase.rpc('request_account_deletion', {
          p_delete_owned_circles: deleteOwnedCircles,
        })
        if (rpcErr) throw rpcErr
      }

      clearSensitiveCaches()
      await signOut({ localOnly: true })
      toast.success('Your account and data have been removed.')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setDeletingAccount(false)
    }
  }

  const isLoading = profileQuery.isLoading || settingsQuery.isLoading
  const hasError = profileQuery.isError || settingsQuery.isError

  return (
    <AppShell
      title="Profile & Settings"
      subtitle="Manage your profile, prayer defaults, password, and account data."
    >
      <div className="space-y-6">
        {/* Clean underlined section navigation */}
        <nav aria-label="Settings sections" className="flex gap-6 border-b border-border">
          <Link
            to="/settings"
            aria-current="page"
            className="inline-flex min-h-11 items-center border-b-2 border-primary px-1 pb-2 pt-2 text-sm font-medium text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            Profile &amp; Prayer Defaults
          </Link>
          <Link
            to="/settings/privacy"
            className="inline-flex min-h-11 items-center border-b-2 border-transparent px-1 pb-2 pt-2 text-sm font-medium text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            Privacy &amp; Sharing
          </Link>
        </nav>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : hasError ? (
          <ErrorState
            description="Couldn't load your account settings."
            onRetry={() => {
              void profileQuery.refetch()
              void settingsQuery.refetch()
            }}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            {/* Profile & Private Avatar */}
            <Card>
              <CardHeader>
                <CardTitle>Profile</CardTitle>
                <CardDescription className="text-xs">
                  Photos are converted to WebP with EXIF/GPS metadata removed and stored privately.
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
                    hint="3–30 lowercase letters, numbers, or underscores."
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
                <CardDescription className="text-xs">
                  Used for local prayer time estimates. Changing timezone never alters past logs.
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleSaveSettings} noValidate>
                <CardContent className="space-y-4">
                  <FormField
                    id="settings-city"
                    label="City"
                    hint="City-level only, never shared with other members."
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

            {/* Change Password */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Change Password</CardTitle>
                    <CardDescription className="text-xs">
                      Confirm your current password to set a new one. Email password recovery
                      isn&apos;t enabled in this release.
                    </CardDescription>
                  </div>
                  <button
                    type="button"
                    aria-pressed={showPasswords}
                    onClick={() => setShowPasswords((prev) => !prev)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-border bg-surface-subtle px-3 text-xs font-medium text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer sm:h-9 sm:min-h-9"
                  >
                    {showPasswords ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Hide passwords
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Show passwords
                      </>
                    )}
                  </button>
                </div>
              </CardHeader>
              <form onSubmit={handleChangePassword} noValidate>
                <CardContent className="grid gap-4 sm:grid-cols-3">
                  <FormField id="settings-current-password" label="Current password" required>
                    <Input
                      id="settings-current-password"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </FormField>
                  <FormField
                    id="settings-new-password"
                    label="New password"
                    hint="At least 8 characters."
                    required
                  >
                    <Input
                      id="settings-new-password"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </FormField>
                  <FormField id="settings-confirm-password" label="Confirm new password" required>
                    <Input
                      id="settings-confirm-password"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                    />
                  </FormField>
                </CardContent>
                <CardFooter className="justify-end">
                  <Button type="submit" size="sm" isLoading={passwordSaving}>
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    Update password
                  </Button>
                </CardFooter>
              </form>
            </Card>

            {/* App Installation */}
            <div className="lg:col-span-2">
              <InstallAppCard compact />
            </div>

            {/* Personal Data Export & Account Deletion */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Data Export &amp; Account Deletion</CardTitle>
                <CardDescription className="text-xs">
                  Download a copy of your prayer logs and Qaza records, or permanently delete your
                  account.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={exporting}
                    onClick={() => void handleExport('json')}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Export JSON
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={exporting}
                    onClick={() => void handleExport('csv')}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Export CSV (Prayer Logs)
                  </Button>
                </div>

                <Dialog>
                  <DialogTrigger asChild>
                    <Button type="button" variant="danger" size="sm">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete account
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Permanently delete your account?</DialogTitle>
                      <DialogDescription>
                        This revokes access right away and deletes your profile, prayer logs, Qaza
                        records, memberships, relationships, avatar, and login. This can&apos;t be
                        undone.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3">
                        <label htmlFor="delete-owned-circles" className="text-xs text-text-muted">
                          If I own any shared circles, delete them instead of transferring ownership
                          first.
                        </label>
                        <Switch
                          id="delete-owned-circles"
                          checked={deleteOwnedCircles}
                          onCheckedChange={setDeleteOwnedCircles}
                        />
                      </div>
                      <FormField id="delete-confirm-input" label='Type "DELETE" to confirm' required>
                        <Input
                          id="delete-confirm-input"
                          value={deleteConfirm}
                          onChange={(e) => setDeleteConfirm(e.target.value)}
                          placeholder="DELETE"
                          autoComplete="off"
                        />
                      </FormField>
                    </div>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button type="button" variant="secondary">
                          Cancel
                        </Button>
                      </DialogClose>
                      <Button
                        type="button"
                        variant="danger"
                        isLoading={deletingAccount}
                        disabled={deleteConfirm.trim() !== 'DELETE'}
                        onClick={() => void handleDeleteAccount()}
                      >
                        Permanently delete
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  )
}
