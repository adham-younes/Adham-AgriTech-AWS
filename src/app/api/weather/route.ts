import { parseOpenWeather } from "@/lib/geospatial/weather-data"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const city = params.get("location")?.trim()
  const lang = params.get("lang") ?? "en"
  const lat = params.get("lat"),
    lon = params.get("lon")
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/
  const coordinates = lat !== null || lon !== null
  if (
    !["en", "ar", "fr", "es", "de", "it"].includes(lang) ||
    (coordinates
      ? !lat?.trim() ||
        !lon?.trim() ||
        !decimal.test(lat.trim()) ||
        !decimal.test(lon.trim()) ||
        Math.abs(Number(lat)) > 90 ||
        Math.abs(Number(lon)) > 180
      : !city || city.length > 120)
  ) {
    return Response.json({ error: "INVALID_WEATHER_LOCATION" }, { status: 400 })
  }
  const key = process.env.OPENWEATHER_API_KEY
  if (!key) return Response.json({ error: "WEATHER_UNAVAILABLE" }, { status: 503 })
  const query = new URLSearchParams({ units: "metric", lang, appid: key })
  if (coordinates) {
    query.set("lat", String(Number(lat)))
    query.set("lon", String(Number(lon)))
  } else query.set("q", city!)
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12000)])
    const responses = await Promise.all(
      ["weather", "forecast"].map(endpoint =>
        fetch("https://api.openweathermap.org/data/2.5/" + endpoint + "?" + query, {
          signal,
          cache: "no-store",
        })
      )
    )
    if (!responses[0].ok || !responses[1].ok) {
      const missing = responses.some(r => r.status === 404)
      return Response.json(
        { error: missing ? "LOCATION_NOT_FOUND" : "WEATHER_UNAVAILABLE" },
        { status: missing ? 404 : 503 }
      )
    }
    const [current, forecast] = await Promise.all(responses.map(response => response.json()))
    const result = parseOpenWeather(current, forecast)
    return Response.json({
      source: result.source,
      observedAt: result.observedAt,
      location: current.name,
      country: current.sys?.country,
      current: {
        temp: result.current.temperatureC,
        feels_like: current.main.feels_like,
        humidity: result.current.humidityPct,
        wind_speed: result.current.windMps,
        pressure: current.main.pressure,
        visibility: current.visibility,
        condition: result.current.condition,
      },
      forecast: result.days.map(day => ({
        date: day.date,
        temp_min: day.minC,
        temp_max: day.maxC,
        precipitation_mm: day.precipMm,
        partial: day.partialDay,
        samples: day.forecastSamples,
        condition: day.condition,
      })),
    })
  } catch {
    return Response.json({ error: "WEATHER_UNAVAILABLE" }, { status: 503 })
  }
}
