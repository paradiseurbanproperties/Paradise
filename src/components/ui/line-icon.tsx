import type { ReactNode } from "react";

export type LineIconName =
  | "activity"
  | "arrow-up-right"
  | "archive"
  | "badge-check"
  | "bell"
  | "file-search"
  | "flag"
  | "grid"
  | "history"
  | "id-card"
  | "key"
  | "leaf"
  | "message"
  | "receipt"
  | "scale"
  | "settings"
  | "shield"
  | "shopping-bag"
  | "star"
  | "trash"
  | "user"
  | "users"
  | "wallet";

const iconArtwork: Record<LineIconName, ReactNode> = {
  activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
  "arrow-up-right": <><path d="M7 17 17 7M8 7h9v9" /></>,
  archive: <><path d="M4 7h16l-1 13H5L4 7Z" /><path d="M3 4h18v3H3zM9 11h6" /></>,
  "badge-check": <><path d="M12 3 14.5 4.5 17.5 4 18 7l2 2-1.5 3 1.5 3-2 2-.5 3-3-.5L12 21l-2.5-1.5L6.5 20 6 17l-2-2 1.5-3L4 9l2-2 .5-3 3 .5L12 3Z" /><path d="m9 12 2 2 4-4" /></>,
  bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></>,
  "file-search": <><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" /><path d="M13 3v5h5M18 8l-5-5M8 12h5M8 16h3" /><circle cx="17" cy="16" r="3" /><path d="m19.2 18.2 2 2" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4c6-3 8 3 14 0v11c-6 3-8-3-14 0" /></>,
  grid: <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></>,
  history: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>,
  "id-card": <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.7-1.3 1.7-2 3-2s2.3.7 3 2M14 10h4M14 14h4" /></>,
  key: <><circle cx="8" cy="15" r="5" /><path d="m12 11 8-8M17 6l2 2M14 9l2 2" /></>,
  leaf: <><path d="M20 4C10 4 5 7 5 13a5 5 0 0 0 5 5c6 0 9-5 10-14Z" /><path d="M4 21c3-5 7-8 12-11" /></>,
  message: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h8M8 14h5" /></>,
  receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
  scale: <><path d="M12 4v16M7 20h10M5 7h14M7 7l-4 7h8L7 7ZM17 7l-4 7h8l-4-7Z" /><path d="M3 14a4 4 0 0 0 8 0M13 14a4 4 0 0 0 8 0" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 1.9Z" /></>,
  shield: <><path d="M12 3 20 6v5c0 5-3 8-8 10-5-2-8-5-8-10V6l8-3Z" /><path d="m9 12 2 2 4-4" /></>,
  "shopping-bag": <><path d="M4 8h16l-1 13H5L4 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
  star: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 4.2a4 4 0 0 1 0 7.6M21 21v-2a4 4 0 0 0-3-3.9" /></>,
  wallet: <><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v16H6.5A2.5 2.5 0 0 1 4 17.5v-11Z" /><path d="M4 7h13a3 3 0 0 1 3 3v2h-5a2 2 0 0 0 0 4h5" /><circle cx="15" cy="14" r=".7" fill="currentColor" stroke="none" /></>,
};

export function LineIcon({
  className,
  filled = false,
  name,
}: {
  className?: string;
  filled?: boolean;
  name: LineIconName;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {iconArtwork[name]}
    </svg>
  );
}

export function RatingStars({ className, rating }: { className?: string; rating: number }) {
  const value = Math.max(0, Math.min(5, rating));

  return (
    <span aria-label={`${value} de 5 estrellas`} className={className} role="img">
      {Array.from({ length: 5 }, (_, index) => (
        <LineIcon filled={index < value} key={index} name="star" />
      ))}
    </span>
  );
}
