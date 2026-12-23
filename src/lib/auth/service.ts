import "server-only"

import { createHash, randomBytes } from "node:crypto"
import { getPostgresPool } from "@/lib/aws/db"
import type { AuthUser } from "@/lib/db/query"
import { normalizeAuthUser } from "@/lib/db/query"

export type ProfileRecord = {
  id: string
  email: string | null
  full_name: string | null
  phone: string | null
  role: string | null
  language?: string | null
  created_at?: string | Date | null
}

export function publicUser(profile: ProfileRecord): AuthUser {
  return normalizeAuthUser({
    id: profile.id,
    email: profile.email,
    full_name: profile.full_name,
    role: profile.role ?? "farmer",
    phone: profile.phone,
    created_at: profile.created_at ?? null,
  })
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function tokenDigest(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

export async function findCredentialByEmail(email: string): Promise<(ProfileRecord & { password_hash: string }) | null> {
  const pool = await getPostgresPool()
  const result = await pool.query(
    `SELECT p.id, p.email, p.full_name, p.phone, p.role, p.created_at, c.password_hash
       FROM app_security.credentials c
       JOIN public.profiles p ON p.id = c.user_id
      WHERE c.email = $1
      LIMIT 1`,
    [normalizeEmail(email)]
  )
  return (result.rows[0] as (ProfileRecord & { password_hash: string }) | undefined) ?? null
}

export async function loadProfileById(userId: string): Promise<ProfileRecord | null> {
  const pool = await getPostgresPool()
  const result = await pool.query(
    `SELECT id, email, full_name, phone, role, language, created_at
       FROM public.profiles WHERE id = $1 LIMIT 1`,
    [userId]
  )
  return (result.rows[0] as ProfileRecord | undefined) ?? null
}

export async function createAccount(input: {
  email: string
  passwordHash: string
  fullName: string | null
  phone: string | null
  role: string
}): Promise<ProfileRecord> {
  const pool = await getPostgresPool()
  const client = await pool.connect()
  const email = normalizeEmail(input.email)
  try {
    await client.query("BEGIN")
    const existing = await client.query(`SELECT 1 FROM app_security.credentials WHERE email = $1 LIMIT 1`, [email])
    if (existing.rows.length) {
      throw Object.assign(new Error("EMAIL_EXISTS"), { code: "EMAIL_EXISTS" })
    }
    const profileResult = await client.query(
      `INSERT INTO public.profiles (id, email, full_name, phone, role)
       VALUES (gen_random_uuid(), $1, $2, $3, $4)
       RETURNING id, email, full_name, phone, role, created_at`,
      [email, input.fullName, input.phone, input.role]
    )
    const profile = profileResult.rows[0] as ProfileRecord
    await client.query(
      `INSERT INTO app_security.credentials (user_id, email, password_hash) VALUES ($1, $2, $3)`,
      [profile.id, email, input.passwordHash]
    )
    const workspaceName = input.fullName ? `${input.fullName}'s workspace` : "Field workspace"
    const tenantResult = await client.query(
      `INSERT INTO public.tenants (name) VALUES ($1) RETURNING id`,
      [workspaceName.slice(0, 120)]
    )
    await client.query(
      `INSERT INTO public.memberships (user_id, tenant_id, role) VALUES ($1, $2, 'owner')`,
      [profile.id, tenantResult.rows[0].id]
    )
    await client.query("COMMIT")
    return profile
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

export async function updateProfileFields(
  userId: string,
  patch: { full_name?: string | null; phone?: string | null; language?: string | null }
): Promise<ProfileRecord | null> {
  const sets: string[] = []
  const params: unknown[] = [userId]
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue
    params.push(value)
    sets.push(`"${key}" = $${params.length}`)
  }
  if (!sets.length) return loadProfileById(userId)
  sets.push(`"updated_at" = now()`)
  const pool = await getPostgresPool()
  const result = await pool.query(
    `UPDATE public.profiles SET ${sets.join(", ")} WHERE id = $1
     RETURNING id, email, full_name, phone, role, language, created_at`,
    params
  )
  return (result.rows[0] as ProfileRecord | undefined) ?? null
}

export async function setCredentialsPassword(userId: string, passwordHash: string): Promise<boolean> {
  const pool = await getPostgresPool()
  const result = await pool.query(
    `UPDATE app_security.credentials SET password_hash = $2, updated_at = now() WHERE user_id = $1`,
    [userId, passwordHash]
  )
  return (result.rowCount ?? 0) > 0
}

export async function createPasswordReset(email: string): Promise<{ token: string; userId: string } | null> {
  const credential = await findCredentialByEmail(email)
  if (!credential) return null
  const token = randomBytes(32).toString("hex")
  const pool = await getPostgresPool()
  await pool.query(
    `INSERT INTO app_security.password_resets (user_id, token_hash, expires_at)
     VALUES ($1, $2, now() + interval '1 hour')`,
    [credential.id, tokenDigest(token)]
  )
  return { token, userId: credential.id }
}

export async function consumePasswordResetToken(token: string): Promise<ProfileRecord | null> {
  if (!/^[0-9a-f]{64}$/i.test(token)) return null
  const pool = await getPostgresPool()
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const resetResult = await client.query(
      `SELECT id, user_id FROM app_security.password_resets
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
        LIMIT 1 FOR UPDATE`,
      [tokenDigest(token)]
    )
    if (!resetResult.rows.length) {
      await client.query("ROLLBACK")
      return null
    }
    const reset = resetResult.rows[0] as { id: string; user_id: string }
    await client.query(`UPDATE app_security.password_resets SET used_at = now() WHERE id = $1`, [reset.id])
    const profileResult = await client.query(
      `SELECT id, email, full_name, phone, role, language, created_at FROM public.profiles WHERE id = $1 LIMIT 1`,
      [reset.user_id]
    )
    await client.query("COMMIT")
    return (profileResult.rows[0] as ProfileRecord | undefined) ?? null
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.AUTH_EMAIL_FROM?.trim()
  if (!apiKey || !from) return false
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Reset your Adham AgriTech password",
        text: `Use this link to reset your password (valid for 1 hour):\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
      }),
    })
    return response.ok
  } catch {
    return false
  }
}
