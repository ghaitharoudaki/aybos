// Signing in (UC-01).

import type { Database } from '../../database/database.js'
import { ApiError } from '../../http/ApiError.js'
import type { JwtProvider } from './JwtProvider.js'
import { isPasswordRight } from './passwords.js'
import { UserRepository, type User } from './UserRepository.js'

const ALLOWED_ATTEMPTS = 5
const LOCK_MINUTES = 15

export class AuthService {
  private readonly users: UserRepository

  constructor(
    database: Database,
    private readonly jwtProvider: JwtProvider,
  ) {
    this.users = new UserRepository(database)
  }

  async login(username: string, password: string): Promise<{ token: string; user: User }> {
    const user = await this.users.findForLogin(username)
    if (user?.isLocked) {
      throw new ApiError(
        403,
        'ACCOUNT_LOCKED',
        `Too many wrong passwords. Wait ${LOCK_MINUTES} minutes, or ask a manager for a new password.`,
      )
    }

    const isRight = await isPasswordRight(password, user?.passwordHash ?? null)
    if (!user || !isRight) {
      if (user) await this.users.countFailedLogin(user.id, ALLOWED_ATTEMPTS, LOCK_MINUTES)
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.')
    }
    if (user.status !== 'ACTIVE') {
      throw new ApiError(403, 'ACCOUNT_INACTIVE', 'This account is inactive. Contact a manager.')
    }

    await this.users.clearFailedLogins(user.id)
    const { id, role } = user
    return { token: this.jwtProvider.createToken({ userId: id, username, role }), user }
  }
}
