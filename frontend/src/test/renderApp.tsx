// Starts the whole app the way a user meets it: real router, real screens, mock server.

import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api } from '@/api/client'
import type { Role } from '@/api/types'
import { App } from '@/app/App'
import { startSession } from '@/app/session'
import { DEMO_PASSWORD, demoUserFor } from '@/test/fakeServer/seed'

export async function renderApp(path: string, signedInAs?: Role) {
  if (signedInAs) startSession(await api.login(demoUserFor(signedInAs), DEMO_PASSWORD))
  window.history.replaceState(null, '', path)
  render(<App />)
  return userEvent.setup()
}
