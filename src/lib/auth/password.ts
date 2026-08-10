import bcrypt from "bcryptjs";

const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function derivePbkdf2(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as unknown as BufferSource,
      iterations,
    },
    keyMaterial,
    KEY_BYTES * 8
  );

  return new Uint8Array(bits);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Hashes a password with PBKDF2-SHA256 (WebCrypto, Workers-native). */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2:${PBKDF2_ITERATIONS}:${toBase64(salt)}:${toBase64(hash)}`;
}

export type PasswordVerification = {
  valid: boolean;
  /** True for legacy bcrypt hashes migrated from Supabase Auth — re-hash on success. */
  needsRehash: boolean;
};

/**
 * Verifies a password against a stored hash. Supports:
 *  - "pbkdf2:<iterations>:<salt>:<hash>" (native format)
 *  - "$2a$/$2b$/$2y$..." bcrypt hashes carried over from Supabase Auth
 */
export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<PasswordVerification> {
  if (storedHash.startsWith("pbkdf2:")) {
    const [, iterationsRaw, saltB64, hashB64] = storedHash.split(":");
    const iterations = Number(iterationsRaw);
    if (!Number.isFinite(iterations) || !saltB64 || !hashB64) {
      return { valid: false, needsRehash: false };
    }

    const expected = fromBase64(hashB64);
    const actual = await derivePbkdf2(password, fromBase64(saltB64), iterations);
    return {
      valid: timingSafeEqual(actual, expected),
      needsRehash: iterations !== PBKDF2_ITERATIONS,
    };
  }

  if (storedHash.startsWith("$2")) {
    const valid = await bcrypt.compare(password, storedHash);
    return { valid, needsRehash: valid };
  }

  return { valid: false, needsRehash: false };
}
