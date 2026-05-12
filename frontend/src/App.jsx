import { useState } from "react";
import Map from "./components/Map";
import ChatPanel from "./components/ChatPanel";
import ExtractorPanel from "./components/ExtractorPanel";
import LiveFeed from "./components/LiveFeed";
import { extractionBatches } from "./data/liveFeed";

const tabs = [
  { id: "chat", label: "Risk Assessment" },
  { id: "extractor", label: "Social Extractor" },
];

export default function App() {
  const [tab, setTab] = useState("chat");
  const [eventPins, setEventPins] = useState([]);
  const [mapView, setMapView] = useState("2d");

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#e0f2fe_0%,#f8fafc_38%,#e2e8f0_100%)] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col lg:flex-row">
        <section className="relative min-h-[52vh] flex-1 overflow-hidden lg:min-h-screen">
          {/* <div className="absolute inset-x-5 top-5 z-[500] rounded-3xl border border-white/60 bg-white/80 p-4 shadow-panel backdrop-blur">
            <p className="font-display text-xl font-semibold tracking-tight text-slate-900">
              FloodSense HK
            </p>
            <p className="mt-1 max-w-xl text-sm text-slate-600">
              Prototype flood intelligence workspace combining district risk overlays,
              AI scenario assessment, and structured event extraction.
            </p>
          </div> */}
          <LiveFeed batches={extractionBatches} />
          <div className="absolute right-5 top-5 z-[550]">
            <div className="flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/88 p-1 shadow-panel backdrop-blur">
              {[
                { id: "2d", label: "2D" },
                { id: "3d", label: "3D" },
              ].map((mode) => {
                const active = mapView === mode.id;

                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setMapView(mode.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] transition ${
                      active
                        ? "bg-slate-900 text-white shadow-sm"
                        : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                    aria-pressed={active}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>
          <Map eventPins={eventPins} viewMode={mapView} />
        </section>

        <aside className="flex w-full flex-col border-t border-slate-200/80 bg-white/75 backdrop-blur lg:w-[430px] lg:border-l lg:border-t-0">
          <div className="border-b border-slate-200 px-4 pt-4">
            <div className="grid grid-cols-2 gap-2">
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`rounded-2xl px-4 py-3 text-sm font-medium transition ${active
                        ? "bg-sky-600 text-white shadow-lg shadow-sky-600/25"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-h-[48vh] flex-1 overflow-y-auto">
            {tab === "chat" ? <ChatPanel /> : <ExtractorPanel onEventsExtracted={setEventPins} />}
          </div>
        </aside>
      </div>
    </div>
  );
}
