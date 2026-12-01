"use client";

import { useEffect, useState } from "react";
import { setCurrentTheme, useCurrentTheme } from "@/components/navigation/theme-store";

export function ThemeToggle() {
  const theme = useCurrentTheme();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const updateFromDocument = () => setIsDark(document.documentElement.dataset.theme === "dark");
    updateFromDocument();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    if (theme !== "system") return;
    media.addEventListener("change", updateFromDocument);
    return () => media.removeEventListener("change", updateFromDocument);
  }, [theme]);

  const label = isDark ? "Activar modo claro" : "Activar modo oscuro";

  return (
    <button
      aria-label={label}
      className="theme-toggle"
      onClick={() => {
        const nextIsDark = !isDark;
        setCurrentTheme(nextIsDark ? "dark" : "light");
        setIsDark(nextIsDark);
      }}
      title={label}
      type="button"
    >
      {isDark ? (
        <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
        </svg>
      ) : (
        <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
          <path d="M20.3 15.2A8.5 8.5 0 0 1 8.8 3.7 8.6 8.6 0 1 0 20.3 15.2Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
        </svg>
      )}
    </button>
  );
}
