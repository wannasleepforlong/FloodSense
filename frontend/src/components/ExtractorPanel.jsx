import { useState } from "react";
import { extractFloodEvents } from "../api/extractor";
import { resolveLocation } from "../data/locationLookup";

const SAMPLE_POSTS = `Heavy flooding near Chai Wan MTR exit. Water is almost knee-deep.
Cars are stuck near Tai Po Market. The road seems blocked.
Water is entering the basement car park in Heng Fa Chuen.`;

function severityStyles(severity) {
  if (severity === "high") {
    return "bg-red-100 text-red-700";
  }
  if (severity === "medium") {
    return "bg-orange-100 text-orange-700";
  }
  return "bg-yellow-100 text-yellow-700";
}

export default function ExtractorPanel({ onEventsExtracted }) {
  const [posts, setPosts] = useState(SAMPLE_POSTS);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function formatError(caught) {
    if (!caught) {
      return "Unknown error";
    }

    if (caught.details) {
      return caught.message;
    }

    return caught.message || "Unable to extract flood events right now.";
  }

  async function handleExtract() {
    setLoading(true);
    setError("");

    try {
      const raw = await extractFloodEvents(posts);
      const enriched = raw.map((event) => ({
        ...event,
        coords: resolveLocation(event.location),
      }));

      setEvents(enriched);
      onEventsExtracted(enriched);
    } catch (caught) {
      setError(formatError(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900">
          Social Media Extractor
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Paste posts, extract likely flood incidents, and place resolved events onto the map.
        </p>
      </div>

      <textarea
        className="min-h-40 resize-y rounded-3xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-teal-400"
        value={posts}
        onChange={(event) => setPosts(event.target.value)}
        placeholder="Paste social media posts here..."
      />

      <button
        type="button"
        onClick={handleExtract}
        disabled={loading}
        className="rounded-2xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {loading ? "Extracting..." : "Extract flood events"}
      </button>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <p className="font-semibold">Request failed</p>
          <pre className="mt-2 whitespace-pre-wrap font-body text-xs leading-5 text-red-700">
            {error}
          </pre>
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto rounded-3xl bg-slate-50/80 p-3">
        {events.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-4 text-sm text-slate-500">
            No extracted events yet. Use the sample text or paste incident reports from social posts.
          </div>
        )}

        {events.map((event, index) => (
          <article key={`${event.location}-${index}`} className="rounded-3xl border border-slate-200 bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">{event.location}</p>
                <p className="mt-1 text-slate-500">{event.event_type}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${severityStyles(event.severity)}`}>
                {event.severity}
              </span>
            </div>

            <p className="mt-3 text-slate-700">{(event.impact ?? []).join(" · ")}</p>
            <p className="mt-2 font-medium text-teal-700">{event.recommended_action}</p>
            <p className="mt-2 text-xs text-slate-400">
              Confidence: {Math.round((event.confidence ?? 0) * 100)}%
            </p>
            {!event.coords && (
              <p className="mt-2 text-xs text-red-500">Location not mapped in the lookup table.</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
