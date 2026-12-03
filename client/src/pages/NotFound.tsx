import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from '../components/ui'

export function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      <Compass className="size-10 text-brandstrong" aria-hidden />
      <div>
        <h1 className="text-2xl font-bold text-fg">Page not found</h1>
        <p className="mt-1 text-sm text-muted">The page you were looking for does not exist or has moved.</p>
      </div>
      <Link to="/">
        <Button>Back to dashboard</Button>
      </Link>
    </div>
  )
}
