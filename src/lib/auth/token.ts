import { SignJWT, jwtVerify } from "jose"

export const SESSION_COOKIE = "agritech_session"
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

export type SessionPayload = {
  sub: string
  email: string
  role: string
  full_name?: string | null
  phone?: string | null
  occupation?: string | null
}

export function authSecretConfigured(): boolean {
  const secret = process.env.AUTH_SESSION_SECRET?.trim()
  return Boolean(secret && secret.length >= 32)
}

function authSecret(): Uint8Array {
  const secret = process.env.AUTH_SESSION_SECRET?.trim()
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SESSION_SECRET must be set to at least 32 characters")
  }
  return new TextEncoder().encode(secret)
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    role: payload.role,
    full_name: payload.full_name ?? null,
    phone: payload.phone ?? null,
    occupation: payload.occupation ?? null,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(authSecret())
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || !authSecretConfigured()) return null
  try {
    const verified = await jwtVerify(token, authSecret(), { algorithms: ["HS256"] })
    const payload = verified.payload
    if (!payload.sub || typeof payload.email !== "string") return null
    return {
      sub: payload.sub,
      email: payload.email,
      role: typeof payload.role === "string" ? payload.role : "farmer",
      full_name: typeof payload.full_name === "string" ? payload.full_name : null,
      phone: typeof payload.phone === "string" ? payload.phone : null,
      occupation: typeof payload.occupation === "string" ? payload.occupation : null,
    }
  } catch {
    return null
  }
}

export function sessionCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  }
}
