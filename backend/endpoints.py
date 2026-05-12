import requests
import json

"""
Hong Kong Observatory Weather API Script

Features:
1. Rainfall
2. Active weather warnings
3. Current weather
4. Local forecast

Docs:
https://data.weather.gov.hk/weatherAPI/doc/HKO_Open_Data_API_Documentation.pdf
"""

# =========================================================
# BASE URL
# =========================================================

WEATHER_BASE = (
    "https://data.weather.gov.hk/weatherAPI/opendata/weather.php"
)

# =========================================================
# ENDPOINTS
# =========================================================

# Current weather + rainfall
RHRREAD_URL = (
    f"{WEATHER_BASE}?dataType=rhrread&lang=en"
)

# Weather warnings
WARNING_URL = (
    f"{WEATHER_BASE}?dataType=warnsum&lang=en"
)

# Local forecast
FORECAST_URL = (
    f"{WEATHER_BASE}?dataType=flw&lang=en"
)

# =========================================================
# HELPER
# =========================================================

def fetch_data(url: str):
    """
    Fetch API data safely
    """

    try:

        response = requests.get(
            url,
            timeout=15,
            headers={
                "User-Agent": "Mozilla/5.0"
            }
        )

        response.raise_for_status()

        content_type = response.headers.get(
            "Content-Type",
            ""
        )

        # Debug info
        print("\nFETCHED:", url)
        print("STATUS:", response.status_code)
        print("CONTENT TYPE:", content_type)

        # Empty response
        if not response.text.strip():

            print("Empty response")

            return None

        # Parse JSON safely
        try:

            return response.json()

        except Exception:

            print("\nNon-JSON response preview:\n")

            print(response.text[:500])

            return None

    except Exception as e:

        print("\nERROR")
        print(url)
        print(e)

        return None


# =========================================================
# FETCH MAIN WEATHER DATA
# =========================================================

weather_data = fetch_data(RHRREAD_URL)

# =========================================================
# 1. RAINFALL
# =========================================================

print("\n==============================")
print("RAINFALL")
print("==============================")

if weather_data:

    rainfall_stations = (
        weather_data
        .get("rainfall", {})
        .get("data", [])
    )

    for station in rainfall_stations[:15]:

        place = station.get("place", "Unknown")
        max_rain = station.get("max", 0)
        unit = station.get("unit", "mm")

        print(f"{place}: {max_rain} {unit}")


# =========================================================
# 2. WEATHER WARNINGS
# =========================================================

print("\n==============================")
print("ACTIVE WEATHER WARNINGS")
print("==============================")

warning_data = fetch_data(WARNING_URL)

if not warning_data:
    print("No active warnings")

else:
    for warning_type, info in warning_data.items():
        print(f"\nWARNING: {warning_type}")
        if isinstance(info, dict):
            action = info.get("actionCode")
            issue_time = info.get("issueTime")
            update_time = info.get("updateTime")

            print(f"Action: {action}")
            print(f"Issued: {issue_time}")
            print(f"Updated: {update_time}")

        else:

            print(info)


# =========================================================
# 3. CURRENT WEATHER
# =========================================================

print("\n==============================")
print("CURRENT WEATHER")
print("==============================")

if weather_data:

    # -----------------------------------------------------
    # TEMPERATURE
    # -----------------------------------------------------

    print("\nTEMPERATURES")

    temp_data = (
        weather_data
        .get("temperature", {})
        .get("data", [])
    )

    for t in temp_data[:10]:

        place = t.get("place")
        value = t.get("value")
        unit = t.get("unit")

        print(f"{place}: {value} {unit}")

    # -----------------------------------------------------
    # HUMIDITY
    # -----------------------------------------------------

    humidity = (
        weather_data
        .get("humidity", {})
        .get("data", [{}])[0]
    )

    print("\nHUMIDITY")

    humidity_value = humidity.get("value")
    humidity_unit = humidity.get("unit")

    if humidity_value is not None:

        print(f"{humidity_value} {humidity_unit}")

    else:

        print("Humidity data unavailable")

    # -----------------------------------------------------
    # PRESSURE
    # -----------------------------------------------------

    pressure = (
        weather_data
        .get("pressure", {})
        .get("data", [{}])[0]
    )

    print("\nPRESSURE")

    pressure_value = pressure.get("value")
    pressure_unit = pressure.get("unit")

    if pressure_value is not None:

        print(f"{pressure_value} {pressure_unit}")

    else:

        print("Pressure data unavailable")

    # -----------------------------------------------------
    # WARNING MESSAGES
    # -----------------------------------------------------

    warning_msg = weather_data.get("warningMessage")

    if warning_msg:

        print("\nWARNING MESSAGES")

        for msg in warning_msg:

            print("-", msg)

    # -----------------------------------------------------
    # WEATHER ICONS
    # -----------------------------------------------------

    icons = weather_data.get("icon", [])

    print("\nWEATHER ICONS")

    print(icons)


# =========================================================
# 4. LOCAL FORECAST
# =========================================================

print("\n==============================")
print("LOCAL FORECAST")
print("==============================")

forecast_data = fetch_data(FORECAST_URL)

if forecast_data:

    general = forecast_data.get("generalSituation")
    forecast_period = forecast_data.get("forecastPeriod")
    forecast_desc = forecast_data.get("forecastDesc")
    outlook = forecast_data.get("outlook")

    print("\nGENERAL SITUATION")

    print(general)

    print("\nFORECAST PERIOD")

    print(forecast_period)

    print("\nFORECAST DESCRIPTION")

    print(forecast_desc)

    print("\nOUTLOOK")

    print(outlook)


# =========================================================
# DONE
# =========================================================

print("\n==============================")
print("DONE")
print("==============================")