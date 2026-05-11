import { useState } from "react";
import { assessFloodRisk } from "../api/chat";
import RiskCard from "./RiskCard";

const starterPrompts = [
  "Black rain over Eastern District for the next 3 hours.",
  "How exposed is Wan Chai during a high tide and intense thunderstorm?",
  "Which actions should residents in Southern District take tonight?",
];

export default function ChatPanel() {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function formatError(caught) {
    if (!caught) {
      return "Unknown error";
    }

    if (caught.details) {
      return caught.message;
    }

    return caught.message || "Unable to complete the assessment right now.";
  }

  async function handleSubmit(message = input) {
    const userMsg = message.trim();
    if (!userMsg || loading) {
      return;
    }

    setInput("");
    setError("");
    setLoading(true);

    try {
      const requestHistory = history.map((entry) => ({
        role: entry.role,
        content:
          entry.role === "assistant" ? JSON.stringify(entry.data) : entry.content,
      }));

      const result = await assessFloodRisk(userMsg, requestHistory);

      setHistory((prev) => [
        ...prev,
        { role: "user", content: userMsg },
        { role: "assistant", data: result },
      ]);
    } catch (caught) {
      setError(formatError(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900">FloodSense AI</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Ask for a district-level flood scenario and get structured guidance back.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {starterPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => handleSubmit(prompt)}
            className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-left text-xs font-medium text-sky-700 transition hover:border-sky-300 hover:bg-sky-100"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto rounded-3xl bg-slate-50/80 p-3">
        {history.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-4 text-sm text-slate-500">
            No assessments yet. Try a rainfall scenario for Eastern, Wan Chai, or Southern District.
          </div>
        )}

        {history.map((msg, index) => {
          if (msg.role === "user") {
            return (
              <p key={`user-${index}`} className="text-right text-sm text-slate-500">
                {msg.content}
              </p>
            );
          }

          return <RiskCard key={`assistant-${index}`} data={msg.data} />;
        })}

        {loading && (
          <p className="text-sm text-slate-400 animate-pulse">Analysing current scenario...</p>
        )}

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <p className="font-semibold">Request failed</p>
            <pre className="mt-2 whitespace-pre-wrap font-body text-xs leading-5 text-red-700">
              {error}
            </pre>
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex gap-2">
          <input
            className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-sky-400"
            placeholder="e.g. Black rain in Eastern District, next 3 hours?"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleSubmit();
              }
            }}
          />
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={loading}
            className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            Ask
          </button>
        </div>
      </div>
    </div>
  );
}
