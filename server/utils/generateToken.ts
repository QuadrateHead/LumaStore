import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import {
   JWT_ACCESS_EXPIRES_IN,
   JWT_ACCESS_SECRET,
   JWT_REFRESH_EXPIRES_IN,
} from '../config/env.ts';

export const ACCESS_TOKEN_ISSUER = 'lumastore-api';
export const ACCESS_TOKEN_AUDIENCE = 'lumastore-web';

const DEFAULT_ACCESS_EXPIRES_IN = '15m';
const DEFAULT_REFRESH_EXPIRES_IN = '30d';
const MIN_SECRET_LENGTH = 32;

export type UserRole = 'user' | 'admin';

export type AccessTokenPayload = {
   sub: string;
   role: UserRole;
   jti: string;
};

const DURATION_UNITS: Record<string, number> = {
   s: 1000,
   m: 60 * 1000,
   h: 60 * 60 * 1000,
   d: 24 * 60 * 60 * 1000,
};

function parseDurationMs(value: string): number {
   const match = /^(\d+)([smhd])$/.exec(value.trim());

   if (!match) {
      throw new Error(`Invalid duration "${value}". Use a format like 15m, 12h, or 30d.`);
   }

   const amount = Number(match[1]);
   const unit = match[2] as keyof typeof DURATION_UNITS;
   const durationMs = amount * DURATION_UNITS[unit]!;

   if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
      throw new Error(`Invalid duration "${value}".`);
   }

   return durationMs;
}

function getAccessSecret(): string {
   if (!JWT_ACCESS_SECRET) {
      throw new Error('JWT_ACCESS_SECRET is not configured.');
   }

   if (JWT_ACCESS_SECRET.length < MIN_SECRET_LENGTH) {
      throw new Error(`JWT_ACCESS_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`);
   }

   return JWT_ACCESS_SECRET;
}

/** Create a short-lived signed JWT access token for a user. */
export function generateAccessToken(user: { id: number; role: UserRole }): string {
   const accessTtlMs = parseDurationMs(JWT_ACCESS_EXPIRES_IN ?? DEFAULT_ACCESS_EXPIRES_IN);

   const options: SignOptions = {
      algorithm: 'HS256',
      expiresIn: Math.floor(accessTtlMs / 1000),
      issuer: ACCESS_TOKEN_ISSUER,
      audience: ACCESS_TOKEN_AUDIENCE,
      subject: String(user.id),
      jwtid: randomUUID(),
   };

   return jwt.sign({ role: user.role }, getAccessSecret(), options);
}

/** Create an opaque refresh token and its expiry timestamp. */
export function generateRefreshToken(): { token: string; expiresAt: Date } {
   const refreshTtlMs = parseDurationMs(JWT_REFRESH_EXPIRES_IN ?? DEFAULT_REFRESH_EXPIRES_IN);

   return {
      token: randomBytes(48).toString('base64url'),
      expiresAt: new Date(Date.now() + refreshTtlMs),
   };
}

/** Hash a refresh token before storing it; only the raw cookie value is sent to the client. */
export function hashToken(token: string): string {
   return createHash('sha256').update(token).digest('hex');
}
