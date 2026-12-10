import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock, Info, MapPin, Sun } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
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
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { fetchMySettings, updateMySettings } from '@/features/auth/api'
import { CALCULATION_METHODS, MADHABS } from '@/features/auth/schemas'
import {
  calculatePrayerSchedule,
  CITY_PRESETS,
  formatTimeInTimeZone,
  getNextUpcomingPrayer,
  getTomorrowSchedule,
  type CalculationMethodName,
  type MadhabName,
} from '@/features/prayer-times/domain/prayer-times'
import {
  formatHumanDate,
  getLocalDateInTimeZone,
  resolveTimeZone,
} from '@/features/prayers/domain/date-utils'
import { PRAYER_LABELS, PRAYERS } from '@/features/prayers/domain/prayer-analytics'
import { toSafeErrorMessage } from '@/lib/errors'

export function PrayerTimesPage() {
  const qc = useQueryClient()
  const settingsQuery = useQuery({ queryKey: ['my-settings'], queryFn: fetchMySettings })

  const [now, setNow] = useState(() => new Date())
  const [city, setCity] = useState('Lahore, Pakistan')
  const [cityLat, setCityLat] = useState<string>('31.5204')
  const [cityLng, setCityLng] = useState<string>('74.3587')
  const [timezone, setTimezone] = useState('Asia/Karachi')
  const [method, setMethod] = useState<CalculationMethodName>('Karachi')
  const [madhab, setMadhab] = useState<MadhabName>('Hanafi')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (settingsQuery.data) {
      setCity(settingsQuery.data.city)
      setCityLat(settingsQuery.data.city_lat !== null ? String(settingsQuery.data.city_lat) : '31.5204')
      setCityLng(settingsQuery.data.city_lng !== null ? String(settingsQuery.data.city_lng) : '74.3587')
      setTimezone(settingsQuery.data.timezone)
      setMethod(settingsQuery.data.calculation_method)
      setMadhab(settingsQuery.data.madhab)
    }
  }, [settingsQuery.data])

  const safeTz = resolveTimeZone(timezone)
  const today = useMemo(() => getLocalDateInTimeZone(now, safeTz), [now, safeTz])

  const parsedLat = Number.parseFloat(cityLat)
  const parsedLng = Number.parseFloat(cityLng)

  const todaySchedule = useMemo(
    () =>
      calculatePrayerSchedule({
        localDate: today,
        lat: parsedLat,
        lng: parsedLng,
        timezone: safeTz,
        method,
        madhab,
      }),
    [today, parsedLat, parsedLng, safeTz, method, madhab],
  )

  const tomorrowSchedule = useMemo(
    () =>
      todaySchedule && Number.isFinite(parsedLat) && Number.isFinite(parsedLng)
        ? getTomorrowSchedule(todaySchedule, parsedLat, parsedLng)
        : null,
    [todaySchedule, parsedLat, parsedLng],
  )

  const nextPrayer = useMemo(
    () =>
      todaySchedule
        ? getNextUpcomingPrayer({ now, todaySchedule, tomorrowSchedule })
        : null,
    [now, todaySchedule, tomorrowSchedule],
  )

  function applyPreset(label: string) {
    const preset = CITY_PRESETS.find((c) => c.label === label)
    if (!preset) return
    setCity(preset.label)
    setCityLat(String(preset.lat))
    setCityLng(String(preset.lng))
    setTimezone(preset.timezone)
    setMethod(preset.defaultMethod)
    setMadhab(preset.defaultMadhab)
  }

  function handleUserRequestedLocation() {
    if (!('geolocation' in navigator)) {
      toast.error('Browser geolocation is unavailable. Please select a city manually.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Round to 2 decimal places (~1.1 km city-level accuracy) to keep precise location private
        const lat = Math.round(pos.coords.latitude * 100) / 100
        const lng = Math.round(pos.coords.longitude * 100) / 100
        setCityLat(String(lat))
        setCityLng(String(lng))
        setCity('Custom city coordinates')
        toast.success('City-level coordinates filled (rounded for privacy). Save to apply.')
      },
      () => {
        toast.info('Location permission declined. You can choose a city manually anytime.')
      },
      { enableHighAccuracy: false, timeout: 8000 },
    )
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      toast.error('Latitude must be between -90 and 90.')
      return
    }
    if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      toast.error('Longitude must be between -180 and 180.')
      return
    }
    setSaving(true)
    try {
      await updateMySettings({
        city: city.trim(),
        city_lat: parsedLat,
        city_lng: parsedLng,
        timezone: safeTz,
        calculation_method: method,
        madhab,
      })
      await qc.invalidateQueries({ queryKey: ['my-settings'] })
      toast.success('Prayer timing settings saved')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell
      title="Prayer Times"
      subtitle={`${city} · ${method} · ${madhab} Asr (${safeTz})`}
    >
      <div className="space-y-6">
        {settingsQuery.isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : settingsQuery.isError ? (
          <ErrorState
            description="Could not load your prayer timing settings."
            onRetry={() => void settingsQuery.refetch()}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Schedule & Next Prayer Countdown */}
            <div className="lg:col-span-7 space-y-6">
              {nextPrayer ? (
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-text-muted">
                        Next prayer {nextPrayer.isTomorrow ? '(tomorrow)' : ''}
                      </p>
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-2xl font-semibold text-text">
                          {PRAYER_LABELS[nextPrayer.prayer]}
                        </span>
                        <span className="tabular-nums text-sm text-text-muted">
                          {formatTimeInTimeZone(nextPrayer.startsAt, safeTz)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-text-muted">Time remaining</p>
                      <p
                        data-testid="next-prayer-countdown"
                        className="tabular-nums text-2xl font-semibold text-primary-text"
                      >
                        {nextPrayer.formattedCountdown}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>Daily Schedule</CardTitle>
                      <CardDescription>{formatHumanDate(today)}</CardDescription>
                    </div>
                    <Badge variant="neutral">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {safeTz}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {todaySchedule ? (
                    <ul className="divide-y divide-border">
                      {PRAYERS.map((prayer) => {
                        const isNext = nextPrayer?.prayer === prayer && !nextPrayer.isTomorrow
                        const startsAt = todaySchedule[prayer]
                        const hasStarted = now.getTime() >= startsAt.getTime()
                        return (
                          <li
                            key={prayer}
                            className="flex items-center justify-between gap-3 py-3 first:pt-0"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="text-sm font-semibold text-text">
                                {PRAYER_LABELS[prayer]}
                              </span>
                              {isNext ? <Badge variant="completed">Next</Badge> : null}
                              {!isNext && hasStarted ? (
                                <Badge variant="neutral">Started</Badge>
                              ) : null}
                            </div>
                            <span className="tabular-nums text-sm font-medium text-text">
                              {formatTimeInTimeZone(startsAt, safeTz)}
                            </span>
                          </li>
                        )
                      })}
                      {/* Informational Sunrise row */}
                      <li className="flex items-center justify-between gap-3 py-3 text-text-muted">
                        <span className="inline-flex items-center gap-1.5 text-sm">
                          <Sun className="h-4 w-4" aria-hidden="true" />
                          Sunrise (informational)
                        </span>
                        <span className="tabular-nums text-sm">
                          {formatTimeInTimeZone(todaySchedule.sunrise, safeTz)}
                        </span>
                      </li>
                    </ul>
                  ) : (
                    <ErrorState description="Enter valid latitude and longitude coordinates to calculate prayer timings." />
                  )}

                  <div className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5 text-xs text-text-muted">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                    <p>
                      Calculated locally via Adhan JS using your chosen city coordinates ({method},{' '}
                      {madhab} Asr). Timings are astronomical estimates and local mosque schedules
                      may differ. This tool is not a religious ruling.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Configuration Form */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Location &amp; Calculation Settings</CardTitle>
                <CardDescription>
                  Saved privately to your settings. Changing location never rewrites historical logs.
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleSave} noValidate>
                <CardContent className="space-y-4">
                  <FormField id="pt-preset" label="Quick city preset">
                    <select
                      id="pt-preset"
                      value={CITY_PRESETS.some((c) => c.label === city) ? city : ''}
                      onChange={(e) => applyPreset(e.target.value)}
                      className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      <option value="">Custom city / coordinates</option>
                      {CITY_PRESETS.map((c) => (
                        <option key={c.label} value={c.label}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="pt-city" label="City display label" required>
                    <Input id="pt-city" value={city} onChange={(e) => setCity(e.target.value)} />
                  </FormField>

                  <div className="grid grid-cols-2 gap-3">
                    <FormField id="pt-lat" label="Latitude">
                      <Input
                        id="pt-lat"
                        type="number"
                        step="0.01"
                        value={cityLat}
                        onChange={(e) => setCityLat(e.target.value)}
                      />
                    </FormField>
                    <FormField id="pt-lng" label="Longitude">
                      <Input
                        id="pt-lng"
                        type="number"
                        step="0.01"
                        value={cityLng}
                        onChange={(e) => setCityLng(e.target.value)}
                      />
                    </FormField>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleUserRequestedLocation}
                  >
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    Use approximate browser location
                  </Button>

                  <FormField id="pt-method" label="Calculation method">
                    <select
                      id="pt-method"
                      value={method}
                      onChange={(e) => setMethod(e.target.value as CalculationMethodName)}
                      className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      {CALCULATION_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="pt-madhab" label="Asr calculation (Madhab)">
                    <select
                      id="pt-madhab"
                      value={madhab}
                      onChange={(e) => setMadhab(e.target.value as MadhabName)}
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
                  <Button type="submit" size="sm" isLoading={saving}>
                    Save timing settings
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

