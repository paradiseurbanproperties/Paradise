"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type PanelNavigationItem = { href: string; label: string };

export function PanelNavigation({
  ariaLabel,
  className,
  items,
}: {
  ariaLabel: string;
  className: string;
  items: PanelNavigationItem[];
}) {
  const pathname = usePathname();
  const activeHref = [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find(({ href }) => pathname === href || (href !== "/cuenta" && href !== "/admin" && pathname.startsWith(`${href}/`)))
    ?.href;

  return (
    <nav aria-label={ariaLabel} className={className}>
      {items.map(({ href, label }) => (
        <Link aria-current={activeHref === href ? "page" : undefined} href={href} key={href}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
