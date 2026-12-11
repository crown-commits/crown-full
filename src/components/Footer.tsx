import Link from "next/link";
import { fullAddress, mapsLink, site } from "@/content/site";
import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={`site-footer on-dark ${styles.footer}`}>
      <div className={`wrap ${styles.grid}`}>
        <div className={styles.col}>
          <p className={styles.label}>Find us</p>
          <address>{fullAddress()}</address>
          <a className="link" href={mapsLink()} target="_blank" rel="noreferrer">
            Open in Google Maps
          </a>
        </div>

        {(site.phone || site.email || site.whatsapp) && <div className={styles.col}>
          <p className={styles.label}>Reach the front desk</p>
          {site.phone && (
            <a className="link" href={`tel:${site.phone.replace(/\s/g, "")}`}>
              {site.phone}
            </a>
          )}
          {site.email && (
            <a className="link" href={`mailto:${site.email}`}>
              {site.email}
            </a>
          )}
          {site.whatsapp && (
            <a className="link" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          )}
        </div>}

        <nav className={styles.col} aria-label="Footer">
          <p className={styles.label}>Explore</p>
          <Link href="/events">Events</Link>
          <Link href="/#stay">Rooms</Link>
          <Link href="/#dine">Dine</Link>
        </nav>
      </div>

      <div className={styles.markWrap} aria-hidden="true">
        <p className={styles.mark} data-rise>
          Crown Palace
        </p>
      </div>

      <div className={`wrap ${styles.base}`}>
        <p>
          © {new Date().getFullYear()} {site.legalName}, Sagar
        </p>
        <Link href="/admin/events">Staff</Link>
      </div>
    </footer>
  );
}
