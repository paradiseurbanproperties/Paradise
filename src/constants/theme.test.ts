import { describe, expect, it } from "vitest";
import { isColorTheme, resolveColorTheme } from "@/constants/theme";

describe("preferencia de apariencia", () => {
  it("reconoce solo las opciones admitidas", () => {
    expect(isColorTheme("system")).toBe(true);
    expect(isColorTheme("light")).toBe(true);
    expect(isColorTheme("dark")).toBe(true);
    expect(isColorTheme("auto")).toBe(false);
    expect(isColorTheme(null)).toBe(false);
  });

  it("resuelve el tema del sistema sin alterar las preferencias explícitas", () => {
    expect(resolveColorTheme("system", "dark")).toBe("dark");
    expect(resolveColorTheme("system", "light")).toBe("light");
    expect(resolveColorTheme("light", "dark")).toBe("light");
    expect(resolveColorTheme("dark", "light")).toBe("dark");
  });
});
