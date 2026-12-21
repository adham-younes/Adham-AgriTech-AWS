export const runtime = "nodejs"

export const dynamic = "force-dynamic"
import { isPlantIdConfigured } from "@/lib/services/plant-id"
import { aiProviderRegistry } from "@/lib/ai/provider-registry"

export async function GET() {
  try {
    aiProviderRegistry.refreshProviders()
    const status = aiProviderRegistry.getProviderStatus()
    const available = status.filter((s) => s.available)
    return new Response(
      JSON.stringify({ availableCount: available.length, providers: status, imageAnalysis: available.length > 0 && (isPlantIdConfigured() || aiProviderRegistry.getAvailableProviders().some(p => p.capabilities.vision)) }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ availableCount: 0, providers: [], imageAnalysis:false, error:"PROVIDER_STATUS_UNAVAILABLE" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  }
}

