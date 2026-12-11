import Link from "next/link";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main" style={{ padding: "calc(var(--nav-h) + clamp(64px, 12vw, 180px)) 0 clamp(80px, 12vw, 160px)" }}>
        <div className="wrap">
          <h1 style={{ fontSize: "var(--step-7)", fontWeight: 240 }}>This page isn&rsquo;t here</h1>
          <p className="muted" style={{ maxWidth: "46ch", marginTop: 24, fontSize: "var(--step-1)", lineHeight: 1.5 }}>
            Check the full link or browse the current Crown Palace events.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 36, flexWrap: "wrap" }}>
            <Link href="/" className="btn btn-solid">
              <span>Go to the home page</span>
            </Link>
            <Link href="/events" className="btn">
              <span>Browse events</span>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
