import { useEffect } from "react";
import L from "leaflet";
import { GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";
import districts from "../data/hksar_18_district_boundary.json";
import { mockRisk } from "../data/mockRisk";
import EventPin from "./EventPin";

function getDistrictName(feature) {
  return feature?.properties?.District ?? "Unknown area";
}

function styleDistrict(feature) {
  const name = getDistrictName(feature);
  const risk = mockRisk[name];

  return {
    fillColor: risk?.color ?? "#94a3b8",
    fillOpacity: risk ? 0.55 : 0.16,
    color: "#0f172a",
    weight: 1.15,
  };
}

function onEachDistrict(feature, layer) {
  const name = getDistrictName(feature);
  const risk = mockRisk[name];

  layer.bindPopup(`
    <div style="font-family: DM Sans, sans-serif; min-width: 140px;">
      <strong>${name}</strong><br/>
      Risk: ${risk?.level ?? "none"}
    </div>
  `);
}

function FitDistrictBounds() {
  const map = useMap();

  useEffect(() => {
    const bounds = L.geoJSON(districts).getBounds();

    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [20, 20],
      });
    }
  }, [map]);

  return null;
}

export default function Map({ eventPins = [] }) {
  return (
    <MapContainer
      center={[22.35, 114.15]}
      zoom={11}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitDistrictBounds />
      <GeoJSON data={districts} style={styleDistrict} onEachFeature={onEachDistrict} />
      {eventPins.map((pin, index) => (
        <EventPin key={`${pin.location}-${index}`} pin={pin} />
      ))}
    </MapContainer>
  );
}
