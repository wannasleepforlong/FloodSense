const levelStyles = {
  High: {
    accent: "border-red-500",
    background: "bg-red-50",
    badge: "bg-red-100 text-red-700",
  },
  Medium: {
    accent: "border-orange-500",
    background: "bg-orange-50",
    badge: "bg-orange-100 text-orange-700",
  },
  Low: {
    accent: "border-yellow-500",
    background: "bg-yellow-50",
    badge: "bg-yellow-100 text-yellow-700",
  },
};

export default function RiskCard({ data }) {
  const styles = levelStyles[data.riskLevel] ?? {
    accent: "border-slate-400",
    background: "bg-slate-50",
    badge: "bg-slate-200 text-slate-700",
  };

  return (
    <article className={`rounded-3xl border border-slate-200 p-4 ${styles.background}`}>
      <div className={`border-l-4 pl-4 ${styles.accent}`}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-base font-semibold text-slate-900">
            Risk: {data.riskLevel}
          </p>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles.badge}`}>
            {data.affectedAreas?.length ?? 0} areas
          </span>
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-600">{data.reasoning}</p>
        <p className="mt-3 text-sm font-medium text-slate-800">
          Areas: {data.affectedAreas?.join(", ") || "Not specified"}
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {(data.recommendedActions ?? []).map((action, index) => (
            <li key={`${action}-${index}`}>{action}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}
