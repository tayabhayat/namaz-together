import { Ban } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'

export function SuspendedPage() {
  const navigate = useNavigate()
  const { signOut } = useAuth()

  return (
    <AuthLayout
      title="Account suspended"
      subtitle="Your membership access is currently paused"
    >
      <Card>
        <CardContent className="space-y-4 pt-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-danger-subtle text-danger-text">
            <Ban className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-text-muted">
            Access to member features and data has been suspended by an administrator. If you
            believe this is a mistake, please contact the community administrator directly.
          </p>
        </CardContent>
        <CardFooter className="justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => void signOut().then(() => navigate('/login', { replace: true }))}
          >
            Sign out
          </Button>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}

