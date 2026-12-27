// Full pages for the moments when there is nothing else to show. Each one offers a way back.

import { Link } from 'react-router-dom'
import { navFor, ROLE_LABEL } from '@/domain/permissions'
import { Button, buttonClasses } from '@/ui/Button'
import { useUser } from './session'

function MessagePage({ title, action, children }) {
  return (
    <div className="max-w-xl py-10">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mb-6 mt-2">{children}</p>
      {action}
    </div>
  )
}

function HomeLink() {
  const user = useUser()
  const home = navFor(user.role)[0]
  return (
    <Link to={home.path} className={buttonClasses('primary')}>
      Go to {home.label}
    </Link>
  )
}

export function NoAccessPage() {
  const user = useUser()
  return (
    <MessagePage title="No access" action={<HomeLink />}>
      You are signed in as {ROLE_LABEL[user.role].toLowerCase()}, and this page belongs to another
      role. Ask a manager if you need it.
    </MessagePage>
  )
}

export function NotFoundPage() {
  return (
    <MessagePage title="Page not found" action={<HomeLink />}>
      The address may be mistyped, or the record may have been removed.
    </MessagePage>
  )
}

export function CrashPage() {
  return (
    <MessagePage
      title="This page stopped working"
      action={
        <Button look="primary" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      }
    >
      Nothing that was already saved is lost. Reload the page to continue.
    </MessagePage>
  )
}
