export function normalizeDistrictName(value) {
  return (value ?? "")
    .toLowerCase()
    .replace(/district/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function getFeatureDistrictName(feature) {
  return (
    feature?.properties?.District ??
    feature?.properties?.ENAME ??
    feature?.properties?.name ??
    "Unknown area"
  );
}

export function pointInPolygon(point, polygon) {
  const [lng, lat] = point;
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];

    const intersects =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || Number.EPSILON) + xi;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

export function featureContainsCoords(feature, coords) {
  if (!feature?.geometry || !coords) {
    return false;
  }

  const point = [coords.lng, coords.lat];
  const { type, coordinates } = feature.geometry;

  if (type === "Polygon") {
    return coordinates.some((ring) => pointInPolygon(point, ring));
  }

  if (type === "MultiPolygon") {
    return coordinates.some((polygon) => polygon.some((ring) => pointInPolygon(point, ring)));
  }

  return false;
}
