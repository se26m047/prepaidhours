import Link from "next/link";
import { LogoutButton } from "./auth-forms";

export function Header({ links }: { links: { href: string; label: string }[] }) {
  return (
    <header className="top">
      <Link href="/" className="brand">PrepaidHours</Link>
      <nav>
        {links.map((l) => (
          <Link key={l.href} href={l.href}>{l.label}</Link>
        ))}
        <LogoutButton />
      </nav>
    </header>
  );
}
