import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { LoginPage } from '@/features/login/LoginPage'
import { ToastProvider } from '@/ui/toasts'
import { createRouter } from './routes'
import { useSession } from './session'

export function App() {
  const session = useSession()
  // A new key for every sign-in: nothing one person loaded is left for the next one at this till.
  return session ? <SignedInApp key={session.token} /> : <LoginPage />
}

function SignedInApp() {
  const [queryClient] = useState(createQueryClient)
  const [router] = useState(createRouter)
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  )
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Trying again helps with a dropped connection, not with an answer such as "no access".
        retry: (failures, error) =>
          error instanceof ApiError && error.code === 'OFFLINE' && failures < 2,
      },
    },
  })
}
