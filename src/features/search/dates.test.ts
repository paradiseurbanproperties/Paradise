import { describe, expect, it } from "vitest";
import { mexicoCityDateStartUtc, mexicoCityDayAfterStartUtc } from "@/features/search/dates";

describe("marketplace calendar-date boundaries", () => {
  it("maps Mexico City midnight to UTC for the current time-zone offset", () => {
    expect(mexicoCityDateStartUtc("2026-11-29")).toBe("2026-11-29T06:00:00.000Z");
  });

  it("uses the historical daylight-saving offset when the selected date requires it", () => {
    expect(mexicoCityDateStartUtc("2021-07-01")).toBe("2021-07-01T05:00:00.000Z");
  });

  it("advances a calendar day over leap days and keeps the correct local boundary", () => {
    expect(mexicoCityDayAfterStartUtc("2024-02-29")).toBe("2024-03-01T06:00:00.000Z");
  });

  it("rejects impossible calendar dates", () => {
    expect(() => mexicoCityDateStartUtc("2026-02-30")).toThrow(RangeError);
  });
});
