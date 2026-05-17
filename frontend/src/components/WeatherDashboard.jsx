import { useMemo, useState } from "react";
import districts from "../data/hksar_18_district_boundary.json";
import { normalizeRainfallResponse, rainfallStationCoords, toNumber } from "../data/rainfallStations";
import {
  featureContainsCoords,
  getFeatureDistrictName,
  normalizeDistrictName,
} from "../utils/districtMatching";

const TAB_OPTIONS = [
  { id: "rainfall", label: "Rainfall" },
  { id: "temperature", label: "Temperature" },
  { id: "alerts", label: "Alerts" },
];

const WARNING_META = {
  WFIREY: { label: "Fire Danger Yellow", tone: "amber" },
  WFIRER: { label: "Fire Danger Red", tone: "red" },
  WFNTSA: { label: "New Territories North", tone: "amber" },
  WRAINA: { label: "Amber Rainstorm", tone: "amber" },
  WRAINR: { label: "Red Rainstorm", tone: "red" },
  WRAINB: { label: "Black Rainstorm", tone: "violet" },
  WFLOOD: { label: "Flood Warning", tone: "red" },
  WL: { label: "Landslip Warning", tone: "orange" },
  TC1: { label: "Typhoon Signal No. 1", tone: "sky" },
  TC3: { label: "Typhoon Signal No. 3", tone: "sky" },
  TC8NE: { label: "Typhoon Signal No. 8 NE", tone: "fuchsia" },
  TC8NW: { label: "Typhoon Signal No. 8 NW", tone: "fuchsia" },
  TC8SE: { label: "Typhoon Signal No. 8 SE", tone: "fuchsia" },
  TC8SW: { label: "Typhoon Signal No. 8 SW", tone: "fuchsia" },
  TC9: { label: "Typhoon Signal No. 9", tone: "rose" },
  TC10: { label: "Typhoon Signal No. 10", tone: "rose" },
  WTMW: { label: "Tsunami Warning", tone: "red" },
};

const TONE_CLASSES = {
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  red: "border-red-200 bg-red-50 text-red-800",
  orange: "border-orange-200 bg-orange-50 text-orange-800",
  violet: "border-violet-200 bg-violet-50 text-violet-800",
  sky: "border-sky-200 bg-sky-50 text-sky-800",
  fuchsia: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800",
  rose: "border-rose-200 bg-rose-50 text-rose-800",
  slate: "border-slate-200 bg-slate-50 text-slate-700",
};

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

