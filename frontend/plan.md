floodsense-hk/
├── src/
│   ├── components/
│   │   ├── Map.jsx           ← Leaflet map + district polygons
│   │   ├── ChatPanel.jsx     ← GPT-4o chat sidebar
│   │   ├── ExtractorPanel.jsx← Social media extractor (Phase 2)
│   │   ├── RiskCard.jsx      ← Renders structured risk output
│   │   └── EventPin.jsx      ← Map marker popup
│   ├── api/
│   │   ├── chat.js           ← OpenAI chat endpoint wrapper
│   │   └── extractor.js      ← OpenAI structured extraction wrapper
│   ├── data/
│   │   ├── districts.geojson ← HK 18 district polygons
│   │   ├── mockRisk.js       ← Hardcoded red/orange/yellow zones
│   │   └── locationLookup.js ← "Chai Wan MTR" → {lat, lng}
│   ├── App.jsx
│   └── main.jsx
├── .env                      ← OPENAI_API_KEY
└── vite.config.js

Phase 1 — Technical Plan
Step 1: Bootstrap the project
bashnpm create vite@latest floodsense-hk -- --template react
cd floodsense-hk
npm install leaflet react-leaflet openai tailwindcss
npx tailwindcss init -p
Add your key to .env:
VITE_OPENAI_API_KEY=sk-...

Step 2: Get the GeoJSON
Download HK district boundaries free from the HK Open Data portal:
https://geodata.gov.hk/gs/downloadFile?name=18districts_latlong.zip
Put the extracted .geojson file at src/data/districts.geojson.

Step 3: Mock risk data
js// src/data/mockRisk.js
export const mockRisk = {
  "Eastern":     { level: "high",   color: "#ef4444" },
  "Wan Chai":    { level: "medium", color: "#f97316" },
  "Southern":    { level: "low",    color: "#eab308" },
};

Step 4: Map component
jsx// src/components/Map.jsx
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import districts from "../data/districts.geojson";
import { mockRisk } from "../data/mockRisk";

function styleDistrict(feature) {
  const name = feature.properties.ENAME; // field name in HK GeoJSON
  const risk = mockRisk[name];
  return {
    fillColor: risk?.color ?? "#94a3b8",
    fillOpacity: risk ? 0.55 : 0.1,
    color: "#1e293b",
    weight: 1,
  };
}

function onEachDistrict(feature, layer) {
  const name = feature.properties.ENAME;
  const risk = mockRisk[name];
  layer.bindPopup(`
    <b>${name}</b><br/>
    Risk: ${risk?.level ?? "none"}
  `);
}

export default function Map({ eventPins = [] }) {
  return (
    <MapContainer center={[22.35, 114.15]} zoom={11} style={{ height: "100%", width: "100%" }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <GeoJSON data={districts} style={styleDistrict} onEachFeature={onEachDistrict} />
      {eventPins.map((pin, i) => (
        <EventPin key={i} pin={pin} />
      ))}
    </MapContainer>
  );
}

Step 5: OpenAI chat wrapper
js// src/api/chat.js
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: import.meta.env.VITE_OPENAI_API_KEY,
  dangerouslyAllowBrowser: true, // fine for prototype; move to backend for prod
});

const SYSTEM_PROMPT = `
You are FloodSense HK, an AI flood risk assistant for Hong Kong.
When given a location and rainfall scenario, respond with a JSON object in this exact shape:
{
  "riskLevel": "High" | "Medium" | "Low",
  "affectedAreas": ["area1", "area2"],
  "reasoning": "brief explanation",
  "recommendedActions": ["action1", "action2", "action3"]
}
Base your reasoning on Hong Kong geography, drainage patterns, low-lying areas, and historical flood data.
`;

export async function assessFloodRisk(userMessage, history = []) {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history,
    { role: "user", content: userMessage },
  ];

  const response = await client.chat.completions.create({
    model: "gpt-4o",
    messages,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0].message.content;
  return JSON.parse(content);
}

Step 6: Chat panel
jsx// src/components/ChatPanel.jsx
import { useState } from "react";
import { assessFloodRisk } from "../api/chat";
import RiskCard from "./RiskCard";

