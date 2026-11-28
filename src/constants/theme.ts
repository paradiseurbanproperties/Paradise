export const THEME_STORAGE_KEY = "paradise-theme";

export const COLOR_THEMES = ["system", "light", "dark"] as const;

export type ColorTheme = (typeof COLOR_THEMES)[number];
export type ResolvedColorTheme = Exclude<ColorTheme, "system">;

export function isColorTheme(value: string | null | undefined): value is ColorTheme {
  return COLOR_THEMES.some((theme) => theme === value);
}

export function resolveColorTheme(
  preference: ColorTheme,
  systemTheme: ResolvedColorTheme,
): ResolvedColorTheme {
  return preference === "system" ? systemTheme : preference;
}
