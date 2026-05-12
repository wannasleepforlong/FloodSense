const BACKEND_URL = (
  import.meta.env.VITE_LLM_BACKEND_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function fetchWeather(path, fallbackMessage) {
  const response = await fetch(`${BACKEND_URL}${path}`);
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.detail || fallbackMessage);
  }

  return payload;
}

export function fetchHourlyRainfall() {
  return fetchWeather("/api/weather/rainfall", "Rainfall data request failed.");
}

export function fetchActiveWarnings() {
  return fetchWeather("/api/weather/warnings", "Weather warnings request failed.");
}

export function fetchCurrentWeather() {
  return fetchWeather("/api/weather/current", "Current weather request failed.");
}

export function fetchForecast() {
  return fetchWeather("/api/weather/forecast", "Forecast request failed.");
}

export function fetchWeatherOverview() {
  return fetchWeather("/api/weather/overview", "Weather overview request failed.");
}
