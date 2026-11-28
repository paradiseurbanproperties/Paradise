"use client";

import { useSyncExternalStore } from "react";
import {
  isColorTheme,
  resolveColorTheme,
  THEME_STORAGE_KEY,
  type ColorTheme,
  type ResolvedColorTheme,
} from "@/constants/theme";

const THEME_CHANGE_EVENT = "paradise-theme-change";
const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)";

function getSystemTheme(): ResolvedColorTheme {
  return window.matchMedia(SYSTEM_THEME_QUERY).matches ? "dark" : "light";
}

function getThemeSnapshot(): ColorTheme {
  if (typeof document === "undefined") return "system";
  const preference = document.documentElement.dataset.themePreference;
  return isColorTheme(preference) ? preference : "system";
}

function getServerThemeSnapshot(): ColorTheme {
  return "system";
}

function subscribeToTheme(onChange: () => void) {
  const media = window.matchMedia(SYSTEM_THEME_QUERY);
  const handleSystemChange = () => {
    if (getThemeSnapshot() === "system") {
      document.documentElement.dataset.theme = getSystemTheme();
      onChange();
    }
  };

  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  media.addEventListener("change", handleSystemChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    media.removeEventListener("change", handleSystemChange);
  };
}

export function useCurrentTheme() {
  return useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);
}

export function setCurrentTheme(preference: ColorTheme) {
  const root = document.documentElement;
  root.dataset.themePreference = preference;
  root.dataset.theme = resolveColorTheme(preference, getSystemTheme());

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // The selected theme remains active for this page view when storage is unavailable.
  }

  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}
