import type { Metadata } from "next";
import { requireDashboard, staffState } from "@/lib/backend";
import { rupees } from "@/lib/dates";
import { fmtClock, fmtDayShort } from "@/lib/time";
import { StaffLogin, StaffShell } from "../StaffShell";
import styles from "../events/staff.module.css";

export const metadata: Metadata = { title: "Sales & tickets | Crown Palace staff" };
export const dynamic = "force-dynamic";

const states = ["paid", "pending", "expired", "cancelled", "refunded"];

export default async function SalesPage({ searchParams }: {
  searchParams: Promise<{ error?: string; event?: string; status?: string; q?: string }>;
}) {
  const query = await searchParams;
  const { signedIn, enabled, unavailable } = await staffState();
  if (!signedIn) return <StaffLogin page="sales" enabled={enabled} unavailable={unavailable} error={query.error} />;
  const db = await requireDashboard();
  const selected = db.events.find((item) => item.id === query.event)?.id ?? "";
  const status = states.includes(query.status ?? "") ? query.status : "";
  const search = typeof query.q === "string" ? query.q.trim().toLowerCase().slice(0, 100) : "";
  const eventMap = new Map(db.events.map((item) => [item.id, item]));
  const allOrders = db.orders.filter((order) => !selected || order.eventId === selected);
  const paid = allOrders.filter((order) => order.status === "paid");
  const tickets = paid.flatMap((order) => order.tickets);
  const sold = paid.flatMap((order) => order.items).reduce((total, item) => total + (item.price > 0 ? item.qty : 0), 0);
  const rows = allOrders.filter((order) => (!status || order.displayStatus === status) &&
    (!search || [order.ref, order.name, order.phone, order.email, order.razorpayPaymentId,
      ...order.tickets.map((ticket) => ticket.code)].some((value) => value?.toLowerCase().includes(search))))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <StaffShell signedIn page="sales">
      <div className={styles.pageHead}>
        <div><h1>Sales &amp; tickets</h1><p>Track payments, issued tickets and admissions across all events.</p></div>
      </div>
      <dl className={styles.stats}>
        <div><dt>Payments received</dt><dd>{rupees(paid.reduce((total, order) => total + order.amount, 0))}</dd></div>
        <div><dt>Paid tickets sold</dt><dd>{sold}</dd></div>
        <div><dt>Passes issued</dt><dd>{tickets.length}</dd></div>
        <div><dt>Passes checked in</dt><dd>{tickets.filter((ticket) => ticket.checkedInAt).length}</dd></div>
      </dl>
      <section className={styles.section} aria-labelledby="all-orders">
        <div className={styles.sectionHead}><h2 id="all-orders">Orders</h2><p>{rows.length} results</p></div>
        <form method="get" className={styles.filters}>
          <label className={styles.field}>Event
            <select name="event" defaultValue={selected}>
              <option value="">All events</option>
              {db.events.map((item) => <option key={item.id} value={item.id}>{item.title}{item.deletedAt ? " (deleted)" : ""}</option>)}
            </select>
          </label>
          <label className={styles.field}>Status
            <select name="status" defaultValue={status}>
              <option value="">All statuses</option>
              {states.map((state) => <option key={state} value={state}>{state[0].toUpperCase() + state.slice(1)}</option>)}
            </select>
          </label>
          <label className={styles.field}>Find an order
            <input name="q" defaultValue={search} placeholder="Name, reference or ticket code" maxLength={100} />
          </label>
          <button className={styles.primary} type="submit">Filter</button>
        </form>
        {rows.length ? (
          <div className={styles.tableScroll} role="region" aria-label="All ticket orders" tabIndex={0}>
            <table className={styles.table}>
              <thead><tr><th scope="col">Order &amp; event</th><th scope="col">Guest</th><th scope="col">Payment</th><th scope="col">Tickets</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={order.ref}>
                    <td><strong>{order.ref}</strong><small>{eventMap.get(order.eventId)?.title ?? "Event"}</small><small>{fmtDayShort(order.createdAt)}</small></td>
                    <td><strong>{order.name}</strong><small>{order.phone}</small>{order.email && <small>{order.email}</small>}</td>
                    <td>
                      <strong>{order.amount ? rupees(order.amount) : "Free"}</strong>
                      {order.gst ? <small>Incl. {rupees(order.gst)} GST</small> : null}
                      {order.paidAt && <small>{fmtDayShort(order.paidAt)} at {fmtClock(order.paidAt)}</small>}
                      {order.razorpayPaymentId && <small>{order.razorpayPaymentId}</small>}
                    </td>
                    <td>
                      {order.items.map((item) => <span className={styles.orderItem} key={item.tierId}>{item.qty} × {item.name}</span>)}
                      {order.tickets.length > 0 && <details className={styles.ticketDetails}>
                        <summary>{order.tickets.length} issued</summary>
                        <ul>
                          {order.tickets.map((ticket) => <li key={ticket.code}>
                            <strong>{ticket.code}</strong>
                            <small>Admits {ticket.admits} · {ticket.checkedInAt ? `Checked in ${fmtDayShort(ticket.checkedInAt)} at ${fmtClock(ticket.checkedInAt)}` : "Open"}</small>
                          </li>)}
                        </ul>
                      </details>}
                    </td>
                    <td><span className={styles.pill} data-status={order.displayStatus}>{order.displayStatus}</span>
                      {order.needsReview && <small className={styles.error}>Review inventory</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p>No orders match these filters.</p>}
      </section>
    </StaffShell>
  );
}
