"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogoutButton } from "./auth-forms";
import { HomeIcon, InboxIcon, ListIcon, UserIcon, UsersIcon } from "./icons";
import { Sheet } from "./sheet";

const ICONS = { home: HomeIcon, list: ListIcon, inbox: InboxIcon, users: UsersIcon };

/**
 * Breit: Marke, Bereiche als Umschalter, Konto rechts.
 * Handy und Tablet: dieselben Bereiche als Leiste unten, mit „Konto“ als letztem Eintrag.
 * Abmelden liegt immer im Konto-Panel und muss dort bestätigt werden.
 */
export function Header({ links, who, role }: { links: { href: string; label: string; icon: keyof typeof ICONS }[]; who: string; role: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" || href === "/admin" ? path === href : path.startsWith(href));
  const initial = who.slice(0, 1).toUpperCase();
  return (
    <>
      <header className="app-header">
        <div className="app-header-in">
          <Link href={links[0].href} className="brand"><span className="brand-mark">PH</span>PrepaidHours</Link>
          <nav className="nav" aria-label="Bereiche">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>
            ))}
          </nav>
          <button type="button" className="account" onClick={() => setOpen(true)} aria-label={`Konto: ${who}`}>
            <span className="avatar" aria-hidden>{initial}</span>
            <span className="account-name">{who}</span>
          </button>
        </div>
      </header>
      <nav className="tabbar" aria-label="Bereiche">
        {links.map((l) => {
          const Icon = ICONS[l.icon];
          return (
            <Link key={l.href} href={l.href} className="tab" aria-current={active(l.href) ? "page" : undefined}>
              <span className="tab-pill"><Icon /></span>{l.label}
            </Link>
          );
        })}
        <button type="button" className="tab" onClick={() => setOpen(true)}>
          <span className="tab-pill"><UserIcon /></span>Konto
        </button>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="Ihr Konto">
        <div className="account-card">
          <span className="avatar big" aria-hidden>{initial}</span>
          <div><strong>{who}</strong><span>{role}</span></div>
        </div>
        <LogoutButton />
        <button type="button" className="btn block quiet" onClick={() => setOpen(false)}>Angemeldet bleiben</button>
      </Sheet>
    </>
  );
}
