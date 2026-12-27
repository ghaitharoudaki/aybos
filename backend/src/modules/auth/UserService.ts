// Employee accounts (UC-02).

import {
  violatedConstraint,
  withTransaction,
  type Database,
  type Queryable,
} from '../../database/database.js'
import { ApiError, duplicate, notFound } from '../../http/ApiError.js'
import { hashPassword } from './passwords.js'
import { UserRepository, type User, type UserChanges } from './UserRepository.js'

export type NewUser = Pick<User, 'username' | 'fullName' | 'role'> & { password: string }
export type UserEdit = Omit<UserChanges, 'passwordHash'> & { password?: string }

export class UserService {
  constructor(private readonly database: Database) {}

  findAll(): Promise<User[]> {
    return new UserRepository(this.database).findAll()
  }

  async create({ password, ...user }: NewUser): Promise<User> {
    const passwordHash = await hashPassword(password)
    try {
      return await new UserRepository(this.database).create({ ...user, passwordHash })
    } catch (error) {
      if (violatedConstraint(error) === 'users_username_key') {
        throw duplicate('username', 'Username already taken. Please choose another.')
      }
      throw error
    }
  }

  async update(userId: number, { password, ...changes }: UserEdit): Promise<User> {
    const passwordHash = password ? await hashPassword(password) : undefined
    return withTransaction(this.database, async (transaction) => {
      const users = new UserRepository(transaction)
      if (!(await users.findById(userId))) throw notFound('user')
      await this.refuseToLoseLastManager(transaction, userId, changes)
      return users.update(userId, { ...changes, passwordHash })
    })
  }

  private async refuseToLoseLastManager(
    transaction: Queryable,
    userId: number,
    changes: UserChanges,
  ) {
    const losesRole = changes.role !== undefined && changes.role !== 'MANAGER'
    const losesAccess = changes.status === 'INACTIVE'
    if (!losesRole && !losesAccess) return

    const managerIds = await new UserRepository(transaction).lockActiveManagerIds()
    if (managerIds.length === 1 && managerIds[0] === userId) {
      throw new ApiError(
        409,
        'LAST_MANAGER',
        'This is the only active manager. Make someone else a manager first.',
      )
    }
  }
}
