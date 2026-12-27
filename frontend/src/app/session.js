// Who is signed in, and the token that proves it to the server.

import { useSyncExternalStore } from 'react'

// sessionStorage, not localStorage: closing the tab at a shared till signs out.
const KEY = 'aybos.session'
let current = read()
let endedBecause = null
const listeners = new Set()

function read() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

function set(next) {
  current = next
  if (next) sessionStorage.setItem(KEY, JSON.stringify(next))
  else sessionStorage.removeItem(KEY)
  listeners.forEach((listener) => listener())
}

export const getSession = () => current

export function startSession(session) {
  endedBecause = null
  set(session)
}

export function clearSession(reason = null) {
  endedBecause = reason
  set(null)
}

export const sessionExpired = () => endedBecause === 'expired'

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSession = () => useSyncExternalStore(subscribe, getSession)

/** For screens behind the login, where a session always exists. */
export function useUser() {
  const session = useSession()
  if (!session) throw new Error('useUser needs a signed-in user')
  return session.user
}
