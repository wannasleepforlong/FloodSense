import { useEffect, useMemo, useState } from "react";
import { fetchWeatherOverview } from "../api/weather";
import districts from "../data/hksar_18_district_boundary.json";
import { normalizeRainfallResponse } from "../data/rainfallStations";
import RainfallPanel from "./RainfallPanel";
import WarningsPanel from "./WarningsPanel";
import {
  featureContainsCoords,
  getFeatureDistrictName,
  normalizeDistrictName,
} from "../utils/districtMatching";

function formatTime(value) {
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

function toNumber(value) {
  if (value === null || value === undefined || value === "" || value === "M") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getMetricValue(block) {
  const first = block?.data?.[0];
  if (!first) {
    return null;
  }

  return `${first.value}${first.unit ?? ""}`;
}

function getTemperatureExtremes(temperatureBlock) {
  const values = (temperatureBlock?.data ?? [])
    .map((entry) => ({
      place: entry.place,
      value: toNumber(entry.value),
    }))
    .filter((entry) => entry.value !== null)
    .sort((a, b) => b.value - a.value);

  return {
    hottest: values[0] ?? null,
    coolest: values[values.length - 1] ?? null,
  };
}

function buildDistrictPulse(rainfallData) {
  const normalized = normalizeRainfallResponse(rainfallData);
  const features = districts.features ?? [];
  const districtMap = new Map(
    features.map((feature) => {
      const name = getFeatureDistrictName(feature);
      return [
        normalizeDistrictName(name),
        {
          name,
          total: 0,
          peak: 0,
          stations: 0,
        },
      ];
    }),
  );

  normalized.stations.forEach((station) => {
    if (!station.coords || station.value === null) {
      return;
    }

    const feature = features.find((candidate) => featureContainsCoords(candidate, station.coords));
    if (!feature) {
      return;
    }

    const districtName = getFeatureDistrictName(feature);
    const key = normalizeDistrictName(districtName);
    const current = districtMap.get(key);

    if (!current) {
      return;
    }

    current.total += station.value;
    current.peak = Math.max(current.peak, station.value);
    current.stations += 1;
  });

  return Array.from(districtMap.entries())
    .map(([key, value]) => ({
      key,
      ...value,
      average: value.stations ? value.total / value.stations : 0,
    }))
    .filter((item) => item.stations > 0)
    .sort((a, b) => b.peak - a.peak || b.average - a.average)
    .slice(0, 6);
}

function chartBars(values, tone = "sky") {
  const palette = {
    sky: "from-sky-500 via-cyan-400 to-blue-300",
    amber: "from-amber-500 via-orange-400 to-yellow-300",
  };
  const maxValue = Math.max(...values.map((value) => value.value), 1);

  return (
    <div className="mt-4 flex h-28 items-end gap-2">
      {values.map((value) => (
        <div key={value.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
          <div className="flex h-full w-full items-end">
            <div
              className={`w-full rounded-t-2xl bg-gradient-to-t ${palette[tone] ?? palette.sky} shadow-[0_16px_30px_rgba(14,116,144,0.18)]`}
              style={{ height: `${Math.max((value.value / maxValue) * 100, value.value > 0 ? 12 : 0)}%` }}
            />
          </div>
          <div className="text-center">
            <p className="text-xs font-semibold text-slate-700">{value.value.toFixed(1)}</p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">{value.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function TimeBadge({ label, value, tone = "slate" }) {
  const tones = {
    slate: "bg-white/90 text-slate-700",
    sky: "bg-sky-50 text-sky-700",
    cyan: "bg-cyan-50 text-cyan-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
  };

  return (
    <div className={`rounded-2xl px-3 py-2 text-right text-xs font-semibold shadow-sm ${tones[tone] ?? tones.slate}`}>
      <p>{label}</p>
      <p className="mt-1 text-[11px] font-medium opacity-80">{formatTime(value)}</p>
    </div>
  );
}

function OverviewPanel({ rainfall, current, warnings }) {
  const normalizedRainfall = normalizeRainfallResponse(rainfall);
  const peak = normalizedRainfall.topStations[0];
  const warningCount = Object.keys(warnings ?? {}).length;
  const humidity = getMetricValue(current?.humidity);
  const pressure = getMetricValue(current?.pressure);

  return (
    <section className="overflow-hidden rounded-[32px] border border-sky-100 bg-[radial-gradient(circle_at_top_left,rgba(125,211,252,0.40),transparent_34%),linear-gradient(135deg,rgba(14,116,144,0.18),rgba(255,255,255,0.96)_42%,rgba(56,189,248,0.16))] p-5 shadow-[0_24px_60px_rgba(14,116,144,0.16)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">
            Weather Command Deck
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-slate-950">
            Live flood weather snapshot
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
            Refreshed from the Hong Kong Observatory endpoints with rainfall intensity, alert status, and atmosphere signals.
          </p>
        </div>
        <TimeBadge label="Last observed" value={rainfall?.obsTime ?? current?.obsTime} tone="sky" />
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-4">
        <div className="rounded-[24px] bg-slate-950 px-4 py-4 text-white shadow-lg">
          <p className="text-xs uppercase tracking-[0.18em] text-sky-200">Peak station</p>
          <p className="mt-2 text-xl font-semibold">{peak?.name ?? "Unavailable"}</p>
          <p className="mt-1 text-sm text-sky-100">{peak ? `${peak.value} mm in the last hour` : "No rainfall feed"}</p>
        </div>
        <div className="rounded-[24px] bg-white/90 px-4 py-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Active warnings</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{warningCount}</p>
          <p className="mt-1 text-sm text-slate-500">Official HKO alert signals</p>
        </div>
        <div className="rounded-[24px] bg-white/90 px-4 py-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Humidity</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{humidity ?? "N/A"}</p>
          <p className="mt-1 text-sm text-slate-500">Surface moisture right now</p>
        </div>
        <div className="rounded-[24px] bg-white/90 px-4 py-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Pressure</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{pressure ?? "N/A"}</p>
          <p className="mt-1 text-sm text-slate-500">Atmospheric pressure reading</p>
        </div>
      </div>
    </section>
  );
}

function DistrictPulsePanel({ rainfall }) {
  const districtPulse = useMemo(() => buildDistrictPulse(rainfall), [rainfall]);
  const maxPeak = districtPulse[0]?.peak ?? 1;

  return (
    <section className="rounded-[30px] border border-cyan-100 bg-[linear-gradient(180deg,rgba(236,254,255,0.96),rgba(255,255,255,0.96))] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-700">
            District Pulse
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">
            Hottest rainfall clusters
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Peak district intensity ranked from mapped rainfall stations across Hong Kong.
          </p>
        </div>
        <TimeBadge label="Last observed" value={rainfall?.obsTime ?? rainfall?.weatherUpdateTime} tone="cyan" />
      </div>

      {districtPulse.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
          No district pulse is available until mapped rainfall stations are returned.
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-3xl bg-slate-950 px-4 py-4 text-white">
              <p className="text-xs uppercase tracking-[0.18em] text-cyan-200">Top district</p>
              <p className="mt-2 text-lg font-semibold">{districtPulse[0]?.name ?? "Unavailable"}</p>
            </div>
            <div className="rounded-3xl bg-white px-4 py-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Peak intensity</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">
                {districtPulse[0] ? `${districtPulse[0].peak.toFixed(1)} mm` : "N/A"}
              </p>
            </div>
            <div className="rounded-3xl bg-white px-4 py-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Districts tracked</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{districtPulse.length}</p>
            </div>
          </div>

          {chartBars(
            districtPulse.slice(0, 5).map((item) => ({
              label: item.name.split(" ")[0],
              value: item.peak,
            })),
          )}

          <div className="space-y-3">
            {districtPulse.map((item) => (
              <article key={item.key} className="rounded-3xl bg-slate-50 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.stations} station{item.stations > 1 ? "s" : ""} mapped
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">{item.peak.toFixed(1)} mm</p>
                    <p className="text-xs text-slate-500">peak hour</p>
                  </div>
                </div>
                <div className="mt-3 h-3 rounded-full bg-white">
                  <div
                    className="h-3 rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-blue-300"
                    style={{ width: `${Math.max((item.peak / maxPeak) * 100, 8)}%` }}
                  />
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function CurrentConditionsPanel({ current }) {
  const { hottest, coolest } = getTemperatureExtremes(current?.temperature);
  const warningMessages = current?.warningMessage ?? [];
  const bars = (current?.temperature?.data ?? [])
    .map((entry) => ({
      label: entry.place?.slice(0, 5) ?? "N/A",
      value: toNumber(entry.value) ?? 0,
    }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  return (
    <section className="rounded-[30px] border border-amber-100 bg-[linear-gradient(180deg,rgba(255,251,235,0.95),rgba(255,255,255,0.98))] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
            Current Conditions
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">
            Atmosphere and temperature
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            A quick read on citywide temperature spread, humidity, and any active message text from the feed.
          </p>
        </div>
        <TimeBadge label="Last observed" value={current?.obsTime} tone="amber" />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-3xl bg-slate-950 px-4 py-4 text-white">
          <p className="text-xs uppercase tracking-[0.18em] text-amber-200">Hottest</p>
          <p className="mt-2 text-xl font-semibold">{hottest?.place ?? "Unavailable"}</p>
          <p className="mt-1 text-sm text-amber-100">
            {hottest ? `${hottest.value.toFixed(1)}\u00B0C` : "No temperature data"}
          </p>
        </div>
        <div className="rounded-3xl bg-slate-50 px-4 py-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Coolest</p>
          <p className="mt-2 text-xl font-semibold text-slate-900">{coolest?.place ?? "Unavailable"}</p>
          <p className="mt-1 text-sm text-slate-500">
            {coolest ? `${coolest.value.toFixed(1)}\u00B0C` : "No temperature data"}
          </p>
        </div>
      </div>

      {bars.length > 0 ? chartBars(bars, "amber") : null}

      <div className="mt-4 space-y-2">
        {warningMessages.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
            No free-text warning messages are included in the current weather feed.
          </div>
        ) : (
          warningMessages.slice(0, 3).map((message, index) => (
            <div key={`${message}-${index}`} className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900">
              {message}
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function ForecastPanel({ forecast }) {
  const sections = [
    { label: "Period", value: forecast?.forecastPeriod },
    { label: "Forecast", value: forecast?.forecastDesc },
    { label: "Outlook", value: forecast?.outlook },
  ].filter((item) => item.value);

  return (
    <section className="rounded-[30px] border border-violet-100 bg-[linear-gradient(180deg,rgba(245,243,255,0.95),rgba(255,255,255,0.98))] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">
            Local Forecast
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">
            Short-range weather brief
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Narrative forecast sections pulled directly from the HKO local forecast endpoint.
          </p>
        </div>
        <TimeBadge label="Last updated" value={forecast?.updateTime} tone="violet" />
      </div>

      {forecast?.generalSituation ? (
        <div className="mt-4 rounded-[24px] bg-[linear-gradient(135deg,rgba(124,58,237,0.10),rgba(255,255,255,0.96))] px-4 py-4 text-sm leading-6 text-slate-700">
          {forecast.generalSituation}
        </div>
      ) : null}

      <div className="mt-4 space-y-3">
        {sections.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
            Forecast text is not available right now.
          </div>
        ) : (
          sections.map((section) => (
            <article key={section.label} className="rounded-3xl bg-slate-50 px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                {section.label}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-700">{section.value}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

export default function WeatherDashboard() {
  const [data, setData] = useState({
    rainfall: null,
    warnings: null,
    current: null,
    forecast: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await fetchWeatherOverview();
        if (!active) {
          return;
        }

        setData({
          rainfall: response?.rainfall ?? null,
          warnings: response?.warnings ?? null,
          current: response?.current ?? null,
          forecast: response?.forecast ?? null,
        });
      } catch (caught) {
        if (!active) {
          return;
        }

        setError(caught?.message || "Unable to load weather dashboard.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    const timer = window.setInterval(load, 120000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="flex h-full flex-col gap-4 bg-[linear-gradient(180deg,rgba(248,250,252,0.88),rgba(241,245,249,0.96))] p-4">
      <div className="sticky top-0 z-10 -mx-4 -mt-4 border-b border-white/70 bg-white/78 px-4 py-4 backdrop-blur">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              FloodSense Console
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-slate-950">
              Weather intelligence panels
            </h1>
          </div>
          <div className="rounded-2xl bg-slate-950 px-4 py-3 text-right text-white shadow-lg">
            <p className="text-[11px] uppercase tracking-[0.18em] text-slate-300">Refresh cadence</p>
            <p className="mt-1 text-sm font-semibold">Every 2 minutes</p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <OverviewPanel rainfall={data.rainfall} current={data.current} warnings={data.warnings} />

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500 shadow-sm">
          Loading live weather dashboard...
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
            <DistrictPulsePanel rainfall={data.rainfall} />
            <RainfallPanel data={data.rainfall} loading={false} error="" />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <WarningsPanel data={data.warnings} loading={false} error="" />
            <CurrentConditionsPanel current={data.current} />
          </div>
          <ForecastPanel forecast={data.forecast} />
        </div>
      )}
    </div>
  );
}
