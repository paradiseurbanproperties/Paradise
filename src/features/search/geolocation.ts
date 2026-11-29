export type ApproximateCoordinates = { latitude: number; longitude: number };

export function roundCoordinateForSharing(value: number, axis: keyof ApproximateCoordinates) {
  const minimum = axis === "latitude" ? -90 : -180;
  const maximum = axis === "latitude" ? 90 : 180;
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new RangeError("Coordenada fuera de rango.");
  }

  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function roundCoordinatesForSharing(latitude: number, longitude: number): ApproximateCoordinates {
  return {
    latitude: roundCoordinateForSharing(latitude, "latitude"),
    longitude: roundCoordinateForSharing(longitude, "longitude"),
  };
}
