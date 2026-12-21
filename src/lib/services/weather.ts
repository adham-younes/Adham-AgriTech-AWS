export async function testWeatherConnection(): Promise<{ status: string; message: string }> {
  try {
    const apiKey = process.env.OPENWEATHER_API_KEY

    if (!apiKey) {
      return {
        status: "error",
        message: "OpenWeather API key not configured",
      }
    }

    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=0&lon=0&appid=${apiKey}&units=metric`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    )

    if (!response.ok) {
      return {
        status: "error",
        message: `OpenWeather API error: ${response.statusText}`,
      }
    }

    const payload = await response.json().catch(() => null)
    if (!Number.isFinite(payload?.main?.temp) || !Array.isArray(payload?.weather)) {
      return { status: "error", message: "Weather response did not contain valid observations" }
    }
    return {
      status: "success",
      message: "OpenWeather connectivity probe returned valid observations",
    }
  } catch (error) {
    return {
      status: "error",
      message: "Weather connection failed or timed out",
    }
  }
}
