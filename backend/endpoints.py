from __future__ import annotations

from typing import Any

import requests

"""
Hong Kong Observatory Weather API helpers used by the FastAPI app.
"""

WEATHER_BASE = "https://data.weather.gov.hk/weatherAPI/opendata/weather.php"

RHRREAD_URL = f"{WEATHER_BASE}?dataType=rhrread&lang=en"
WARNING_URL = f"{WEATHER_BASE}?dataType=warnsum&lang=en"
FORECAST_URL = f"{WEATHER_BASE}?dataType=flw&lang=en"


def fetch_data(url: str) -> dict[str, Any]:
    response = requests.get(
        url,
        timeout=15,
        headers={"User-Agent": "FloodSense/1.0"},
    )
    response.raise_for_status()
    return response.json()


def get_rainfall_data() -> dict[str, Any]:
    weather_data = fetch_data(RHRREAD_URL)
    return {
        "obsTime": weather_data.get("obsTime"),
        "weatherUpdateTime": weather_data.get("updateTime"),
        "hourlyRainfall": weather_data.get("rainfall", {}).get("data", []),
        "temperature": weather_data.get("temperature", {}),
        "humidity": weather_data.get("humidity", {}),
        "pressure": weather_data.get("pressure", {}),
    }


def get_warning_data() -> dict[str, Any]:
    return fetch_data(WARNING_URL)


def get_current_weather_data() -> dict[str, Any]:
    weather_data = fetch_data(RHRREAD_URL)
    return {
        "obsTime": weather_data.get("obsTime"),
        "temperature": weather_data.get("temperature", {}),
        "humidity": weather_data.get("humidity", {}),
        "pressure": weather_data.get("pressure", {}),
        "icon": weather_data.get("icon", []),
        "warningMessage": weather_data.get("warningMessage", []),
        "uvindex": weather_data.get("uvindex"),
    }


def get_forecast_data() -> dict[str, Any]:
    forecast_data = fetch_data(FORECAST_URL)
    return {
        "updateTime": forecast_data.get("updateTime"),
        "generalSituation": forecast_data.get("generalSituation"),
        "forecastPeriod": forecast_data.get("forecastPeriod"),
        "forecastDesc": forecast_data.get("forecastDesc"),
        "outlook": forecast_data.get("outlook"),
    }


def get_weather_overview() -> dict[str, Any]:
    return {
        "rainfall": get_rainfall_data(),
        "warnings": get_warning_data(),
        "current": get_current_weather_data(),
        "forecast": get_forecast_data(),
    }
