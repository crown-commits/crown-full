import Link from "next/link";
import { publicSite } from "@/lib/backend";
import { loginAction, logoutAction } from "./actions";
import styles from "./events/staff.module.css";

type StaffPage = "events" | "check-in" | "sales";

export function StaffShell({ children, signedIn, page }: {
  children: React.ReactNode;
  signedIn?: boolean;
  page: StaffPage;
}) {
  return (
    <div className={styles.shell}>
      <header className={styles.masthead}>
        <div className={`wrap ${styles.mastheadInner}`}>
          <Link href="/" className={styles.brand}>Crown Palace</Link>
          {signedIn && (
            <nav className={styles.nav} aria-label="Staff">
              <Link href="/admin/events" aria-current={page === "events" ? "page" : undefined}>Ticketed events</Link>
              <Link href="/admin/sales" aria-current={page === "sales" ? "page" : undefined}>Sales &amp; tickets</Link>
              <Link href="/admin/check-in" aria-current={page === "check-in" ? "page" : undefined}>Check-in</Link>
              <Link href={publicSite()} target="_blank" rel="noreferrer">Hotel site ↗</Link>
              <form action={logoutAction}><button type="submit">Sign out</button></form>
            </nav>
          )}
        </div>
      </header>
      <main id="main" className={`wrap ${styles.main}`}>{children}</main>
    </div>
  );
}

export function StaffLogin({ page, enabled, error, code, unavailable }: {
  page: StaffPage;
  enabled: boolean;
  error?: string;
  code?: string;
  unavailable?: boolean;
}) {
  return (
    <StaffShell page={page}>
      <div className={styles.loginCard}>
        <h1>{page === "check-in" ? "Ticket check-in" : "Crown Palace staff"}</h1>
        {enabled ? (
          <form action={loginAction} className={styles.login}>
            <input type="hidden" name="next" value={page} />
            {code && <input type="hidden" name="code" value={code} />}
            <label className={styles.field}>Staff password
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
            {error && <p className={styles.error} role="alert">{error === "1" ? "That password didn’t match. Try again." : "Sign-in is temporarily unavailable. Try again shortly."}</p>}
            <button className={styles.primary} type="submit">Sign in</button>
          </form>
        ) : <p>{unavailable ? "The booking API is unavailable. Try again shortly." : "Set ADMIN_PASSWORD on the backend to enable staff access."}</p>}
      </div>
    </StaffShell>
  );
}
