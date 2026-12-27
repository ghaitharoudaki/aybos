// Creates and checks login tokens: signed with HMAC-SHA256, valid for 8 hours (NFR-03).

import jwt from 'jsonwebtoken'
import type { Role } from './UserRepository.js'

export interface TokenClaims {
  userId: number
  username: string
  role: Role
}

export class JwtProvider {
  constructor(private readonly secret: string) {}

  createToken({ userId, username, role }: TokenClaims): string {
    return jwt.sign({ userId, username, role }, this.secret, {
      algorithm: 'HS256',
      expiresIn: '8h',
    })
  }

  /** Returns null for a token that is forged, damaged or expired. */
  readToken(token: string): TokenClaims | null {
    try {
      return jwt.verify(token, this.secret, { algorithms: ['HS256'] }) as TokenClaims & object
    } catch {
      return null
    }
  }
}
