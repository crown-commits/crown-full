import Link from "next/link";
import Frame from "@/components/Frame";
import { images } from "@/content/images";
import { roomTypes } from "@/content/rooms";
import { site } from "@/content/site";
import styles from "./Sections.module.css";

const kitchen = [
  { name: "North Indian and Mughlai", detail: "Dal, paneer and breads from the tandoor" },
  { name: "South Indian", detail: "Dosa, idli and sambar" },
  { name: "Chinese and Thai", detail: "Noodles, curries and small plates" },
  { name: "Jain", detail: "Cooked separately, without onion or garlic" },
];

export function Intro() {
  return (
    <section id="intro" className={styles.intro} aria-label="About the hotel">
      <div className="wrap">
        <p className={`display ${styles.statement}`} data-words>
          Crown Palace is a hotel of thirty-five rooms on Makronia Road in Sagar, with a restaurant
          and a programme of live events.
        </p>

        <div className={styles.introGrid}>
          <Frame
            image={images.corridor}
            ratio="3 / 4"
            parallax={12}
            sizes="(max-width: 900px) 70vw, 34vw"
            className={styles.introTall}
          />
          <div className={styles.introSmallWrap} data-lift="22">
            <Frame image={images.lights} ratio="4 / 5" parallax={8} sizes="(max-width: 900px) 45vw, 20vw" />
          </div>
          <div className={styles.introText}>
            <p>
              Eight kilometres from Sagar railway station, with parking on site, it&rsquo;s an easy
              place to arrive, whether you&rsquo;re in town for a night of work or a week with
              family.
            </p>
            <Link href="/events" className="btn">
              <span>See upcoming events</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Rooms() {
  return (
    <section id="rooms" className={styles.rooms} aria-labelledby="rooms-title">
      <div className="wrap">
        <div className={styles.roomsHead}>
          <h2 id="rooms-title" className={styles.h2} data-split>
            Two ways to stay
          </h2>
          <p className="muted">
            Explore our deluxe and executive rooms.
          </p>
        </div>

        {roomTypes.map((r, i) => (
          <article key={r.id} className={styles.room} data-flip={i % 2 === 1} aria-labelledby={`room-${r.id}`}>
            <Frame
              image={r.image}
              ratio="3 / 2"
              parallax={10}
              sizes="(max-width: 900px) 100vw, 58vw"
              className={styles.roomImage}
            />
            <div className={styles.roomText}>
              <h3 id={`room-${r.id}`} className={styles.h3} data-split>
                {r.name}
              </h3>
              <p>{r.body}</p>
              <ul className={styles.details}>
                {r.details.map((d) => (
                  <li key={d}>
                    <span className={styles.rule} data-rule aria-hidden="true" />
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Dine() {
  return (
    <section id="dine" className={`${styles.dine} on-dark`} aria-labelledby="dine-title">
      <div className={`wrap ${styles.dineGrid}`}>
        <div className={styles.dineText}>
          <h2 id="dine-title" className={styles.h2} data-split>
            {site.restaurantName}
          </h2>
          <p className={styles.lead}>
            The Crown Palace kitchen serves hotel guests and diners from across the city.
          </p>
          <ul className={styles.kitchen}>
            {kitchen.map((k) => (
              <li key={k.name}>
                <span className={styles.ruleDark} data-rule aria-hidden="true" />
                <span className={styles.kName}>{k.name}</span>
                <span className="muted">{k.detail}</span>
              </li>
            ))}
          </ul>
          <p className={`muted ${styles.small}`}>
            Crown Palace is an alcohol-free hotel.
          </p>
        </div>
        <Frame
          image={images.restaurant}
          ratio="3 / 4"
          parallax={12}
          sizes="(max-width: 900px) 90vw, 38vw"
          className={styles.dineTall}
        />
      </div>
      <div className={`wrap ${styles.dineWide}`}>
        <Frame image={images.plate} ratio="21 / 9" wipe sizes="100vw" position="50% 55%" />
      </div>
    </section>
  );
}
