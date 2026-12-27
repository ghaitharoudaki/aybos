import { setupServer } from 'msw/node'
import { handlers } from '@/test/fakeServer/handlers'

export const server = setupServer(...handlers)