export default function ChatPanel() {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!input.trim()) return;
    const userMsg = input;
    setInput("");
    setLoading(true);
    try {
      const result = await assessFloodRisk(userMsg, history);
      setHistory(prev => [
        ...prev,
        { role: "user", content: userMsg },
        { role: "assistant", content: JSON.stringify(result) },
      ]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full p-4 gap-3">
      <h2 className="font-semibold text-lg">FloodSense AI</h2>

      <div className="flex-1 overflow-y-auto flex flex-col gap-3">
        {history.map((msg, i) => {
          if (msg.role === "user") return (
            <p key={i} className="text-sm text-right text-slate-500">{msg.content}</p>
          );
          const data = JSON.parse(msg.content);
          return <RiskCard key={i} data={data} />;
        })}
        {loading && <p className="text-sm text-slate-400 animate-pulse">Analysing…</p>}
      </div>

      <div className="flex gap-2">
        <input
          className="flex-1 border rounded px-3 py-2 text-sm"
          placeholder="e.g. Black rain in Eastern District, next 3 hours?"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleSubmit()}
        />
        <button
          onClick={handleSubmit}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm"
        >
          Ask
        </button>
      </div>
    </div>
  );
}

Step 7: RiskCard component
jsx// src/components/RiskCard.jsx
const levelColor = { High: "red", Medium: "orange", Low: "yellow" };

export default function RiskCard({ data }) {
  const color = levelColor[data.riskLevel] ?? "gray";
  return (
    <div className={`border-l-4 border-${color}-500 bg-${color}-50 rounded p-3 text-sm`}>
      <p className="font-semibold">Risk: {data.riskLevel}</p>
      <p className="text-slate-600 mt-1">{data.reasoning}</p>
      <p className="font-medium mt-2">Areas: {data.affectedAreas.join(", ")}</p>
      <ul className="mt-2 list-disc list-inside text-slate-700">
        {data.recommendedActions.map((a, i) => <li key={i}>{a}</li>)}
      </ul>
    </div>
  );
}

Step 8: Wire it all in App.jsx
jsx// src/App.jsx
import Map from "./components/Map";
import ChatPanel from "./components/ChatPanel";

export default function App() {
  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <div style={{ flex: 1 }}>
        <Map />
      </div>
      <div style={{ width: 400, borderLeft: "1px solid #e2e8f0", overflowY: "auto" }}>
        <ChatPanel />
      </div>
    </div>
  );
}

Phase 2 — Social Media Extractor
Step 1: Extractor API wrapper
js// src/api/extractor.js
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: import.meta.env.VITE_OPENAI_API_KEY,
  dangerouslyAllowBrowser: true,
});

const EXTRACTOR_PROMPT = `
You are a flood event extractor for Hong Kong.
Given one or more social media posts, extract each flood event mentioned.
Return a JSON array. Each item must have:
{
  "event_type": "urban_flooding" | "road_blockage" | "basement_flooding" | "pedestrian_disruption",
  "location": "exact HK place name mentioned",
  "severity": "high" | "medium" | "low",
  "impact": ["impact1", "impact2"],
  "confidence": 0.0–1.0,
  "recommended_action": "one actionable instruction"
}
If no flood events are found, return an empty array [].
`;

export async function extractFloodEvents(posts) {
  const response = await client.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: EXTRACTOR_PROMPT },
      { role: "user", content: posts },
    ],
    response_format: { type: "json_object" },
  });

  const content = response.choices[0].message.content;
  const parsed = JSON.parse(content);
  // GPT wraps arrays; handle both {events:[]} and [] shapes
  return Array.isArray(parsed) ? parsed : parsed.events ?? [];
}

Step 2: Location lookup table
js// src/data/locationLookup.js
export const locationLookup = {
  "Chai Wan MTR":       { lat: 22.2647, lng: 114.2373 },
  "Chai Wan":           { lat: 22.2647, lng: 114.2373 },
  "Heng Fa Chuen":      { lat: 22.2735, lng: 114.2407 },
  "Shau Kei Wan":       { lat: 22.2793, lng: 114.2285 },
  "Kwun Tong":          { lat: 22.3130, lng: 114.2260 },
  "Tai Po Market":      { lat: 22.4510, lng: 114.1640 },
  "Mong Kok":           { lat: 22.3182, lng: 114.1698 },
  "Causeway Bay":       { lat: 22.2806, lng: 114.1841 },
  "Wan Chai":           { lat: 22.2769, lng: 114.1730 },
  "Tsim Sha Tsui":      { lat: 22.2988, lng: 114.1722 },
};

export function resolveLocation(locationStr) {
  for (const [key, coords] of Object.entries(locationLookup)) {
    if (locationStr.toLowerCase().includes(key.toLowerCase())) return coords;
  }
  return null; // unresolved
}

Step 3: Extractor panel component
jsx// src/components/ExtractorPanel.jsx
import { useState } from "react";
import { extractFloodEvents } from "../api/extractor";
import { resolveLocation } from "../data/locationLookup";

const SAMPLE_POSTS = `Heavy flooding near Chai Wan MTR exit. Water is almost knee-deep.
Cars are stuck near Tai Po Market. The road seems blocked.
Water is entering the basement car park in Heng Fa Chuen.`;

