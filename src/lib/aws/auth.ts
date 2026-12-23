import "server-only"

import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose"
import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  ForgotPasswordCommand,
  InitiateAuthCommand,
  SignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider"

import { getAwsRuntimeConfig } from "./config"

export interface VerifiedCognitoIdentity {
  sub: string
  email?: string
  emailVerified: boolean
  tokenUse: "id" | "access"
  claims: JWTPayload
}

let cognitoClient: CognitoIdentityProviderClient | null = null
const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>()

function getCognitoClient(): CognitoIdentityProviderClient {
  if (!cognitoClient) {
    const cfg = getAwsRuntimeConfig()
    cognitoClient = new CognitoIdentityProviderClient({ region: cfg.cognitoRegion })
  }
  return cognitoClient
}

function getIssuerAndJwks() {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.cognitoUserPoolId || !cfg.cognitoClientId) {
    throw new Error("AWS_COGNITO_USER_POOL_ID and AWS_COGNITO_CLIENT_ID must be configured")
  }
  const issuer = `https://cognito-idp.${cfg.cognitoRegion}.amazonaws.com/${cfg.cognitoUserPoolId}`
  let jwks = jwksCache.get(issuer)
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`))
    jwksCache.set(issuer, jwks)
  }
  return { issuer, clientId: cfg.cognitoClientId, jwks }
}

/**
 * Cryptographically verifies an Amazon Cognito ID or Access JWT against the pool's JWKS.
 */
export async function verifyCognitoJwt(token: string): Promise<VerifiedCognitoIdentity> {
  const { issuer, clientId, jwks } = getIssuerAndJwks()
  const { payload } = await jwtVerify(token, jwks, { issuer })

  const tokenUse = payload.token_use
  if (tokenUse !== "id" && tokenUse !== "access") {
    throw new Error("Unsupported Cognito token_use claim")
  }
  if (tokenUse === "id" && payload.aud !== clientId) {
    throw new Error("Cognito ID token audience mismatch")
  }
  if (tokenUse === "access" && payload.client_id !== clientId) {
    throw new Error("Cognito access token client_id mismatch")
  }
  if (typeof payload.sub !== "string" || !payload.sub) {
    throw new Error("Cognito token missing sub claim")
  }

  return {
    sub: payload.sub,
    email: typeof payload.email === "string" ? payload.email : undefined,
    emailVerified: payload.email_verified === true,
    tokenUse,
    claims: payload,
  }
}

export async function signUpWithCognito(params: {
  email: string
  password: string
  fullName?: string
  preferredLanguage?: "ar" | "en"
}) {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.cognitoClientId) throw new Error("AWS_COGNITO_CLIENT_ID is not configured")

  return getCognitoClient().send(
    new SignUpCommand({
      ClientId: cfg.cognitoClientId,
      Username: params.email.trim().toLowerCase(),
      Password: params.password,
      UserAttributes: [
        { Name: "email", Value: params.email.trim().toLowerCase() },
        ...(params.fullName ? [{ Name: "name", Value: params.fullName.trim() }] : []),
        ...(params.preferredLanguage ? [{ Name: "locale", Value: params.preferredLanguage }] : []),
      ],
    })
  )
}

export async function confirmCognitoSignUp(email: string, code: string) {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.cognitoClientId) throw new Error("AWS_COGNITO_CLIENT_ID is not configured")

  return getCognitoClient().send(
    new ConfirmSignUpCommand({
      ClientId: cfg.cognitoClientId,
      Username: email.trim().toLowerCase(),
      ConfirmationCode: code.trim(),
    })
  )
}

export async function signInWithCognito(email: string, password: string) {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.cognitoClientId) throw new Error("AWS_COGNITO_CLIENT_ID is not configured")

  return getCognitoClient().send(
    new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: cfg.cognitoClientId,
      AuthParameters: {
        USERNAME: email.trim().toLowerCase(),
        PASSWORD: password,
      },
    })
  )
}

export async function requestCognitoPasswordReset(email: string) {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.cognitoClientId) throw new Error("AWS_COGNITO_CLIENT_ID is not configured")

  return getCognitoClient().send(
    new ForgotPasswordCommand({
      ClientId: cfg.cognitoClientId,
      Username: email.trim().toLowerCase(),
    })
  )
}
