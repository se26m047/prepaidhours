"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "./auth-forms";

export function Header({ links, who }: { links: { href: string; label: string }[]; who: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" || href === "/admin" ? path === href : path.startsWith(href));
  return (
    <header className="app-header">
      <div className="app-header-in">
        <Link href={links[0].href} className="brand"><span className="brand-mark">PH</span>PrepaidHours</Link>
        <nav className="nav" aria-label="Navigation">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
        <div className="me">
          <span className="who">{who}</span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
