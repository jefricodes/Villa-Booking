
const PASSWORD_ITERATIONS = 100_000

const SALT_LENGTH = 16
const HASH_LENGTH = 32

function bytesToBase64 (bytes: Uint8Array): string {
  return btoa (String.fromCharCode(...bytes))
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  return Uint8Array.from(binary, c => c.charCodeAt(0))
}

async function derivePasswordHash(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const encoder = new TextEncoder()

  const passwordKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    passwordKey,
    HASH_LENGTH * 8,
  )

  return new Uint8Array(derivedBits)
}

export async function createPasswordHash(password: string) {
  if (!password || password.trim().length === 0) {
    throw new Error('Password tidak boleh kosong.')
  }

  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH))

  const hash = await derivePasswordHash(
    password,
    salt,
    PASSWORD_ITERATIONS,
  )

  return {
    hash: bytesToBase64(hash),
    salt: bytesToBase64(salt),
    iterations: PASSWORD_ITERATIONS,
  }
}

export async function verifyPassword(
  password: string,
  storedHash: string,
  storedSalt: string,
  iterations: number,
): Promise<boolean> {
  try {
    const salt = base64ToBytes(storedSalt)
    const expectedHash = base64ToBytes(storedHash)

    const actualHash = await derivePasswordHash(
      password,
      salt,
      iterations,
    )

    if (actualHash.length !== expectedHash.length) {
      return false
    }

    let difference = 0

    for (let i = 0; i < actualHash.length; i++) {
      difference |= actualHash[i]! ^ expectedHash[i]!
    }

    return difference === 0
  } catch {
    return false
  }
}
