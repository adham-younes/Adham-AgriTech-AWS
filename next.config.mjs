// Next.js inlines NEXT_PUBLIC_* while compiling. Only publish Mapbox's public
// token format and the built-in styles that our map components support.
function publicMapboxToken(value) {
  const token = value?.trim() ?? ""
  const parts = /^pk\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+$/.exec(token)
  if (!parts) return ""
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"))
    return payload && typeof payload === "object" && !Array.isArray(payload) && Object.keys(payload).length ? token : ""
  } catch {
    return ""
  }
}
const mapboxStyle = process.env.NEXT_PUBLIC_MAPBOX_STYLE?.trim() ?? ""
const mapboxStyles = new Set([
  "satellite-v9", "satellite-streets-v12", "streets-v12", "outdoors-v12",
  "light-v11", "dark-v11", "navigation-day-v1", "navigation-night-v1",
])
const publicMapboxEnv = Object.fromEntries(
  Object.keys(process.env).filter(name => name.startsWith("NEXT_PUBLIC_MAPBOX_")).map(name => [name, ""])
)
publicMapboxEnv.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = publicMapboxToken(
  process.env.MAPBOX_BROWSER_DISPLAY_TOKEN ?? process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
)
publicMapboxEnv.NEXT_PUBLIC_MAPBOX_STYLE = mapboxStyles.has(mapboxStyle) ? mapboxStyle : ""
// Next also discovers NEXT_PUBLIC_* independently of nextConfig.env.
// Give both compilation paths the same allowlisted values.
Object.assign(process.env, publicMapboxEnv)

import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// IMPORTANT: Never leak the private EOSDA_API_KEY to the browser.
// Only allow explicitly public tile keys (if you have a separate tiles-only key).
const eosdaPublicKey = process.env.NEXT_PUBLIC_EOSDA_TILE_API_KEY ?? ""

// Consider EOSDA configured if a server-side key exists OR a public tile key exists
const isEosdaConfigured = Boolean(process.env.EOSDA_API_KEY || eosdaPublicKey)

// Default provider is EOSDA only when a public tile key is available; otherwise fall back to Esri
const defaultSatelliteProvider = (
  process.env.NEXT_PUBLIC_SATELLITE_PROVIDER ??
  process.env.NEXT_PUBLIC_DEFAULT_SATELLITE_PROVIDER ??
  (eosdaPublicKey ? "eosda" : "esri")
).toLowerCase()

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  serverExternalPackages: ["geotiff"],
  outputFileTracingIncludes: {
    "/api/ai-assistant": ["./src/lib/content/articles/mdx/**/*.mdx"],
    "/api/knowledge-hub/articles/*": ["./src/lib/content/articles/mdx/**/*.mdx"],
    "/knowledge-hub/*": ["./src/lib/content/articles/mdx/**/*.mdx"],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    unoptimized: true,
  },
  env: {
    ...publicMapboxEnv,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_EOSDA_TILE_API_KEY: eosdaPublicKey,
    // Do NOT expose server-side EOSDA_API_KEY here
    NEXT_PUBLIC_EOSDA_CONFIGURED: isEosdaConfigured ? "true" : "false",
    NEXT_PUBLIC_DEFAULT_SATELLITE_PROVIDER: defaultSatelliteProvider,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "script-src 'self' 'unsafe-eval' 'unsafe-inline' data: blob:; style-src 'self' 'unsafe-inline' data: blob:; img-src 'self' data: blob: https:; font-src 'self' data: blob:; connect-src 'self' data: https: ws: wss:; media-src 'self' data: blob: https:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests;",
          },
        ],
      },
    ]
  },
  async redirects() {
    return [
      {
        source: '/atlas',
        destination: '/dashboard/fields',
        permanent: true,
      },
      {
        source: '/dashboard/satellite/observations',
        destination: '/dashboard/fields/observations',
        permanent: false,
      },
      {
        source: '/dashboard/satellite',
        destination: '/dashboard/fields#field-map',
        permanent: false,
      },
      {
        source: '/satellite',
        destination: '/dashboard/fields#field-map',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
