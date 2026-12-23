/**
 * Encryption utilities for sensitive API keys
 * This file provides secure handling of environment variables
 */

export function validateApiKeys(): {
  valid: boolean
  missing: string[]
  warnings: string[]
} {
  const required = ["AUTH_SESSION_SECRET"]

  const optional = [
    "GROQ_API_KEY",
    "GROQ_MODEL",
    "GROQ_VISION_MODEL",
    "OPENWEATHER_API_KEY",
    "RESEND_API_KEY",
    "AUTH_EMAIL_FROM",
    "AWS_S3_BUCKET",
    "PLANT_ID_API_KEY"
  ]

  const exposed = ["NEXT_PUBLIC_INFURA_API_KEY", "NEXT_PUBLIC_ETHERSCAN_API_KEY"]

  const missing: string[] = []
  const warnings: string[] = []

  // Check required keys
  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key)
    }
  }

  // Check optional keys
  for (const key of optional) {
    if (!process.env[key]) {
      warnings.push(`Optional key missing: ${key}`)
    }
  }

  // Warn about exposed keys
  for (const key of exposed) {
    if (process.env[key]) {
      warnings.push(`⚠️ Exposed key detected: ${key} - Renew before production`)
    }
  }

  return {
    valid: missing.length === 0,
    missing,
    warnings,
  }
}

export function maskApiKey(key: string): string {
  if (!key || key.length < 8) return "***"
  return `${key.substring(0, 4)}...${key.substring(key.length - 4)}`
}

export function getApiKeyStatus(keyName: string): "configured" | "missing" | "exposed" {
  const value = process.env[keyName]

  if (!value) return "missing"
  if (keyName.startsWith("NEXT_PUBLIC_")) return "exposed"
  return "configured"
}
