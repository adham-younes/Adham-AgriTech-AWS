import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto"

const KEY_LENGTH = 64

function scrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, (error, derivedKey) => {
      if (error) reject(error)
      else resolve(derivedKey)
    })
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const derived = await scrypt(password, salt)
  return `scrypt$${salt.toString("base64")}$${derived.toString("base64")}`
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false
  const parts = stored.split("$")
  if (parts.length !== 3 || parts[0] !== "scrypt") return false
  try {
    const salt = Buffer.from(parts[1], "base64")
    const expected = Buffer.from(parts[2], "base64")
    if (expected.length !== KEY_LENGTH) return false
    const derived = await scrypt(password, salt)
    return timingSafeEqual(expected, derived)
  } catch {
    return false
  }
}

export function validPassword(password: unknown): password is string {
  return typeof password === "string" && password.length >= 8 && password.length <= 128
}
