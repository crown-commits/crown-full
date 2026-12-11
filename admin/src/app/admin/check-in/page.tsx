import type { Metadata } from "next";
import { staffState } from "@/lib/backend";
import { StaffLogin, StaffShell } from "../StaffShell";
import styles from "../events/staff.module.css";
import CheckInForm from "./CheckInForm";

export const metadata: Metadata = { title: "Ticket check-in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ code?: string; error?: string }> }) {
  const query = await searchParams;
  const code = typeof query.code === "string" && /^CPT-[A-Z2-9]{4}-[A-Z2-9]{4}$/i.test(query.code) ? query.code : "";
  const { signedIn, enabled, unavailable } = await staffState();
  if (!signedIn) return <StaffLogin page="check-in" enabled={enabled} unavailable={unavailable} error={query.error} code={code} />;
  return (
    <StaffShell signedIn page="check-in">
      <section className={styles.loginCard}>
        <h1>Ticket check-in</h1>
        <CheckInForm key={code} initialCode={code} />
      </section>
    </StaffShell>
  );
}
