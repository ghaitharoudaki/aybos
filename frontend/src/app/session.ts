// Who is signed in, and the token that proves it to the server.

import { useSyncExternalStore } from 'react'
import type { SessionUser } from '@/api/types'

export interface Session {
  token: string
  user: SessionUser
}

// sessionStorage, not localStorage: closing the tab at a shared till signs out.
const KEY = 'aybos.session'
let current: Session | null = read()
let endedBecause: 'expired' | null = null
const listeners = new Set<() => void>()

function read(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Session | null
  } catch {
    return null
  }
}

function set(next: Session | null) {
  current = next
  if (next) sessionStorage.setItem(KEY, JSON.stringify(next))
  else sessionStorage.removeItem(KEY)
  listeners.forEach((listener) => listener())
}

export const getSession = () => current

export function startSession(session: Session) {
  endedBecause = null
  set(session)
}

export function clearSession(reason: 'expired' | null = null) {
  endedBecause = reason
  set(null)
}

export const sessionExpired = () => endedBecause === 'expired'

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSession = () => useSyncExternalStore(subscribe, getSession)

/** For screens behind the login, where a session always exists. */
export function useUser(): SessionUser {
  const session = useSession()
  if (!session) throw new Error('useUser needs a signed-in user')
  return session.user
}
