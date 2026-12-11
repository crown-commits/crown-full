import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import PendingPoll from "@/components/events/PendingPoll";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import PrintButton from "@/components/events/PrintButton";
import { mapsLink, site } from "@/content/site";
import { adminUrl, getTickets } from "@/lib/backend";
import { count, fmtPhone, rupees } from "@/lib/dates";
import { GST_PERCENT } from "@/lib/pricing";
import { fmtWhen } from "@/lib/time";
import BookingTicket from "./BookingTicket";
import TicketsReveal from "./TicketsReveal";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Your tickets", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Params = Promise<{ ref: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function TicketsPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { ref } = await params;
  const sp = await searchParams;
  const key = typeof sp.k === "string" ? sp.k : "";
  const result = key ? await getTickets(ref, key) : null;
  if (!result) notFound();
  const { order, event, status: state } = result;
  const when = fmtWhen(event.startsAt, event.endsAt, event.dateOnly);
  const eventHref = `/events/${event.slug}`;

  if (state !== "paid") {
    const copy =
      state === "pending"
        ? {
            title: "Confirming your payment",
            body: "Razorpay is confirming the payment with your bank. Your tickets will appear here in a moment.",
          }
        : state === "refunded"
          ? { title: "This booking was refunded", body: "The payment has been returned to the account you paid from." }
          : {
              title: "This booking wasn't completed",
              body: "The payment didn't go through, so no tickets were issued. If money left your account, call the front desk with the reference below.",
            };
    return (
      <>
        <Nav />
        <main id="main" className={styles.page}>
          <div className="wrap">
            <h1 className={styles.title}>{copy.title}</h1>
            <p className={styles.lede}>{copy.body}</p>
            <p className="muted" style={{ marginTop: 12 }}>
              Reference {order.ref}, {event.title}
            </p>
            {state === "pending" ? (
              <PendingPoll refCode={order.ref} token={key} />
            ) : (
              <div className={styles.actions}>
                <Link href={eventHref} className="btn btn-solid">
                  <span>Book again</span>
                </Link>
              </div>
            )}
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const tickets = await Promise.all(
    order.tickets.map(async (t) => ({
      ...t,
      qr: await QRCode.toString(`${adminUrl()}/admin/check-in?code=${t.code}`, {
        type: "svg",
      margin: 4,
        errorCorrectionLevel: "M",
      color: { dark: "#28171d", light: "#ffffffff" },
      }),
    })),
  );
  const admits = order.tickets.reduce((n, t) => n + t.admits, 0);
  const calendarHref = `/api/orders/ics?ref=${encodeURIComponent(order.ref)}&k=${encodeURIComponent(key)}`;

  return (
    <>
      <Nav />
      <main id="main" className={styles.page}>
        <div className={`wrap ${styles.grid}`}>
          <div className={styles.intro}>
            <h1 className={styles.title}>{sp.new === "1" ? "You’re going" : "Your tickets"}</h1>
            {event.cancelled ? <p className={styles.lede}>This event is unavailable. Contact the front desk about your booking.</p> : <p className={styles.lede}>
              {event.title}, {when}, at Crown Palace. Show the QR code{tickets.length > 1 ? "s" : ""} at the entrance; we scan
              {tickets.length > 1 ? " each one" : " it"} as you come in.
            </p>}
            <div className={styles.actions}>
              <a className="btn btn-solid" href={calendarHref}>
                <span>Add to calendar</span>
              </a>
              <PrintButton />
              <a className="link" href={mapsLink()} target="_blank" rel="noreferrer">
                Directions
              </a>
            </div>

            <dl className={styles.summary}>
              <div>
                <dt>Booked by</dt>
                <dd>
                  {order.name}, {fmtPhone(order.phone)}
                </dd>
              </div>
              {order.items.map((it) => (
                <div key={it.tierId}>
                  <dt>{it.name}</dt>
                  <dd>
                    {it.qty} × {it.price === 0 ? "free" : rupees(it.price)}
                  </dd>
                </div>
              ))}
              {order.gst ? (
                <div>
                  <dt>GST ({GST_PERCENT}%)</dt>
                  <dd>{rupees(order.gst)}</dd>
                </div>
              ) : null}
              <div>
                <dt>{order.amount === 0 ? "Total" : order.gst ? "Paid (incl. GST)" : "Paid"}</dt>
                <dd>{order.amount === 0 ? "Free" : rupees(order.amount)}</dd>
              </div>
              <div>
                <dt>Reference</dt>
                <dd>{order.ref}</dd>
              </div>
              {order.razorpayPaymentId && (
                <div>
                  <dt>Payment</dt>
                  <dd>{order.razorpayPaymentId}</dd>
                </div>
              )}
            </dl>
            <p className="muted" style={{ marginTop: 16, fontSize: "0.875rem" }}>
              Keep this page&rsquo;s link to open your tickets again. {count(tickets.length)}{" "}
              {tickets.length === 1 ? "ticket" : "tickets"}, admitting {admits}. For changes, call the front desk with your reference
              {site.phone ? ` on ${site.phone}` : ""}.
            </p>
          </div>

          <TicketsReveal animate={sp.new === "1"}>
            <ol className={styles.tickets}>
              {tickets.map((t, i) => (
                <li key={t.code} className={styles.ticket} data-ticket>
                  <BookingTicket label={`ticket ${i + 1} of ${tickets.length}`}>
                    <div className={styles.ticketInfo}>
                      <p className={styles.ticketNumber}>Ticket {i + 1} of {tickets.length}</p>
                      <p className={styles.ticketEvent}>{event.title}</p>
                      <p className={styles.ticketTier}>{t.tierName} · Admits {t.admits}</p>
                      <p className={styles.ticketMeta}>{when}<br />Crown Palace</p>
                      <p className={styles.ticketCode}>{t.code}</p>
                    </div>
                    <div className={styles.ticketScan}>
                      <div className={styles.ticketQr} aria-label={`QR code for ticket ${t.code}`} role="img"
                        dangerouslySetInnerHTML={{ __html: t.qr }} />
                      <p>{event.cancelled ? "Booking record" : "Scan at entry"}</p>
                    </div>
                  </BookingTicket>
                </li>
              ))}
            </ol>
          </TicketsReveal>
        </div>
      </main>
      <Footer />
    </>
  );
}