export default function ExtractorPanel({ onEventsExtracted }) {
  const [posts, setPosts] = useState(SAMPLE_POSTS);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  async function handleExtract() {
    setLoading(true);
    try {
      const raw = await extractFloodEvents(posts);
      const enriched = raw.map(e => ({
        ...e,
        coords: resolveLocation(e.location),
      }));
      setEvents(enriched);
      onEventsExtracted(enriched); // lift to App → pass to Map
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full p-4 gap-3">
      <h2 className="font-semibold text-lg">Social Media Extractor</h2>

      <textarea
        className="border rounded p-2 text-sm resize-none"
        rows={6}
        value={posts}
        onChange={e => setPosts(e.target.value)}
        placeholder="Paste social media posts here…"
      />

      <button
        onClick={handleExtract}
        disabled={loading}
        className="bg-teal-600 text-white px-4 py-2 rounded text-sm"
      >
        {loading ? "Extracting…" : "Extract flood events"}
      </button>

      <div className="flex flex-col gap-3 overflow-y-auto">
        {events.map((e, i) => (
          <div key={i} className="border rounded p-3 text-sm bg-slate-50">
            <div className="flex justify-between">
              <span className="font-semibold">{e.location}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                ${e.severity === "high" ? "bg-red-100 text-red-700" :
                  e.severity === "medium" ? "bg-orange-100 text-orange-700" :
                  "bg-yellow-100 text-yellow-700"}`}>
                {e.severity}
              </span>
            </div>
            <p className="text-slate-500 mt-1">{e.event_type}</p>
            <p className="mt-1">{e.impact.join(" · ")}</p>
            <p className="mt-1 font-medium text-teal-700">→ {e.recommended_action}</p>
            <p className="mt-1 text-slate-400">Confidence: {Math.round(e.confidence * 100)}%</p>
            {!e.coords && (
              <p className="text-red-400 text-xs mt-1">⚠ Location not mapped</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

Step 4: EventPin (map marker)
jsx// src/components/EventPin.jsx
import { Marker, Popup } from "react-leaflet";
import L from "leaflet";

const severityColor = { high: "🔴", medium: "🟠", low: "🟡" };

export default function EventPin({ pin }) {
  if (!pin.coords) return null;
  return (
    <Marker position={[pin.coords.lat, pin.coords.lng]}>
      <Popup>
        <b>{severityColor[pin.severity]} {pin.location}</b><br />
        {pin.event_type}<br />
        {pin.recommended_action}
      </Popup>
    </Marker>
  );
}

Step 5: Update App.jsx to handle both tabs + shared pin state
jsx// src/App.jsx
import { useState } from "react";
import Map from "./components/Map";
import ChatPanel from "./components/ChatPanel";
import ExtractorPanel from "./components/ExtractorPanel";

export default function App() {
  const [tab, setTab] = useState("chat");       // "chat" | "extractor"
  const [eventPins, setEventPins] = useState([]);

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      {/* Map takes the left 60% */}
      <div style={{ flex: 1 }}>
        <Map eventPins={eventPins} />
      </div>

      {/* Right panel: 400px, two tabs */}
      <div style={{ width: 420, borderLeft: "1px solid #e2e8f0", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", borderBottom: "1px solid #e2e8f0" }}>
          {["chat", "extractor"].map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                flex: 1, padding: "10px", fontSize: 13, fontWeight: tab === t ? 600 : 400,
                borderBottom: tab === t ? "2px solid #0891b2" : "2px solid transparent",
                background: "none", cursor: "pointer",
              }}
            >
              {t === "chat" ? "Risk Assessment" : "Social Extractor"}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: "auto" }}>
          {tab === "chat"
            ? <ChatPanel />
            : <ExtractorPanel onEventsExtracted={setEventPins} />
          }
        </div>
      </div>
    </div>
  );
}

API endpoints summary
CallModelEndpointFormatFlood risk assessmentgpt-4oPOST /v1/chat/completionsjson_objectSocial media extractiongpt-4oPOST /v1/chat/completionsjson_object
Both go directly from the browser to the OpenAI API using your VITE_OPENAI_API_KEY. For production you'd proxy these through a small Express/Next.js backend so the key isn't exposed — but for the prototype this is fine.

Checklist to go live

npm create vite@latest floodsense-hk -- --template react
Install deps: npm i leaflet react-leaflet openai tailwindcss
Drop districts.geojson into src/data/
Create .env with OPENAI_API_KEY=sk-...
Copy each file above into the right path
npm run dev → open localhost:5173

You'll have a working two-tab prototype — live GPT-4o risk assessment + social media flood extractor with map pins 