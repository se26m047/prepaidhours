"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "./notifications";
import { WrenchIcon, HomeIcon, InboxIcon, ListIcon, UserIcon, UsersIcon } from "./icons";

const ICONS = { home: HomeIcon, list: ListIcon, inbox: InboxIcon, users: UsersIcon, user: UserIcon, wrench: WrenchIcon };
type NavLink = { href: string; label: string; icon: keyof typeof ICONS };

/**
 * Breit: Marke, Bereiche als Umschalter, Konto rechts.
 * Handy und Tablet: Bereiche und Konto als Leiste unten.
 * Abmelden liegt auf der Konto-Seite und wird dort bestätigt.
 */
export function Header({ links, who, account, inbox, unread }: { links: NavLink[]; who: string; account: string; inbox: string; unread: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" || href === "/admin" ? path === href : path.startsWith(href));
  const tabs: NavLink[] = [...links, { href: account, label: "Konto", icon: "user" }];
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
          <Bell href={inbox} initial={unread} />
          <Link href={account} className="account" aria-current={active(account) ? "page" : undefined}>
            <span className="avatar" aria-hidden>{who.slice(0, 1).toUpperCase()}</span>
            <span className="account-name">{who}</span>
          </Link>
        </div>
      </header>
      <nav className="tabbar" aria-label="Bereiche">
        {tabs.map((l) => {
          const Icon = ICONS[l.icon];
          return (
            <Link key={l.href} href={l.href} className="tab" aria-current={active(l.href) ? "page" : undefined}>
              <span className="tab-pill"><Icon /></span>{l.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
