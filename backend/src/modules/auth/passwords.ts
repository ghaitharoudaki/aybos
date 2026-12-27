// Passwords are stored only as BCrypt hashes, which cannot be turned back (NFR-03).

import bcrypt from 'bcryptjs'

const WORK_FACTOR = 12

export const hashPassword = (password: string) => bcrypt.hash(password, WORK_FACTOR)

/**
 * Pass null when the user does not exist. The check then takes just as long, so the answer time does
 * not give away which usernames are real.
 */
export async function isPasswordRight(password: string, hash: string | null): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? HASH_OF_NOBODY)
  return matches && hash !== null
}

const HASH_OF_NOBODY = bcrypt.hashSync('nobody has this password', WORK_FACTOR)
