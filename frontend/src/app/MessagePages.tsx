// Full pages for the moments when there is nothing else to show. Each one offers a way back.

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { navFor, ROLE_LABEL } from '@/domain/permissions'
import { Button, buttonClasses } from '@/ui/Button'
import { useUser } from './session'

function MessagePage(props: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <div className="max-w-xl py-10">
      <h1 className="text-2xl font-semibold">{props.title}</h1>
      <p className="mb-6 mt-2">{props.children}</p>
      {props.action}
    </div>
  )
}

function HomeLink() {
  const user = useUser()
  const home = navFor(user.role)[0]!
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
