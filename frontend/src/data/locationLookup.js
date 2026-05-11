export const locationLookup = {
  "Chai Wan MTR": { lat: 22.2647, lng: 114.2373 },
  "Chai Wan": { lat: 22.2647, lng: 114.2373 },
  "Heng Fa Chuen": { lat: 22.2735, lng: 114.2407 },
  "Shau Kei Wan": { lat: 22.2793, lng: 114.2285 },
  "Kwun Tong": { lat: 22.313, lng: 114.226 },
  "Tai Po Market": { lat: 22.451, lng: 114.164 },
  "Mong Kok": { lat: 22.3182, lng: 114.1698 },
  "Causeway Bay": { lat: 22.2806, lng: 114.1841 },
  "Wan Chai": { lat: 22.2769, lng: 114.173 },
  "Tsim Sha Tsui": { lat: 22.2988, lng: 114.1722 },
  Central: { lat: 22.2819, lng: 114.1589 },
  "Quarry Bay": { lat: 22.2873, lng: 114.2131 },
  "Sai Kung": { lat: 22.3834, lng: 114.2705 },
};

export function resolveLocation(locationStr) {
  if (!locationStr) {
    return null;
  }

  const lowered = locationStr.toLowerCase();
  for (const [key, coords] of Object.entries(locationLookup)) {
    if (lowered.includes(key.toLowerCase())) {
      return coords;
    }
  }

  return null;
}
