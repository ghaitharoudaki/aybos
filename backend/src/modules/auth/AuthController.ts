import { Router } from 'express'
import { z } from 'zod'
import { readInput } from '../../http/readInput.js'
import type { AuthService } from './AuthService.js'
import type { User } from './UserRepository.js'

const loginInput = z.object({
  username: z.string().trim().toLowerCase().max(50),
  password: z.string().max(200),
})

export function createAuthController(authService: AuthService) {
  const router = Router()

  router.post('/auth/login', async (request, response) => {
    const { username, password } = readInput(loginInput, request.body)
    const { token, user } = await authService.login(username, password)
    response.json({ token, user: toSessionUser(user) })
  })

  return router
}

function toSessionUser({ id, username, fullName, role }: User) {
  return { id: String(id), username, fullName, role }
}
