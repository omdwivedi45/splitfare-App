// Haversine distance in km
function getDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const BASE_RATES = { bike: 8, car: 15, suv: 18, auto: 12 };
const BASE_CHARGE = 30;
// Straight-line distance underestimates road distance; 1.3 is a common detour factor.
const ROAD_FACTOR = 1.3;

function calculateFare(distanceKm, vehicleType = 'car', splitCount = 2) {
  const rate = BASE_RATES[vehicleType] || 15;
  const totalFare = Math.round(distanceKm * rate + BASE_CHARGE);
  const farePerPerson = Math.round(totalFare / Math.max(1, splitCount));
  return { totalFare, farePerPerson };
}

module.exports = { getDistance, calculateFare, BASE_RATES, BASE_CHARGE, ROAD_FACTOR };
