import { useEffect, useMemo, useState } from "react";
import { fetchForecast } from "../api/weather";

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

function buildForecastSections(forecast) {
  return [
    { label: "General situation", value: forecast?.generalSituation },
    { label: "Forecast period", value: forecast?.forecastPeriod },
    { label: "Short-range weather brief", value: forecast?.forecastDesc },
    { label: "Outlook", value: forecast?.outlook },
  ].filter((section) => section.value);
}

export default function LiveFeed() {
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      setError("");

      try {
        const response = await fetchForecast();
        if (!active) {
          return;
        }

        setForecast(response ?? null);
      } catch (caught) {
        if (!active) {
          return;
        }

        setError(caught?.message || "Unable to load local forecast.");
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

  const sections = useMemo(() => buildForecastSections(forecast), [forecast]);

  return (
    <div className="absolute left-5 top-5 z-[500] w-[min(420px,calc(100%-2.5rem))] rounded-3xl border border-violet-200/80 bg-white/88 shadow-panel backdrop-blur">
      <div className="flex items-start justify-between gap-4 border-b border-violet-100 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">
            Local Forecast
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Scrollable short-range weather brief from the HKO forecast feed.
          </p>
        </div>
        <div className="rounded-2xl bg-violet-50 px-3 py-2 text-right text-xs font-semibold text-violet-700 shadow-sm">
          <p>Updated</p>
          <p className="mt-1 text-[11px] font-medium opacity-80">
            {formatTime(forecast?.updateTime)}
          </p>
        </div>
      </div>

      <div className="max-h-[24rem] overflow-y-auto px-3 py-3">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
            Loading local forecast...
          </div>
        ) : null}

        {!loading && error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-5 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {!loading && !error && sections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
            Forecast text is not available right now.
          </div>
        ) : null}

        {!loading && !error && sections.length > 0 ? (
          <div className="space-y-3">
            {sections.map((section) => (
              <article
                key={section.label}
                className="rounded-2xl border border-violet-100 bg-[linear-gradient(180deg,rgba(245,243,255,0.92),rgba(255,255,255,0.98))] px-4 py-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-700">
                  {section.label}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-700">{section.value}</p>
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
