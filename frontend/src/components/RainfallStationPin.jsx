import L from "leaflet";
import { Marker, Popup } from "react-leaflet";
import { getRainfallBubbleStyle } from "../data/rainfallStations";

function createRainfallIcon(station) {
  const value = station.value ?? 0;
  const style = getRainfallBubbleStyle(value);
  const label = value >= 10 ? Math.round(value) : value.toFixed(1).replace(".0", "");

  return L.divIcon({
    className: "",
    html: `
      <div
        class="rainfall-station-bubble"
        style="width:${style.size}px;height:${style.size}px;background:${style.fill};border-color:${style.color};"
      >
        <span>${label}</span>
      </div>
    `,
    iconSize: [style.size, style.size],
    iconAnchor: [style.size / 2, style.size / 2],
    popupAnchor: [0, -style.size / 2],
  });
}

export default function RainfallStationPin({ station }) {
  if (!station.coords) {
    return null;
  }

  return (
    <Marker
      position={[station.coords.lat, station.coords.lng]}
      icon={createRainfallIcon(station)}
    >
      <Popup>
        <div className="min-w-[190px] text-sm">
          <p className="font-semibold text-slate-900">{station.name}</p>
          <p className="mt-1 text-slate-600">Past hour rainfall</p>
          <p className="mt-2 text-base font-semibold text-sky-700">
            {station.displayValue} {station.unit}
          </p>
          <p className="mt-2 text-xs text-slate-400">Observed at {station.obsTimeLabel}</p>
        </div>
      </Popup>
    </Marker>
  );
}
