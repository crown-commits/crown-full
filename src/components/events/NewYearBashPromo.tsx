import Image from "next/image";
import Link from "next/link";
import { newYearBash as bash } from "@/content/new-year-bash";
import { fmtLong } from "@/lib/dates";
import styles from "./NewYearBashPromo.module.css";

export default function NewYearBashPromo({ heading: Heading = "h2" }: { heading?: "h2" | "h3" }) {
  return (
    <article id="new-year-bash" className={styles.promo} aria-labelledby="new-year-bash-title">
      <Image className={styles.image} src={bash.hero.src} alt="" fill sizes="(max-width: 700px) 92vw, 48vw" />
      <div className={styles.content}>
        <p>{fmtLong(bash.date)}</p>
        <Heading id="new-year-bash-title">{bash.title}</Heading>
        <Link className={styles.link} href={bash.href}>See the lineup and passes <span aria-hidden="true">↗</span></Link>
      </div>
    </article>
  );
}
