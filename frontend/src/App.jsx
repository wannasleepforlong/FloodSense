import { useEffect, useState } from "react";
import { fetchWeatherOverview } from "./api/weather";
import Map from "./components/Map";
import LiveFeed from "./components/LiveFeed";
import WeatherDashboard from "./components/WeatherDashboard";
import districts from "./data/hksar_18_district_boundary.json";
import { getFeatureDistrictName, normalizeDistrictName } from "./utils/districtMatching";

export default function App() {
  const [mapView, setMapView] = useState("2d");
  const [weatherData, setWeatherData] = useState({
    rainfall: null,
    warnings: null,
    current: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState(() => {
    const firstFeature = districts.features?.[0];
    return firstFeature ? normalizeDistrictName(getFeatureDistrictName(firstFeature)) : "";
  });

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

        setWeatherData({
          rainfall: response?.rainfall ?? null,
          warnings: response?.warnings ?? null,
          current: response?.current ?? null,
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
    <div className="h-screen overflow-hidden bg-[radial-gradient(circle_at_top,#e0f2fe_0%,#f8fafc_38%,#e2e8f0_100%)] text-slate-900">
      <div className="mx-auto flex h-full max-w-[1680px] flex-col lg:flex-row">
        <section className="relative flex-1 overflow-hidden lg:min-h-0 lg:h-screen">
          {/* <div className="absolute inset-x-5 top-5 z-[500] rounded-3xl border border-white/60 bg-white/80 p-4 shadow-panel backdrop-blur">
            <p className="font-display text-xl font-semibold tracking-tight text-slate-900">
              FloodSense HK
            </p>
            <p className="mt-1 max-w-xl text-sm text-slate-600">
              Prototype flood intelligence workspace combining district risk overlays,
              AI scenario assessment, and structured event extraction.
            </p>
          </div> */}
          <LiveFeed />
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
          <Map
            eventPins={[]}
            rainfall={weatherData.rainfall}
            selectedDistrict={selectedDistrict}
            onDistrictSelect={setSelectedDistrict}
            viewMode={mapView}
          />
        </section>

        <aside className="flex w-full flex-col overflow-hidden border-t border-slate-200/80 bg-white/75 backdrop-blur lg:h-screen lg:w-[620px] lg:border-l lg:border-t-0">
          <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <WeatherDashboard
              data={weatherData}
              loading={loading}
              error={error}
              selectedDistrict={selectedDistrict}
              onDistrictSelect={setSelectedDistrict}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
