/**
 * Haversine distance (km) for matching centres by proximity.
 */

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function distanceKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return Number.POSITIVE_INFINITY;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

module.exports = { distanceKm };
