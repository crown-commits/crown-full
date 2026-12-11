import type { Metadata } from "next";
import Link from "next/link";
import { publicSite, requireDashboard, staffState } from "@/lib/backend";
import { dateParts, fmtDayShort, istDate } from "@/lib/time";
import { StaffLogin, StaffShell } from "../StaffShell";
import EventEditor from "./EventEditor";
import styles from "./staff.module.css";

export const metadata: Metadata = { title: "Events dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function EventsDashboard({ searchParams }: { searchParams: Promise<{ edit?: string; error?: string; saved?: string }> }) {
  const query = await searchParams;
  const { signedIn, enabled, unavailable } = await staffState();
  if (!signedIn) return <StaffLogin page="events" enabled={enabled} unavailable={unavailable} error={query.error} />;

  const db = await requireDashboard();
  const { now } = db;
  const events = db.events.filter((event) => !event.deletedAt).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const selected = query.edit === "new" ? undefined :
    events.find((event) => event.id === query.edit) ?? events.find((event) => event.status === "published" && Date.parse(event.endsAt) > now) ?? events[0];
  const orders = db.orders.filter((order) => order.eventId === selected?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const paid = orders.filter((order) => order.status === "paid");
  const inventory = selected ? db.inventory[selected.id] ?? {} : {};
  const checkIns = paid.reduce((sum, order) => sum + order.tickets.filter((ticket) => ticket.checkedInAt).length, 0);

  return (
    <StaffShell signedIn page="events">
      <div className={styles.pageHead}>
        <div><h1>Events dashboard</h1><p>Manage your calendar, event pages and ticket sales.</p></div>
        <Link href="/admin/events?edit=new" className={styles.primary}>＋ New event</Link>
      </div>
      <div className={styles.workspace}>
        <aside className={styles.sidebar}>
          <h2>Events <span>{events.length}</span></h2>
          {events.length ? (
            <ul className={styles.eventList}>
              {events.map((event) => {
                const date = dateParts(event.startsAt);
                return (
                  <li key={event.id}>
                    <Link href={`/admin/events?edit=${event.id}`} aria-current={selected?.id === event.id ? "page" : undefined}>
                      <span className={styles.sideDate}><strong>{date.day}</strong>{date.monthShort}</span>
                      <span className={styles.sideInfo}>
                        <strong>{event.title}</strong>
                        <span>{event.status === "published" && Date.parse(event.endsAt) <= now ? "Past event" : event.status}{event.featured ? " · Featured" : ""}{event.source === "demo" ? " · Demo" : ""}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <p className={styles.sidebarEmpty}>Your event list is empty.</p>}
        </aside>
        <div className={styles.workArea}>
          <EventEditor
            key={selected?.id ?? "new"}
            event={selected}
            saved={query.saved === "1"}
            today={istDate(new Date(now).toISOString())}
            stats={{
              sold: paid.reduce((sum, order) => sum + order.tickets.length, 0),
              held: Object.values(inventory).reduce((sum, tier) => sum + tier.held, 0),
              revenue: paid.reduce((sum, order) => sum + order.amount, 0),
              checkedIn: checkIns,
            }}
            inventory={inventory}
            siteUrl={publicSite()}
          />
          {selected && (
            <section className={styles.section} id="orders" aria-labelledby="order-title">
              <div className={styles.sectionHead}><h2 id="order-title">Orders</h2><p>{orders.length} for this event</p></div>
              {orders.length ? (
                <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Event orders">
                  <table className={styles.table}>
                    <thead><tr><th>Booking</th><th>Guest</th><th>Tickets</th><th>Total</th><th>Status</th></tr></thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.ref}>
                          <td><strong>{order.ref}</strong><small>{fmtDayShort(order.createdAt)}</small></td>
                          <td><strong>{order.name}</strong><small>{order.phone}</small></td>
                          <td>{order.items.map((item) => <span className={styles.orderItem} key={item.tierId}>{item.qty} × {item.name}</span>)}</td>
                          <td>₹{order.amount.toLocaleString("en-IN")}</td>
                          <td><span className={styles.pill} data-status={order.displayStatus}>{order.displayStatus}</span>
                            {order.needsReview && <small className={styles.error}>Review inventory</small>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className={styles.sidebarEmpty}>Orders will appear here once guests book.</p>}
            </section>
          )}
        </div>
      </div>
    </StaffShell>
  );
}
