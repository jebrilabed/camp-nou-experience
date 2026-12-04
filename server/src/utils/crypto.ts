import crypto from 'node:crypto';

/**
 * Generate a cryptographically secure, unpredictable opaque token (64 hex chars).
 * Sent once to the client; only its SHA-256 hash is persisted in MongoDB.
 */
export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Deterministic SHA-256 hash for storing guest access tokens safely.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Constant-time comparison between a raw token and a stored SHA-256 hex digest.
 */
export function verifyTokenHash(rawToken: string, storedHash: string): boolean {
  const candidate = hashToken(rawToken);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Generate a human-readable booking reference like FCB-8K2M9Q.
 */
export function generateBookingReference(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `FCB-${suffix}`;
}
