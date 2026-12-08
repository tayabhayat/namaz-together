import { ShieldAlert } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'

export function UnauthorizedPage() {
  const navigate = useNavigate()
  const { session, signOut } = useAuth()

  return (
    <AuthLayout
      title="Access restricted"
      subtitle="You do not have permission to view this page"
    >
      <Card>
        <CardContent className="space-y-4 pt-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-danger-subtle text-danger-text">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-text-muted">
            This section requires an active member account with the appropriate permissions.
          </p>
        </CardContent>
        <CardFooter className="justify-between">
          <Button asChild variant="outline" size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
          {session ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void signOut().then(() => navigate('/login', { replace: true }))}
            >
              Sign out
            </Button>
          ) : null}
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}

