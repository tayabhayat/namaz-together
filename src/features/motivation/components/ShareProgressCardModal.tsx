import { Download, MessageCircle, Share2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type CardKind = 'weekly' | 'monthly' | 'milestone' | 'challenge'

export function ShareProgressCardModal({
  open,
  onOpenChange,
  displayName,
  weeklyPrayed,
  monthlyPrayed,
  currentStreak,
  milestonesCount,
  activeChallenge = null,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  displayName: string
  weeklyPrayed: number
  monthlyPrayed: number
  currentStreak: number
  milestonesCount: number
  activeChallenge?: {
    title: string
    prayedCount: number
    startDate: string
    endDate: string
  } | null
}) {
  const [kind, setKind] = useState<CardKind>('weekly')

  const cardData = useMemo(() => {
    if (kind === 'monthly') {
      return {
        heading: '30-Day Prayer Summary',
        metric: `${monthlyPrayed}`,
        unit: 'prayers completed',
        subline:
          currentStreak > 0
            ? `Current streak: ${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}`
            : 'Personal consistency progress',
        shareText: `${displayName} completed ${monthlyPrayed} prayers over the last 30 days on Namaz Together.`,
      }
    }
    if (kind === 'milestone') {
      return {
        heading: 'Personal Consistency Milestone',
        metric: `${milestonesCount} / 8`,
        unit: 'milestones reached',
        subline:
          currentStreak > 0
            ? `Current streak: ${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}`
            : 'Steady personal progress',
        shareText: `${displayName} reached ${milestonesCount} of 8 consistency milestones on Namaz Together.`,
      }
    }
    if (kind === 'challenge') {
      if (activeChallenge) {
        return {
          heading: activeChallenge.title,
          metric: `${activeChallenge.prayedCount}`,
          unit: 'prayers recorded in challenge',
          subline: `${activeChallenge.startDate} to ${activeChallenge.endDate}`,
          shareText: `${displayName} recorded ${activeChallenge.prayedCount} prayers in "${activeChallenge.title}" on Namaz Together.`,
        }
      }
      return {
        heading: '7-Day Consistency Challenge',
        metric: `${weeklyPrayed}`,
        unit: 'prayers completed over 7 days',
        subline:
          currentStreak > 0
            ? `Current streak: ${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}`
            : 'Personal consistency goal',
        shareText: `${displayName} completed ${weeklyPrayed} prayers in a 7-day consistency challenge on Namaz Together.`,
      }
    }
    return {
      heading: 'Weekly Prayer Summary',
      metric: `${weeklyPrayed}`,
      unit: 'prayers completed this week',
      subline:
        currentStreak > 0
          ? `Current streak: ${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}`
          : 'Personal consistency progress',
      shareText: `${displayName} completed ${weeklyPrayed} prayers over the last 7 days on Namaz Together.`,
    }
  }, [
    kind,
    displayName,
    weeklyPrayed,
    monthlyPrayed,
    currentStreak,
    milestonesCount,
    activeChallenge,
  ])

  function renderCardToBlob(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas')
      canvas.width = 960
      canvas.height = 540
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(null)
        return
      }

      // Neutral calm card rendered locally (no remote calls, no private data)
      ctx.fillStyle = '#f6f6f4'
      ctx.fillRect(0, 0, 960, 540)

      ctx.fillStyle = '#ffffff'
      ctx.strokeStyle = '#e2e4e0'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(40, 40, 880, 460, 20)
      ctx.fill()
      ctx.stroke()

      // Brand pill
      ctx.fillStyle = '#1b5e46'
      ctx.beginPath()
      ctx.roundRect(80, 82, 42, 42, 10)
      ctx.fill()

      ctx.fillStyle = '#161817'
      ctx.font = '600 22px system-ui, -apple-system, sans-serif'
      ctx.fillText('Namaz Together', 138, 111)

      ctx.fillStyle = '#565b58'
      ctx.font = '500 20px system-ui, -apple-system, sans-serif'
      ctx.fillText(cardData.heading, 80, 185)

      ctx.fillStyle = '#1b5e46'
      ctx.font = '700 84px system-ui, -apple-system, sans-serif'
      ctx.fillText(cardData.metric, 80, 290)

      ctx.fillStyle = '#161817'
      ctx.font = '500 28px system-ui, -apple-system, sans-serif'
      ctx.fillText(cardData.unit, 80, 340)

      ctx.fillStyle = '#565b58'
      ctx.font = '400 20px system-ui, -apple-system, sans-serif'
      ctx.fillText(`${displayName} · ${cardData.subline}`, 80, 435)

      canvas.toBlob((blob) => resolve(blob), 'image/png')
    })
  }

  async function handleDownload() {
    const blob = await renderCardToBlob()
    if (!blob) {
      toast.error('Could not generate progress card image.')
      return
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `namaz-together-${kind}.png`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Progress card downloaded')
  }

  async function handleNativeShare() {
    const blob = await renderCardToBlob()
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        if (blob) {
          const file = new File([blob], `namaz-together-${kind}.png`, { type: 'image/png' })
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({
              title: 'Namaz Together',
              text: cardData.shareText,
              files: [file],
            })
            return
          }
        }
        await navigator.share({ title: 'Namaz Together', text: cardData.shareText })
        return
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return
      }
    }
    await handleDownload()
  }

  function handleWhatsAppShare() {
    const url = `https://wa.me/?text=${encodeURIComponent(cardData.shareText)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share progress card</DialogTitle>
          <DialogDescription>
            Generated locally on your device. Never includes missed prayers, excused statuses,
            Qaza records, or email addresses.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Card type">
            {(
              [
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'milestone', label: 'Milestones' },
                { id: 'challenge', label: 'Challenge' },
              ] as const
            ).map((opt) => (
              <Button
                key={opt.id}
                type="button"
                size="sm"
                variant={kind === opt.id ? 'primary' : 'outline'}
                onClick={() => setKind(opt.id)}
              >
                {opt.label}
              </Button>
            ))}
          </div>

          {/* Exact preview */}
          <div className="rounded-[var(--radius-card)] border border-border bg-surface-subtle p-5">
            <p className="text-xs font-medium text-text-muted">{cardData.heading}</p>
            <p className="mt-2 tabular-nums text-3xl font-semibold text-primary-text">
              {cardData.metric}
            </p>
            <p className="text-sm font-medium text-text">{cardData.unit}</p>
            <p className="mt-3 text-xs text-text-muted">
              {displayName} &middot; {cardData.subline}
            </p>
          </div>
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void handleDownload()}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download PNG
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleWhatsAppShare}
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              WhatsApp
            </Button>
          </div>
          <Button type="button" size="sm" onClick={() => void handleNativeShare()}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Share
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

