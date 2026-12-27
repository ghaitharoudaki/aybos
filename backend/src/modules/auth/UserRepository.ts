import type { Queryable } from '../../database/database.js'

export type Role = 'MANAGER' | 'CASHIER' | 'INVENTORY' | 'PURCHASING'
export type AccountStatus = 'ACTIVE' | 'INACTIVE'

export interface User {
  id: number
  username: string
  fullName: string
  role: Role
  status: AccountStatus
}

export interface UserWithPassword extends User {
  passwordHash: string
  isLocked: boolean
}

export type UserChanges = Partial<Pick<User, 'fullName' | 'role' | 'status'>> & {
  passwordHash?: string
}

const USER_COLUMNS = `user_id AS id, username, full_name AS "fullName", role, status`

export class UserRepository {
  constructor(private readonly db: Queryable) {}

  async findAll(): Promise<User[]> {
    const { rows } = await this.db.query(`SELECT ${USER_COLUMNS} FROM users ORDER BY full_name`)
    return rows
  }

  async findById(userId: number): Promise<User | null> {
    const { rows } = await this.db.query(`SELECT ${USER_COLUMNS} FROM users WHERE user_id = $1`, [
      userId,
    ])
    return rows[0] ?? null
  }

  async findForLogin(username: string): Promise<UserWithPassword | null> {
    const { rows } = await this.db.query(
      `SELECT ${USER_COLUMNS},
              password_hash AS "passwordHash",
              COALESCE(locked_until > LOCALTIMESTAMP, FALSE) AS "isLocked"
       FROM users
       WHERE username = $1`,
      [username],
    )
    return rows[0] ?? null
  }

  async create(user: Omit<User, 'id' | 'status'> & { passwordHash: string }): Promise<User> {
    const { rows } = await this.db.query(
      `INSERT INTO users (username, full_name, role, status, password_hash)
       VALUES ($1, $2, $3, 'ACTIVE', $4)
       RETURNING ${USER_COLUMNS}`,
      [user.username, user.fullName, user.role, user.passwordHash],
    )
    return rows[0]
  }

  /** Values that are left out stay as they are. A new password also lifts a lock. */
  async update(userId: number, changes: UserChanges): Promise<User> {
    const { rows } = await this.db.query(
      `UPDATE users
       SET full_name = COALESCE($2, full_name),
           role = COALESCE($3, role),
           status = COALESCE($4, status),
           password_hash = COALESCE($5, password_hash),
           locked_until = CASE WHEN $5::text IS NULL THEN locked_until END
       WHERE user_id = $1
       RETURNING ${USER_COLUMNS}`,
      [userId, changes.fullName, changes.role, changes.status, changes.passwordHash],
    )
    return rows[0]
  }

  /** Locks the active managers, so that two changes at once cannot remove the last one. */
  async lockActiveManagerIds(): Promise<number[]> {
    const { rows } = await this.db.query(
      `SELECT user_id FROM users
       WHERE role = 'MANAGER' AND status = 'ACTIVE'
       ORDER BY user_id
       FOR UPDATE`,
    )
    return rows.map((row) => row.user_id)
  }

  /** After too many wrong passwords in a row the account is locked and the count starts again. */
  async countFailedLogin(userId: number, allowedAttempts: number, lockMinutes: number) {
    await this.db.query(
      `UPDATE users
       SET locked_until = CASE
               WHEN failed_login_attempts + 1 >= $2
               THEN LOCALTIMESTAMP + make_interval(mins => $3)
               ELSE locked_until
           END,
           failed_login_attempts = CASE
               WHEN failed_login_attempts + 1 >= $2 THEN 0
               ELSE failed_login_attempts + 1
           END
       WHERE user_id = $1`,
      [userId, allowedAttempts, lockMinutes],
    )
  }

  async clearFailedLogins(userId: number) {
    await this.db.query(
      `UPDATE users SET failed_login_attempts = 0, locked_until = NULL
       WHERE user_id = $1 AND (failed_login_attempts > 0 OR locked_until IS NOT NULL)`,
      [userId],
    )
  }
}
