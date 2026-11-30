import Link from "next/link";

export function SiteBrand({ siteName = "Paradise" }: { siteName?: string }) {
  return (
    <Link aria-label={`${siteName}, inicio`} className="brand" href="/">
      <span aria-hidden="true" className="brand__mark">
        <svg fill="none" viewBox="0 0 24 24">
          <path d="M19.8 4.2c-8.8.2-13.2 3.3-13.2 9.1 0 2.2 1.6 3.8 3.7 3.8 5.8 0 9-4.5 9.5-12.9Z" fill="currentColor" />
          <path d="M4.3 20c2.3-4.6 5.8-7.9 10.4-10" stroke="var(--background)" strokeLinecap="round" strokeWidth="1.5" />
        </svg>
      </span>
      <span className="brand__name">{siteName}</span>
    </Link>
  );
}
