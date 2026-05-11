import L from "leaflet";
import { Marker, Popup } from "react-leaflet";

const severityLabel = {
  high: "H",
  medium: "M",
  low: "L",
};

function createSeverityIcon(severity) {
  const tone = severity ?? "low";
  return L.divIcon({
    className: "",
    html: `<div class="event-pin event-pin-${tone}">${severityLabel[tone] ?? "L"}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -10],
  });
}

export default function EventPin({ pin }) {
  if (!pin.coords) {
    return null;
  }

  return (
    <Marker
      position={[pin.coords.lat, pin.coords.lng]}
      icon={createSeverityIcon(pin.severity)}
    >
      <Popup>
        <div className="min-w-[180px] text-sm">
          <p className="font-semibold text-slate-900">{pin.location}</p>
          <p className="mt-1 text-slate-600">{pin.event_type}</p>
          <p className="mt-2 text-slate-800">{pin.recommended_action}</p>
        </div>
      </Popup>
    </Marker>
  );
}
