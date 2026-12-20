"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BellIcon } from "./icons";
import { postJson } from "./post";

const POLL_MS = 20_000;
const READ = "mitteilungen-gelesen";

/** US-14: Glocke mit der Zahl ungelesener Mitteilungen. Kommt etwas Neues, lädt die Seite ihre Daten nach. */
export function Bell({ href, initial }: { href: string; initial: number }) {
  const router = useRouter();
  const path = usePathname();
  const [unread, setUnread] = useState(initial);
  const last = useRef(initial);
  useEffect(() => {
    const set = (n: number) => { last.current = n; setUnread(n); };
    const check = async () => {
      if (document.hidden) return;
      const res = await fetch("/api/me/notifications").catch(() => null);
      if (!res?.ok) return;
      const n: number = (await res.json()).unread;
      if (n > last.current) router.refresh();
      set(n);
    };
    const read = () => set(0);
    if (path !== href) void check();
    const timer = setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener(READ, read);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); window.removeEventListener(READ, read); };
  }, [router, path, href]);
  return (
    <Link href={href} className="bell" aria-label={unread ? `Mitteilungen, ${unread} neu` : "Mitteilungen"} aria-current={path === href ? "page" : undefined}>
      <BellIcon />
      {unread > 0 && <span className="bell-count" aria-hidden>{unread > 9 ? "9+" : unread}</span>}
    </Link>
  );
}

/** Wer die Liste öffnet, hat die Mitteilungen gesehen. Die Markierung „neu“ bleibt bis zum nächsten Besuch. */
export function MarkRead() {
  useEffect(() => {
    void postJson("/api/me/notifications/read").then((r) => { if (r.ok) window.dispatchEvent(new Event(READ)); });
  }, []);
  return null;
}
