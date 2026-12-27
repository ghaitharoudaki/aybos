import { Router } from 'express'
import { z } from 'zod'
import { parseId } from '../../http/ids.js'
import { readInput, requiredText } from '../../http/readInput.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'
import type { User } from './UserRepository.js'
import type { UserService } from './UserService.js'

const password = z
  .string({ error: 'Enter a password.' })
  // BCrypt reads only the first 72 bytes, so a longer password would be cut off silently.
  .refine((text) => Buffer.byteLength(text) <= 72, 'This password is too long.')
  .refine(
    (text) => text.length >= 8 && /\p{Letter}/u.test(text) && /\p{Number}/u.test(text),
    'Use at least 8 characters, with a letter and a number.',
  )
const role = z.enum(['MANAGER', 'CASHIER', 'INVENTORY', 'PURCHASING'], { error: 'Choose a role.' })
const fullName = requiredText('Enter the full name.', 100)

const newUserInput = z.object({
  fullName,
  username: z
    .string({ error: 'Enter a username.' })
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, 'Use 3 to 30 letters or digits, without spaces.'),
  password,
  role,
})

const userEditInput = z.object({
  fullName: fullName.optional(),
  password: password.optional(),
  role: role.optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})

export function createUserController(userService: UserService) {
  const router = Router()
  const managerOnly = allowOnly('MANAGER')

  router.get('/users', managerOnly, async (_request, response) => {
    const users = await userService.findAll()
    response.json(users.map(toPublicUser))
  })

  router.post('/users', managerOnly, async (request, response) => {
    const user = await userService.create(readInput(newUserInput, request.body))
    response.status(201).json(toPublicUser(user))
  })

  router.patch('/users/:id', managerOnly, async (request, response) => {
    const userId = parseId(request.params.id, 'user')
    const user = await userService.update(userId, readInput(userEditInput, request.body))
    response.json(toPublicUser(user))
  })

  return router
}

function toPublicUser({ id, username, fullName, role, status }: User) {
  return { id: String(id), username, fullName, role, status }
}
