"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { LineIcon, type LineIconName } from "@/components/ui/line-icon";

export type PanelNavigationItem = { href: string; icon: LineIconName; label: string };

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
      {items.map(({ href, icon, label }, index) => (
        <Link
          aria-current={activeHref === href ? "page" : undefined}
          href={href}
          key={href}
          prefetch={false}
          style={{ "--panel-nav-delay": `${Math.min(index, 10) * 22}ms` } as CSSProperties}
        >
          <LineIcon className="panel-navigation__icon" name={icon} />
          <span className="panel-navigation__label">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
