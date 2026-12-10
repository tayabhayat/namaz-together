import { useQuery } from '@tanstack/react-query'
import { User } from 'lucide-react'
import { getSignedAvatarUrl } from '@/features/auth/api'
import { cn } from '@/lib/cn'

export function MemberAvatar({
  avatarPath,
  displayName,
  size = 'md',
}: {
  avatarPath: string | null
  displayName: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const urlQuery = useQuery({
    queryKey: ['signed-avatar', avatarPath],
    queryFn: () => getSignedAvatarUrl(avatarPath),
    enabled: Boolean(avatarPath),
    staleTime: 240_000,
    gcTime: 240_000,
  })

  const dim =
    size === 'sm' ? 'h-9 w-9 text-xs' : size === 'lg' ? 'h-14 w-14 text-base' : 'h-10 w-10 text-sm'
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-subtle font-medium text-text-muted',
        dim,
      )}
    >
      {urlQuery.data ? (
        <img src={urlQuery.data} alt={`${displayName} avatar`} className="h-full w-full object-cover" />
      ) : initials ? (
        <span aria-hidden="true">{initials}</span>
      ) : (
        <User className="h-4 w-4" aria-hidden="true" />
      )}
    </div>
  )
}

