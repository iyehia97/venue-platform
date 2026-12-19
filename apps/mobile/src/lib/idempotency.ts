import * as Crypto from 'expo-crypto';

/** A unique key per reservation attempt, reused on retries of the same attempt. */
export function newIdempotencyKey(): string {
  return Crypto.randomUUID();
}
