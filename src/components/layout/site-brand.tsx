import Image from "next/image";
import Link from "next/link";

export function SiteBrand({ siteName = "Paradise" }: { siteName?: string }) {
  return (
    <Link aria-label={`${siteName}, inicio`} className="brand" href="/">
      <span aria-hidden="true" className="brand__mark">
        <Image alt="" className="brand__mark-image" height={512} src="/icons/favicon.svg" unoptimized width={512} />
      </span>
      <span className="brand__name">{siteName}</span>
    </Link>
  );
}
