"use client";

import { setCurrentTheme, useCurrentTheme } from "@/components/navigation/theme-store";
import type { ColorTheme } from "@/constants/theme";

export function ThemePreferenceSelect() {
  const theme = useCurrentTheme();

  return (
    <label className="theme-control">
      <span className="sr-only">Preferencia de apariencia</span>
      <select
        aria-label="Preferencia de apariencia"
        className="theme-select"
        onChange={(event) => setCurrentTheme(event.currentTarget.value as ColorTheme)}
        value={theme}
      >
        <option value="system">Sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Oscuro</option>
      </select>
    </label>
  );
}
