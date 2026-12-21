import { geoapifyAtlasTiles } from "@/lib/maps/geoapify-atlas"

export async function checkGeoapifyTile() {
  const template = geoapifyAtlasTiles(process.env.NEXT_PUBLIC_AGRITECH_GEOAPIFY_MAP_KEY)
  if (!template) return { status: "degraded", message: "Geoapify is missing its project key" }
  try {
    const url = template.replace("{z}", "0").replace("{x}", "0").replace("{y}", "0")
    const origin = "https://adham-agritech.com"
    const response = await fetch(url, {
      headers: { Origin: origin, Referer: origin + "/" },
      next: { revalidate: 300 }, signal: AbortSignal.timeout(8000),
    })
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/png")) throw Error()
    const data = new Uint8Array(await response.arrayBuffer())
    if (data[0] !== 137 || data[1] !== 80 || data[2] !== 78 || data[3] !== 71) throw Error()
    return { status: "success", message: "Geoapify returned a map tile for the project's allowed origin" }
  } catch {
    return { status: "error", message: "The Geoapify tile probe failed" }
  }
}
