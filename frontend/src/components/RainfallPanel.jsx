import { normalizeRainfallResponse } from "../data/rainfallStations";

function barWidth(value, maxValue) {
  if (!maxValue || value === null) {
    return "0%";
  }

  return `${Math.max((value / maxValue) * 100, value > 0 ? 6 : 0)}%`;
}

function barColor(value) {
  if (value >= 70) {
    return "from-red-700 to-red-500";
  }
  if (value >= 50) {
    return "from-red-600 to-orange-500";
  }
  if (value >= 30) {
    return "from-orange-500 to-amber-400";
  }
  if (value >= 10) {
    return "from-amber-400 to-yellow-300";
  }
  return "from-sky-500 to-cyan-300";
}

export default function RainfallPanel({ data, error, loading }) {
  const normalized = normalizeRainfallResponse(data);
  const maxValue = normalized.topStations[0]?.value ?? 0;

  return (
    <section className="flex min-h-[320px] flex-1 flex-col rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
            Rainfall Radar
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">
            Past hour by station
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Bubble markers on the map and a ranked station list from the Hong Kong Observatory.
          </p>
        </div>
        <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
          Last observed: {normalized.obsTimeLabel}
        </span>
      </div>

      <div className="mt-4 rounded-3xl bg-slate-50 p-3">
        <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <div className="rounded-2xl bg-white px-3 py-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Stations</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{normalized.stations.length}</p>
          </div>
          <div className="rounded-2xl bg-white px-3 py-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Mapped</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{normalized.mappedCount}</p>
          </div>
          <div className="rounded-2xl bg-white px-3 py-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Peak</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {maxValue ? `${maxValue} mm` : "0 mm"}
            </p>
          </div>
          <div className="rounded-2xl bg-white px-3 py-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Avg Temp</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {normalized.averageTemperature ? `${normalized.averageTemperature}\u00B0C` : "N/A"}
            </p>
          </div>
        </div>
      </div>

      {loading ? <p className="mt-4 text-sm text-slate-400">Loading rainfall observations...</p> : null}
      {error ? (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
        {!loading && !error && normalized.topStations.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-4 text-sm text-slate-500">
            No rainfall station readings are available right now.
          </div>
        ) : null}

        {normalized.topStations.map((station) => (
          <article key={station.id} className="rounded-3xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{station.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {station.coords ? "Shown on map" : "List only"}
                  {station.temperature !== null ? ` | ${station.temperature}\u00B0C` : ""}
                </p>
              </div>
              <p className="text-sm font-semibold text-slate-700">{station.displayValue} mm</p>
            </div>
            <div className="mt-3 h-3 rounded-full bg-slate-100">
              <div
                className={`h-3 rounded-full bg-gradient-to-r ${barColor(station.value ?? 0)}`}
                style={{ width: barWidth(station.value, maxValue) }}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
