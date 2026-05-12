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

const toneClasses = {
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
    return "Time not provided";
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

export default function WarningsPanel({ data, error, loading }) {
  const activeWarnings = normalizeWarnings(data);
  const latestIssued = activeWarnings
    .map((warning) => warning.issueTime)
    .filter(Boolean)
    .sort()
    .at(-1);

  return (
    <section className="flex min-h-[260px] flex-1 flex-col rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-700">
            Active Weather Warnings
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold text-slate-950">
            Official HKO alerts
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Live warning signals for rainstorm, flood, landslip, and tropical cyclone risks.
          </p>
        </div>
        <div
          className={`rounded-2xl px-3 py-2 text-right text-xs font-semibold ${
            activeWarnings.length > 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          <p>{activeWarnings.length > 0 ? `${activeWarnings.length} active` : "No active alerts"}</p>
          <p className="mt-1 text-[11px] font-medium opacity-80">
            Last updated: {formatTime(latestIssued)}
          </p>
        </div>
      </div>

      {loading ? <p className="mt-4 text-sm text-slate-400">Loading warning status...</p> : null}
      {error ? (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {activeWarnings.length === 0 && !loading && !error ? (
          <div className="w-full rounded-3xl border border-dashed border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-800">
            No active weather warnings are currently returned by the Hong Kong Observatory.
          </div>
        ) : null}

        {activeWarnings.map((warning) => (
          <div
            key={warning.code}
            className={`rounded-2xl border px-3 py-3 shadow-sm ${toneClasses[warning.tone] ?? toneClasses.slate}`}
          >
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold tracking-[0.16em]">
                {warning.code}
              </span>
              <p className="text-sm font-semibold">{warning.name}</p>
            </div>
            <p className="mt-2 text-xs font-medium uppercase tracking-[0.15em] opacity-80">
              {warning.actionCode}
            </p>
            <p className="mt-2 text-xs">Issued {formatTime(warning.issueTime)}</p>
            {warning.expireTime ? <p className="mt-1 text-xs">Expires {formatTime(warning.expireTime)}</p> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
