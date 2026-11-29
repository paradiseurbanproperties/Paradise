import { describe, expect, it } from "vitest";
import { roundCoordinateForSharing, roundCoordinatesForSharing } from "@/features/search/geolocation";

describe("approximate location privacy", () => {
  it("rounds coordinates to hundredths of a degree", () => {
    expect(roundCoordinatesForSharing(19.43261, -99.1332)).toEqual({ latitude: 19.43, longitude: -99.13 });
  });

  it("normalizes negative zero", () => {
    expect(roundCoordinateForSharing(-0.001, "latitude")).toBe(0);
  });

  it.each([
    [90.01, "latitude"],
    [-90.01, "latitude"],
    [180.01, "longitude"],
    [-180.01, "longitude"],
    [Number.NaN, "latitude"],
  ] as const)("rejects invalid coordinate %s for %s", (value, axis) => {
    expect(() => roundCoordinateForSharing(value, axis)).toThrow(RangeError);
  });
});
