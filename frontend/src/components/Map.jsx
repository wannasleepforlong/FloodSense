import { useEffect } from "react";
import L from "leaflet";
import { GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";
import districts from "../data/hksar_18_district_boundary.json";
import { normalizeRainfallResponse } from "../data/rainfallStations";
import EventPin from "./EventPin";
import RainfallStationPin from "./RainfallStationPin";
import { getFeatureDistrictName, normalizeDistrictName } from "../utils/districtMatching";

const MAP_THEMES = {
  "2d": {
    tileUrl: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  "3d": {
    tileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    labelTileUrl:
      "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    attribution:
      "Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community",
  },
};

function getDistrictName(feature) {
  return getFeatureDistrictName(feature);
}

function styleDistrict(feature, viewMode, selectedDistrict) {
  const is3d = viewMode === "3d";
  const isSelected =
    normalizeDistrictName(getDistrictName(feature)) === normalizeDistrictName(selectedDistrict);

  return {
    fillColor: isSelected ? "#0ea5e9" : "#94a3b8",
    fillOpacity: isSelected ? (is3d ? 0.28 : 0.38) : is3d ? 0.08 : 0.16,
    color: isSelected ? "#0369a1" : is3d ? "#e2e8f0" : "#0f172a",
    weight: isSelected ? 2.4 : is3d ? 1.4 : 1.15,
  };
}

function onEachDistrict(feature, layer, onDistrictSelect) {
  const name = getDistrictName(feature);
  const key = normalizeDistrictName(name);

  layer.bindPopup(`
    <div style="font-family: DM Sans, sans-serif; min-width: 140px;">
      <strong>${name}</strong>
    </div>
  `);

  layer.on({
    click: () => {
      onDistrictSelect?.(key);
      layer.openPopup();
    },
  });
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

export default function Map({
  eventPins = [],
  rainfall,
  selectedDistrict,
  onDistrictSelect,
  viewMode = "2d",
}) {
  const theme = MAP_THEMES[viewMode] ?? MAP_THEMES["2d"];
  const rainfallStations = normalizeRainfallResponse(rainfall).stations.filter(
    (station) => station.coords && station.value !== null,
  );

  return (
    <MapContainer
      center={[22.35, 114.15]}
      zoom={11}
      scrollWheelZoom
      className={`h-full w-full ${viewMode === "3d" ? "map-view-3d" : "map-view-2d"}`}
    >
      <TileLayer
        attribution={theme.attribution}
        url={theme.tileUrl}
      />
      {theme.labelTileUrl ? (
        <TileLayer
          attribution={theme.attribution}
          url={theme.labelTileUrl}
          pane="overlayPane"
        />
      ) : null}
      <FitDistrictBounds />
      <GeoJSON
        key={`${viewMode}-${selectedDistrict ?? "none"}`}
        data={districts}
        style={(feature) => styleDistrict(feature, viewMode, selectedDistrict)}
        onEachFeature={(feature, layer) => onEachDistrict(feature, layer, onDistrictSelect)}
      />
      {rainfallStations.map((station) => (
        <RainfallStationPin key={station.id} station={station} />
      ))}
      {eventPins.map((pin, index) => (
        <EventPin key={`${pin.location}-${index}`} pin={pin} />
      ))}
    </MapContainer>
  );
}
