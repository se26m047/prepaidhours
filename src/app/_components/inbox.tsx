import Link from "next/link";
import { formatDateTime } from "@/lib/time";
import { Band } from "./blocks";
import { ChevronIcon } from "./icons";
import { MarkRead } from "./notifications";

type Item = { id: string; title: string; body: string; href: string; createdAt: Date; readAt: Date | null };

/** US-14: Mitteilungen, für beide Rollen gleich */
export function InboxView({ items }: { items: Item[] }) {
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <>
      <Band title="Mitteilungen" sub={unread ? `${unread} neu` : "Alles gelesen."} />
      {unread > 0 && <MarkRead />}
      <section className="card lift">
        {items.length === 0 ? (
          <div className="empty"><strong>Noch keine Mitteilungen</strong>Hier sehen Sie, sobald sich bei einer Anfrage, einer Arbeit oder Ihren Stunden etwas tut.</div>
        ) : (
          <div className="rows">
            {items.map((n) => (
              <Link className="row link" href={n.href} key={n.id}>
                <span className={`dot${n.readAt ? "" : " new"}`} aria-label={n.readAt ? undefined : "neu"} />
                <div className="row-main">
                  <div className="row-title">{n.title}</div>
                  <div className="row-sub">{n.body}</div>
                  <div className="row-sub time">{formatDateTime(n.createdAt)}</div>
                </div>
                <span className="chev"><ChevronIcon /></span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
