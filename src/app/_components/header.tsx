"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogoutButton } from "./auth-forms";
import { Sheet } from "./sheet";

/**
 * Oben links die Marke, in der Mitte die Bereiche als Umschalter,
 * rechts das Konto. Abmelden liegt im Konto-Panel und nicht offen in der Leiste.
 */
export function Header({ links, who, role }: { links: { href: string; label: string }[]; who: string; role: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" || href === "/admin" ? path === href : path.startsWith(href));
  return (
    <header className="app-header">
      <div className="app-header-in">
        <Link href={links[0].href} className="brand"><span className="brand-mark">PH</span>PrepaidHours</Link>
        <nav className="nav" aria-label="Bereiche">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
        <button type="button" className="account" onClick={() => setOpen(true)} aria-label={`Konto: ${who}`}>
          <span className="avatar" aria-hidden>{who.slice(0, 1).toUpperCase()}</span>
          <span className="account-name">{who}</span>
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Ihr Konto">
        <div className="account-card">
          <span className="avatar big" aria-hidden>{who.slice(0, 1).toUpperCase()}</span>
          <div><strong>{who}</strong><span>{role}</span></div>
        </div>
        <LogoutButton />
        <button type="button" className="btn block quiet" onClick={() => setOpen(false)}>Angemeldet bleiben</button>
      </Sheet>
    </header>
  );
}
