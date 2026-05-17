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

HKO_PLACE_TO_DISTRICT: dict[str, str] = {
    # District-level names (some with " District" suffix)
    "Central & Western District": "Central & Western",
    "Eastern District":           "Eastern",
    "Southern District":          "Southern",
    "Islands District":           "Islands",
    "North District":             "North",
    "Wan Chai District":          "Wan Chai",
    "Yau Tsim Mong District":     "Yau Tsim Mong",
    "Sham Shui Po District":      "Sham Shui Po",
    "Kowloon City District":      "Kowloon City",
    "Wong Tai Sin District":      "Wong Tai Sin",
    "Kwun Tong District":         "Kwun Tong",
    "Kwai Tsing District":        "Kwai Tsing",
    "Tsuen Wan District":         "Tsuen Wan",
    "Tuen Mun District":          "Tuen Mun",
    "Yuen Long District":         "Yuen Long",
    "Tai Po District":            "Tai Po",
    "Sha Tin District":           "Sha Tin",
    "Sai Kung District":          "Sai Kung",

    # Specific Weather Stations
    "King's Park":                 "Yau Tsim Mong",
    "Hong Kong Observatory":       "Yau Tsim Mong",
    "Wong Chuk Hang":              "Southern",
    "Ta Kwu Ling":                 "North",
    "Lau Fau Shan":                "Yuen Long",
    "Tai Po":                      "Tai Po",
    "Sha Tin":                     "Sha Tin",
    "Tuen Mun":                    "Tuen Mun",
    "Tseung Kwan O":               "Sai Kung",
    "Sai Kung":                    "Sai Kung",
    "Cheung Chau":                 "Islands",
    "Chek Lap Kok":                "Islands",
    "Tsing Yi":                    "Kwai Tsing",
    "Shek Kong":                   "Yuen Long",
    "Tsuen Wan Ho Koon":           "Tsuen Wan",
    "Tsuen Wan Shing Mun Valley":  "Tsuen Wan",
    "Hong Kong Park":              "Central & Western",
    "Shau Kei Wan":                "Eastern",
    "Kowloon City":                "Kowloon City",
    "Happy Valley":                "Wan Chai",
    "Wong Tai Sin":                "Wong Tai Sin",
    "Stanley":                     "Southern",
    "Kwun Tong":                   "Kwun Tong",
    "Sham Shui Po":                "Sham Shui Po",
    "Kai Tak Runway Park":         "Kowloon City",
    "Yuen Long Park":              "Yuen Long",
    "Tai Mei Tuk":                 "Tai Po",
    "Wetland Park":                "Yuen Long",
    "Shui Pin Wai":                "Yuen Long",
    "Tai Po Market":               "Tai Po",
    "Pak Tam Chung":               "Sai Kung",
    "Kau Sai Chau":                "Sai Kung",
    "Clear Water Bay":             "Sai Kung",
    "Waglan Island":               "Islands",
    "Peng Chau":                   "Islands",
    "Ngong Ping":                  "Islands",
    "Hong Kong International Airport": "Islands",
    "Sheung Shui":                 "North",
    "Tai Lung":                    "North",
    "Cheung Ching":                "Kwai Tsing",
    "Sai Wan Ho":                  "Eastern",
}


def normalise_place(entry: dict) -> dict:
    """Return a copy of a weather entry with `place` mapped to the canonical district name."""
    place = entry.get("place", "")
    canonical = HKO_PLACE_TO_DISTRICT.get(place, place)
    return {**entry, "place": canonical}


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
    raw_rainfall: list[dict] = weather_data.get("rainfall", {}).get("data", [])
    # Normalise every entry's `place` to the canonical GeoJSON district name
    normalised_rainfall = [normalise_place(e) for e in raw_rainfall]
    
    raw_temp: list[dict] = weather_data.get("temperature", {}).get("data", [])
    normalised_temp = [normalise_place(e) for e in raw_temp]
    
    raw_hum: list[dict] = weather_data.get("humidity", {}).get("data", [])
    normalised_hum = [normalise_place(e) for e in raw_hum]

    return {
        "obsTime": weather_data.get("obsTime"),
        "weatherUpdateTime": weather_data.get("updateTime"),
        "hourlyRainfall": normalised_rainfall,
        "temperature": {**weather_data.get("temperature", {}), "data": normalised_temp},
        "humidity": {**weather_data.get("humidity", {}), "data": normalised_hum},
        "pressure": weather_data.get("pressure", {}),
    }


def get_warning_data() -> dict[str, Any]:
    return fetch_data(WARNING_URL)


def get_current_weather_data() -> dict[str, Any]:
    weather_data = fetch_data(RHRREAD_URL)
    
    raw_temp: list[dict] = weather_data.get("temperature", {}).get("data", [])
    normalised_temp = [normalise_place(e) for e in raw_temp]
    
    raw_hum: list[dict] = weather_data.get("humidity", {}).get("data", [])
    normalised_hum = [normalise_place(e) for e in raw_hum]

    return {
        "obsTime": weather_data.get("obsTime"),
        "temperature": {**weather_data.get("temperature", {}), "data": normalised_temp},
        "humidity": {**weather_data.get("humidity", {}), "data": normalised_hum},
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

if __name__ == "__main__":
    import json
    print("\n========== RAINFALL DATA ==========")
    rainfall = get_rainfall_data()
    print(json.dumps(rainfall, indent=2))

    print("\n========== WARNING DATA ==========")
    warnings = get_warning_data()
    print(json.dumps(warnings, indent=2))

    print("\n========== CURRENT WEATHER ==========")
    current = get_current_weather_data()
    print(json.dumps(current, indent=2))

    print("\n========== FORECAST DATA ==========")
    forecast = get_forecast_data()
    print(json.dumps(forecast, indent=2))