function buildDistrictOptions() {
  return (districts.features ?? [])
    .map((feature) => {
      const name = getFeatureDistrictName(feature);
      return {
        key: normalizeDistrictName(name),
        name,
        feature,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function normalizeWarnings(data) {
  return Object.entries(data ?? {})
    .filter(([, entry]) => entry && typeof entry === "object")
    .map(([code, entry]) => {
      const meta = WARNING_META[code] ?? {};
      return {
        code,
        name: entry.name || meta.label || code,
        actionCode: entry.actionCode || "ISSUE",
        issueTime: entry.issueTime || entry.updateTime || "",
        expireTime: entry.expireTime || "",
        tone: meta.tone || "slate",
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getSelectedDistrictBundle(options, selectedDistrict) {
  return (
    options.find((option) => option.key === selectedDistrict) ??
    options[0] ?? { key: "", name: "Unknown district", feature: null }
  );
}

function getDistrictStations(rainfall, districtFeature) {
  const normalized = normalizeRainfallResponse(rainfall);

  return normalized.stations.filter(
    (station) => station.coords && station.value !== null && featureContainsCoords(districtFeature, station.coords),
  );
}

function getDistrictTemperatures(current, districtFeature) {
  return (current?.temperature?.data ?? [])
    .map((entry) => {
      const coords = rainfallStationCoords[entry.place] ?? null;
      const value = toNumber(entry.value);
      return {
        place: entry.place,
        value,
        unit: entry.unit ?? "\u00B0C",
        coords,
      };
    })
    .filter(
      (entry) => entry.coords && entry.value !== null && featureContainsCoords(districtFeature, entry.coords),
    )
    .sort((a, b) => b.value - a.value);
}

function getDistrictAlerts(warnings, districtName, districtStations, districtTemperatures) {
  const activeWarnings = normalizeWarnings(warnings);
  const districtLabel = districtName.toLowerCase();
  const directMatches = activeWarnings.filter((warning) => warning.name.toLowerCase().includes(districtLabel));

  const inferred = [];
  const peakRainfall = districtStations[0]?.value ?? 0;
  if (peakRainfall >= 50) {
    inferred.push({
      code: "LOCAL-RAIN",
      name: "Heavy local rainfall detected",
      actionCode: "MONITOR",
      issueTime: "",
      expireTime: "",
      tone: "red",
    });
  } else if (peakRainfall >= 30) {
    inferred.push({
      code: "LOCAL-RAIN",
      name: "Elevated local rainfall detected",
      actionCode: "WATCH",
      issueTime: "",
      expireTime: "",
      tone: "amber",
    });
  }

  const hottest = districtTemperatures[0]?.value ?? null;
  if (hottest !== null && hottest >= 33) {
    inferred.push({
      code: "LOCAL-HEAT",
      name: "High temperature pocket in district",
      actionCode: "WATCH",
      issueTime: "",
      expireTime: "",
      tone: "orange",
    });
  }

  return {
    directMatches,
    activeWarnings,
    districtItems: [...directMatches, ...inferred],
  };
}

function MetricCard({ label, value, caption, dark = false }) {
  return (
    <div className={`rounded-[24px] px-4 py-4 shadow-sm ${dark ? "bg-slate-950 text-white" : "bg-white/90 text-slate-900"}`}>
      <p className={`text-xs uppercase tracking-[0.18em] ${dark ? "text-sky-200" : "text-slate-400"}`}>{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className={`mt-1 text-sm ${dark ? "text-sky-100" : "text-slate-500"}`}>{caption}</p>
    </div>
  );
}

function DistrictSummary({ districtName, rainfall, current, warnings, districtStations, districtTemperatures }) {
  const humidity = current?.humidity?.data?.[0];
  const rainfallPeak = districtStations[0]?.value ?? null;
  const avgDistrictTemp = districtTemperatures.length
    ? (districtTemperatures.reduce((sum, item) => sum + item.value, 0) / districtTemperatures.length).toFixed(1)
    : null;
  const activeWarnings = normalizeWarnings(warnings);

  return (
    <section className="overflow-hidden rounded-[32px] border border-sky-100 bg-[radial-gradient(circle_at_top_left,rgba(125,211,252,0.42),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.92),rgba(15,23,42,0.80)_30%,rgba(255,255,255,0.98)_30.5%,rgba(224,242,254,0.96))] p-5 shadow-[0_24px_60px_rgba(14,116,144,0.16)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">District Console</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-slate-950">{districtName}</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
            Pick a district from the list or click directly on the map to inspect rainfall, temperature, and alert signals for the same area.
          </p>
        </div>
        <div className="rounded-2xl bg-white/86 px-4 py-3 text-right shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Live sync</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">Map and panel linked</p>
          <p className="mt-1 text-[11px] text-slate-500">{formatTime(rainfall?.obsTime ?? current?.obsTime)}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-4">
        <MetricCard
          label="Peak Rainfall"
          value={rainfallPeak !== null ? `${rainfallPeak.toFixed(1)} mm` : "N/A"}
          caption={districtStations[0]?.name ?? "No mapped district station"}
          dark
        />
        <MetricCard
          label="Temperature"
          value={avgDistrictTemp !== null ? `${avgDistrictTemp}\u00B0C` : "N/A"}
          caption={districtTemperatures.length ? `${districtTemperatures.length} mapped stations` : "No local temperature station"}
        />
        <MetricCard
          label="Humidity"
          value={humidity?.value ? `${humidity.value}${humidity.unit ?? ""}` : "N/A"}
          caption="Territory observation"
        />
        <MetricCard
          label="Active Alerts"
          value={`${activeWarnings.length}`}
          caption="Official HKO warning signals"
        />
      </div>
    </section>
  );
}

function PanelTabs({ activeTab, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {TAB_OPTIONS.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${active
                ? "bg-slate-950 text-white shadow-lg"
                : "bg-white text-slate-600 shadow-sm hover:bg-slate-100 hover:text-slate-900"
              }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function RainfallDistrictPanel({ districtName, stations, observedAt }) {
  const peak = stations[0]?.value ?? 0;

  return (
    <section className="rounded-[30px] border border-cyan-100 bg-[linear-gradient(180deg,rgba(236,254,255,0.98),rgba(255,255,255,0.98))] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-700">Rainfall</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">{districtName} stations</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Mapped rainfall observations inside the selected district for the past hour.</p>
        </div>
        <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-700">
          {formatTime(observedAt)}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MetricCard
          label="Stations"
          value={`${stations.length}`}
          caption="Mapped to district"
          dark
        />
        <MetricCard
          label="Peak"
          value={peak ? `${peak.toFixed(1)} mm` : "0 mm"}
          caption={stations[0]?.name ?? "No district rainfall station"}
        />
        <MetricCard
          label="Average"
          value={
            stations.length
              ? `${(stations.reduce((sum, station) => sum + station.value, 0) / stations.length).toFixed(1)} mm`
              : "0 mm"
          }
          caption="Across district stations"
        />
      </div>

      <div className="mt-4 space-y-3">
        {stations.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-4 text-sm text-slate-500">
            No mapped rainfall stations are available inside this district right now.
          </div>
        ) : (
          stations.map((station) => (
            <article key={station.id} className="rounded-3xl bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{station.name}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {station.temperature !== null ? `${station.temperature}\u00B0C nearby temperature` : "Rainfall station"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-base font-semibold text-slate-900">{station.displayValue} mm</p>
                  <p className="text-xs text-slate-500">past hour</p>
                </div>
              </div>
              <div className="mt-3 h-3 rounded-full bg-slate-100">
                <div
                  className="h-3 rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-blue-300"
                  style={{ width: `${Math.max((station.value / Math.max(peak, 1)) * 100, 8)}%` }}
                />
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function TemperatureDistrictPanel({ districtName, temperatures, current }) {
  const hottest = temperatures[0] ?? null;
  const coolest = temperatures[temperatures.length - 1] ?? null;

  return (
    <section className="rounded-[30px] border border-amber-100 bg-[linear-gradient(180deg,rgba(255,251,235,0.96),rgba(255,255,255,0.98))] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">Temperature</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">{districtName} temperature readout</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Local station temperatures found within the selected district, plus current feed messages.</p>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          {formatTime(current?.obsTime)}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <MetricCard
          label="Hottest"
          value={hottest ? `${hottest.value.toFixed(1)}\u00B0C` : "N/A"}
          caption={hottest?.place ?? "No mapped district station"}
          dark
        />
        <MetricCard
          label="Coolest"
          value={coolest ? `${coolest.value.toFixed(1)}\u00B0C` : "N/A"}
          caption={coolest?.place ?? "No mapped district station"}
        />
      </div>

      <div className="mt-4 space-y-3">
        {temperatures.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-4 text-sm text-slate-500">
            No mapped temperature stations are currently available inside this district.
          </div>
        ) : (
          temperatures.map((station) => (
            <article key={station.place} className="rounded-3xl bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{station.place}</p>
                  <p className="mt-1 text-xs text-slate-500">District temperature station</p>
                </div>
                <p className="text-base font-semibold text-slate-900">{station.value.toFixed(1)}\u00B0C</p>
              </div>
            </article>
          ))
        )}

        {(current?.warningMessage ?? []).slice(0, 2).map((message, index) => (
          <div key={`${message}-${index}`} className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900">
            {message}
          </div>
        ))}
      </div>
    </section>
  );
}

function AlertsDistrictPanel({ districtName, alerts, rainfallObservedAt }) {
  return (
    <section className="rounded-[30px] border border-rose-100 bg-[linear-gradient(180deg,rgba(255,241,242,0.92),rgba(255,255,255,0.98))] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-700">Alerts</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">{districtName} alert context</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Official HKO warnings stay visible here, alongside district-level rain or heat triggers inferred from the selected area.</p>
        </div>
        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
          {formatTime(rainfallObservedAt)}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <MetricCard
          label="District Signals"
          value={`${alerts.districtItems.length}`}
          caption="Direct or inferred for this district"
          dark
        />
        <MetricCard
          label="Territory Alerts"
          value={`${alerts.activeWarnings.length}`}
          caption="All current official warnings"
        />
      </div>

      <div className="mt-4 space-y-3">
        {alerts.districtItems.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-800">
            No district-specific alert trigger is detected right now. Official territory-wide warnings are still listed below.
          </div>
        ) : (
          alerts.districtItems.map((warning) => (
            <article
              key={`${warning.code}-${warning.name}`}
              className={`rounded-2xl border px-3 py-3 shadow-sm ${TONE_CLASSES[warning.tone] ?? TONE_CLASSES.slate}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{warning.name}</p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-[0.16em] opacity-80">{warning.actionCode}</p>
                </div>
                <span className="rounded-full bg-white/85 px-2 py-1 text-[11px] font-bold tracking-[0.16em]">{warning.code}</span>
              </div>
              {warning.issueTime ? <p className="mt-2 text-xs">Issued {formatTime(warning.issueTime)}</p> : null}
            </article>
          ))
        )}

        <div className="rounded-3xl bg-white px-4 py-4 shadow-sm">
          <p className="text-sm font-semibold text-slate-900">Official active warnings</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {alerts.activeWarnings.length === 0 ? (
              <p className="text-sm text-slate-500">No active HKO warnings.</p>
            ) : (
              alerts.activeWarnings.map((warning) => (
                <span
                  key={warning.code}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${TONE_CLASSES[warning.tone] ?? TONE_CLASSES.slate}`}
                >
                  {warning.code} · {warning.name}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function WeatherDashboard({
  data,
  loading,
  error,
  selectedDistrict,
  onDistrictSelect,
}) {
  const [activeTab, setActiveTab] = useState("rainfall");

  const districtOptions = useMemo(() => buildDistrictOptions(), []);
  const selectedBundle = useMemo(
    () => getSelectedDistrictBundle(districtOptions, selectedDistrict),
    [districtOptions, selectedDistrict],
  );
  const districtStations = useMemo(
    () => getDistrictStations(data?.rainfall, selectedBundle.feature),
    [data?.rainfall, selectedBundle.feature],
  );
  const districtTemperatures = useMemo(
    () => getDistrictTemperatures(data?.current, selectedBundle.feature),
    [data?.current, selectedBundle.feature],
  );
  const districtAlerts = useMemo(
    () =>
      getDistrictAlerts(
        data?.warnings,
        selectedBundle.name,
        districtStations,
        districtTemperatures,
      ),
    [data?.warnings, selectedBundle.name, districtStations, districtTemperatures],
  );

  return (
    <div className="flex h-full flex-col gap-4 bg-[linear-gradient(180deg,rgba(248,250,252,0.88),rgba(241,245,249,0.96))] p-4">
      <div className="sticky top-0 z-10 -mx-4 -mt-4 border-b border-white/70 bg-white/82 px-4 py-4 backdrop-blur">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">FloodSense Console</p>
              <h1 className="mt-1 font-display text-2xl font-semibold text-slate-950">District weather panels</h1>
            </div>
            <div className="rounded-2xl bg-slate-950 px-4 py-3 text-right text-white shadow-lg">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-300">Refresh cadence</p>
              <p className="mt-1 text-sm font-semibold">Every 5 minutes</p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
            <label className="rounded-[24px] border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Selected district</p>
              <select
                value={selectedBundle.key}
                onChange={(event) => onDistrictSelect(event.target.value)}
                className="mt-2 w-full border-none bg-transparent p-0 text-base font-semibold text-slate-950 outline-none"
              >
                {districtOptions.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
            <PanelTabs activeTab={activeTab} onChange={setActiveTab} />
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <DistrictSummary
        districtName={selectedBundle.name}
        rainfall={data?.rainfall}
        current={data?.current}
        warnings={data?.warnings}
        districtStations={districtStations}
        districtTemperatures={districtTemperatures}
      />

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500 shadow-sm">
          Loading live district weather dashboard...
        </div>
      ) : null}

      {!loading && activeTab === "rainfall" ? (
        <RainfallDistrictPanel
          districtName={selectedBundle.name}
          stations={districtStations}
          observedAt={data?.rainfall?.obsTime ?? data?.rainfall?.weatherUpdateTime}
        />
      ) : null}

      {!loading && activeTab === "temperature" ? (
        <TemperatureDistrictPanel
          districtName={selectedBundle.name}
          temperatures={districtTemperatures}
          current={data?.current}
        />
      ) : null}

      {!loading && activeTab === "alerts" ? (
        <AlertsDistrictPanel
          districtName={selectedBundle.name}
          alerts={districtAlerts}
          rainfallObservedAt={data?.rainfall?.obsTime ?? data?.rainfall?.weatherUpdateTime}
        />
      ) : null}
    </div>
  );
}
