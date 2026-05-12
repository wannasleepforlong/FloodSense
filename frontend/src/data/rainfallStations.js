export const rainfallStationCoords = {
  "Lau Fau Shan": { lat: 22.468, lng: 113.983 },
  "Wetland Park": { lat: 22.469, lng: 114.005 },
  "Shui Pin Wai": { lat: 22.445, lng: 114.028 },
  "Shek Kong": { lat: 22.436, lng: 114.084 },
  "Tai Mei Tuk": { lat: 22.475, lng: 114.235 },
  "Tai Po Market": { lat: 22.445, lng: 114.17 },
  "Pak Tam Chung": { lat: 22.381, lng: 114.323 },
  "Kau Sai Chau": { lat: 22.381, lng: 114.315 },
  "Sai Kung": { lat: 22.383, lng: 114.271 },
  "Tseung Kwan O": { lat: 22.314, lng: 114.259 },
  "Clear Water Bay": { lat: 22.284, lng: 114.297 },
  "Waglan Island": { lat: 22.182, lng: 114.303 },
  "Cheung Chau": { lat: 22.208, lng: 114.03 },
  "Peng Chau": { lat: 22.291, lng: 114.041 },
  "Ngong Ping": { lat: 22.257, lng: 113.912 },
  "Hong Kong International Airport": { lat: 22.309, lng: 113.922 },
  "Ta Kwu Ling": { lat: 22.528, lng: 114.157 },
  "Sheung Shui": { lat: 22.501, lng: 114.128 },
  "Tai Lung": { lat: 22.487, lng: 114.117 },
  "Tsuen Wan Ho Koon": { lat: 22.383, lng: 114.107 },
  "Tuen Mun": { lat: 22.391, lng: 113.977 },
  "Sha Tin": { lat: 22.383, lng: 114.188 },
  "Cheung Ching": { lat: 22.35, lng: 114.103 },
  "Sham Shui Po": { lat: 22.331, lng: 114.159 },
  "Hong Kong Observatory": { lat: 22.302, lng: 114.174 },
  "Wong Chuk Hang": { lat: 22.248, lng: 114.173 },
  "Happy Valley": { lat: 22.27, lng: 114.184 },
  "Stanley": { lat: 22.218, lng: 114.214 },
  "King's Park": { lat: 22.311, lng: 114.172 },
  "Shau Kei Wan": { lat: 22.279, lng: 114.229 },
  "Sai Wan Ho": { lat: 22.284, lng: 114.224 },
  "Chek Lap Kok": { lat: 22.309, lng: 113.929 },
  "Tsing Yi": { lat: 22.348, lng: 114.107 },
  "Tsuen Wan Shing Mun Valley": { lat: 22.376, lng: 114.124 },
  "Wong Tai Sin": { lat: 22.341, lng: 114.195 },
  "Yuen Long Park": { lat: 22.441, lng: 114.025 },
  "Yuen Ng Fan": { lat: 22.446, lng: 114.062 },
  "Tai Po": { lat: 22.451, lng: 114.164 },
};

export function toNumber(value) {
  if (value === null || value === undefined || value === "" || value === "M") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatObsTime(value) {
  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-HK", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "short",
  });
}

export function normalizeRainfallResponse(data) {
  const sourceStations = data?.hourlyRainfall ?? data?.rainfall?.data ?? [];
  const temperatureStations = data?.temperature?.data ?? [];
  const temperatureLookup = new Map(
    temperatureStations.map((station) => [station.place, toNumber(station.value)]),
  );

  const stations = sourceStations
    .map((station) => {
      const stationName = station.automaticWeatherStation || station.place;
      const value = toNumber(station.value ?? station.max ?? station.max1);
      const temperature = temperatureLookup.get(stationName) ?? null;
      return {
        id: station.automaticWeatherStationID || stationName,
        name: stationName,
        value,
        unit: station.unit || "mm",
        displayValue: value === null ? "M" : `${value}`,
        temperature,
        coords: rainfallStationCoords[stationName] ?? null,
        obsTimeLabel: formatObsTime(data?.obsTime ?? data?.weatherUpdateTime),
      };
    })
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));

  const numericTemperatures = temperatureStations
    .map((station) => toNumber(station.value))
    .filter((value) => value !== null);
  const averageTemperature = numericTemperatures.length
    ? (
        numericTemperatures.reduce((sum, value) => sum + value, 0) / numericTemperatures.length
      ).toFixed(1)
    : null;

  return {
    obsTime: data?.obsTime ?? data?.weatherUpdateTime ?? data?.updateTime ?? "",
    obsTimeLabel: formatObsTime(data?.obsTime ?? data?.weatherUpdateTime ?? data?.updateTime),
    stations,
    mappedCount: stations.filter((station) => station.coords).length,
    topStations: stations.filter((station) => station.value !== null).slice(0, 8),
    averageTemperature,
    temperatureCount: numericTemperatures.length,
  };
}

export function getRainfallBubbleStyle(value) {
  if (value >= 70) {
    return { color: "#7f1d1d", fill: "#dc2626", size: 48 };
  }
  if (value >= 50) {
    return { color: "#991b1b", fill: "#ef4444", size: 42 };
  }
  if (value >= 30) {
    return { color: "#b45309", fill: "#f97316", size: 36 };
  }
  if (value >= 10) {
    return { color: "#ca8a04", fill: "#facc15", size: 28 };
  }
  return { color: "#0369a1", fill: "#38bdf8", size: 20 };
}
