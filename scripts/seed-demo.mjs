// Creates a legacy JSON sample with ticketed events and sales marked as demo data.
import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "bookings.json");
const reset = process.argv.includes("--reset");
const force = process.argv.includes("--force");

let existing = {};
try {
  existing = JSON.parse(await fs.readFile(FILE, "utf8"));
} catch {}

const keep = (list) => (list ?? []).filter((x) => x.source !== "demo");
const real = {
  ...existing,
  events: keep(existing.events),
  orders: keep(existing.orders),
};
const realCount = real.events.length + real.orders.length;

if (reset) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(real, null, 2));
  console.log(
    `Removed demo data. Kept ${real.events.length} event(s) and ${real.orders.length} ticket order(s).`,
  );
  process.exit(0);
}

if (realCount && !force) {
  console.error(`${FILE} already holds real data. Pass --force to add demo data anyway.`);
  process.exit(1);
}

const now = new Date().toISOString();
const token = () => crypto.randomBytes(12).toString("base64url");
const code = () => Array.from(crypto.randomBytes(4), (b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");

// ───────── Ticketed events (placeholders: titles, prices and programmes are illustrative) ─────────
const tier = (id, name, price, admits, capacity, maxPerOrder, note = null) => ({ id, name, price, admits, capacity, maxPerOrder, note });
const event = (e) => ({ status: "published", featured: false, createdAt: now, updatedAt: now, source: "demo", ...e });

const events = [
  event({
    id: "evt_sufi_2612",
    slug: "an-evening-of-sufi-music",
    title: "An Evening of Sufi Music",
    category: "Live music",
    theme: "rose",
    teaser: "Qawwali and Sufi poetry in the Banquet Hall, with a live ensemble and dinner after the performance.",
    description: [
      "A live ensemble performs qawwali and Sufi kalaam across two sets, with a short interval for chai.",
      "Dinner is served in the hall after the second set, so you can stay and talk long after the music ends.",
    ],
    highlights: ["Two sets with a live ensemble", "Chai and snacks in the interval", "Dinner after the performance"],
    goodToKnow: [
      "Doors open at 7 pm and the first set begins at 7:30.",
      "Front-row seats are reserved; standard seating is first come.",
      "Crown Palace is alcohol-free.",
    ],
    startsAt: "2026-12-19T19:30:00+05:30",
    endsAt: "2026-12-19T23:00:00+05:30",
    image: { src: "/images/events/sufi-night.jpg", alt: "A stage lit in warm light above a crowd", width: 2400, height: 1590 },
    tiers: [
      tier("standard", "Standard seat", 799, 1, 300, 10),
      tier("front", "Front rows", 1499, 1, 60, 6, "Reserved seats in the first five rows"),
    ],
  }),
  event({
    id: "evt_nye_2027",
    slug: "new-years-eve-2027",
    title: "New Year's Eve on the Lawn",
    category: "New Year’s Eve",
    teaser: "A long dinner under the lights, a live band until midnight, and the countdown to 2027 on the lawn.",
    description: [
      "Ring in 2027 at Crown Palace. The lawn is set with long tables under strings of light; the kitchen serves a dinner buffet from 9 pm, and a live band plays from the start of the evening until well past the countdown.",
      "At midnight the lights drop for the countdown and fireworks over the lawn. Families are welcome.",
    ],
    highlights: [
      "Live band from 8 pm",
      "Dinner buffet from 9 pm, vegetarian and non-vegetarian",
      "Mocktail and dessert counters",
      "Countdown and fireworks at midnight",
    ],
    goodToKnow: [
      "Gates open at 7:30 pm. Show the QR code on your ticket at the entrance.",
      "It gets cold on the lawn after 10 pm; bring a shawl.",
      "Crown Palace is alcohol-free. Parking is on site.",
    ],
    startsAt: "2026-12-31T20:00:00+05:30",
    endsAt: "2027-01-01T00:30:00+05:30",
    featured: true,
    image: { src: "/images/events/new-year-eve.jpg", alt: "A single golden firework opening against a dark sky", width: 1800, height: 2700 },
    tiers: [
      tier("single", "Single", 2499, 1, 200, 10),
      tier("couple", "Couple", 4499, 2, 120, 5),
      tier("family", "Family table for four", 7999, 4, 40, 3, "A reserved table near the stage"),
    ],
  }),
  event({
    id: "evt_food_2701",
    slug: "flavours-of-bundelkhand",
    title: "Flavours of Bundelkhand",
    category: "Food festival",
    theme: "jade",
    teaser: "Three days of Bundeli home cooking on the lawn, from gakkad and bharta to bafauri, with music in the evenings.",
    description: [
      "Cooks from across the region join our kitchen for three days of food you rarely find on a restaurant menu.",
      "Every day pass includes a tasting plate. More is sold at the counters through the day.",
    ],
    highlights: ["Live counters from noon to 10 pm", "A tasting plate with every day pass", "Folk music in the evenings"],
    goodToKnow: [
      "A day pass is good for one entry on any of the three days.",
      "Children under 10 enter free, but each needs a free pass.",
      "Crown Palace is alcohol-free.",
    ],
    startsAt: "2027-01-08T12:00:00+05:30",
    endsAt: "2027-01-10T22:00:00+05:30",
    image: { src: "/images/events/food-festival.jpg", alt: "Paratha, curry in a brass pan and small bowls of spices", width: 2200, height: 1467 },
    tiers: [
      tier("day", "Day pass", 299, 1, 1500, 10),
      tier("child", "Child under 10", 0, 1, 400, 6, "Free, one per child"),
    ],
  }),
  event({
    id: "evt_lohri_2701",
    slug: "lohri-by-the-fire",
    title: "Lohri by the Fire",
    category: "Festival",
    teaser: "A bonfire on the lawn, dhol, rewari and gajak, and a Punjabi dinner for the coldest week of January.",
    description: [
      "Celebrate Lohri around a bonfire on the lawn, with dhol players, sweets passed around the fire and a Punjabi dinner served from 8 pm.",
    ],
    highlights: ["Bonfire and dhol from 7 pm", "Rewari, gajak, popcorn and peanuts", "Sarson ka saag, makki di roti and more at dinner"],
    goodToKnow: ["Dress warm; the lawn is open-air.", "Crown Palace is alcohol-free."],
    startsAt: "2027-01-13T19:00:00+05:30",
    endsAt: "2027-01-13T23:00:00+05:30",
    image: { src: "/images/events/lohri.jpg", alt: "Guests in cane chairs around a fire at dusk", width: 2400, height: 1350 },
    tiers: [
      tier("adult", "Adult, with dinner", 1199, 1, 250, 10),
      tier("child", "Child 5 to 12, with dinner", 599, 1, 100, 6),
    ],
  }),
];

// A few demo sales so availability looks real.
const sold = (ref, eventId, items) => {
  const tickets = items.flatMap((it) => Array.from({ length: it.qty }, () => ({ code: `CPT-${code()}-${code()}`, tierId: it.tierId, tierName: it.name, admits: it.admits, checkedInAt: null })));
  return {
    ref: `DEMO-T${ref}`, token: token(), eventId, items, amount: items.reduce((n, i) => n + i.price * i.qty, 0),
    name: "Demo buyer", phone: "+910000000000", email: null, status: "paid", razorpayOrderId: null, razorpayPaymentId: null,
    holdExpiresAt: now, paidAt: now, tickets, needsReview: false, createdAt: now, updatedAt: now, source: "demo",
  };
};

const orders = [
  sold("1", "evt_sufi_2612", [{ tierId: "front", name: "Front rows", price: 1499, admits: 1, qty: 52 }]),
  sold("2", "evt_sufi_2612", [{ tierId: "standard", name: "Standard seat", price: 799, admits: 1, qty: 140 }]),
  sold("3", "evt_nye_2027", [
    { tierId: "single", name: "Single", price: 2499, admits: 1, qty: 86 },
    { tierId: "couple", name: "Couple", price: 4499, admits: 2, qty: 71 },
    { tierId: "family", name: "Family table for four", price: 7999, admits: 4, qty: 31 },
  ]),
];

await fs.mkdir(DATA_DIR, { recursive: true });
await fs.writeFile(
  FILE,
  JSON.stringify(
    {
      ...real,
      events: [...real.events, ...events],
      orders: [...real.orders, ...orders],
    },
    null,
    2,
  ),
);
console.log(
  `Wrote ${events.length} ticketed events and ${orders.length} ticket orders to ${FILE}. To clear the demo records, run npm run reset:data.`,
);
