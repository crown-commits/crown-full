# Crown Palace

Crown Palace is a hotel website, event ticketing system and staff dashboard for Crown Palace in Sagar, Madhya Pradesh. Guests can explore the hotel’s rooms and dining, browse upcoming events and book tickets. Staff can publish events, review sales and check guests in.

- [Apps and architecture](#apps-and-architecture)
- [What’s included](#whats-included)
- [Booking and check-in](#booking-and-check-in)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Cloudflare R2](#cloudflare-r2)
- [Razorpay](#razorpay)
- [Deploy](#deploy)
- [Import existing data](#import-existing-data)
- [API reference](#api-reference)
- [Verification](#verification)
- [Project map and assets](#project-map-and-assets)

## Apps and architecture

| App | Directory | Default local address | Stack |
| --- | --- | --- | --- |
| Public website | Repository root | `http://localhost:3000` | Next.js, React, TypeScript and CSS Modules |
| Staff dashboard | [`admin/`](admin) | `http://localhost:3001/admin/events` | Next.js, React, TypeScript and TipTap |
| Booking API | [`backend/`](backend) | `http://127.0.0.1:5000` | Express, TypeScript and the MongoDB Node.js driver |

Each app has its own `package.json`, lockfile and environment settings. The Next.js apps use the API for data and forward their browser requests through same-origin routes. The backend owns ticket inventory, payment verification, staff authentication, and MongoDB and R2 access. MongoDB transactions protect ticket inventory when requests arrive together.

```mermaid
flowchart LR
    Guest[Guest browser] --> Public[Public Next.js website]
    Staff[Staff browser] --> Admin[Admin Next.js dashboard]
    Public --> API[Express API]
    Admin --> API
    API --> Mongo[(MongoDB)]
    API --> R2[(Cloudflare R2)]
    Staff -. Presigned media upload .-> R2
    Guest -. Checkout .-> Pay[Razorpay]
    API <--> Pay
```

## What’s included

### Guest website

| Route | What guests can do |
| --- | --- |
| `/` | Explore the hotel, rooms and dining. See the featured event when one is available. |
| `/events` | Browse upcoming events, prices and ticket availability. See the featured event and countdown. |
| `/events/[slug]` | Open a shareable event page with its schedule, programme, gallery, ticket options and hotel directions. Book from the page or use the mobile booking bar. |
| `/tickets/[ref]?k=…` | Reopen private QR passes, add the event to a calendar or print the tickets. |

The events calendar and individual event pages have a copper-and-gold **Holo Mosaic** divider that reacts to pointer movement and clicks. The mosaic has a static fallback for reduced motion and browsers without WebGL. The calendar has a fireworks hero, and individual event pages can use champagne gold, rose pink or jade green artwork without an uploaded cover.

Event music starts on arrival when the browser allows audible autoplay. When it requires a gesture, music starts on the first click, tap or key press. The music toggle remembers a guest’s choice for the browser session. [Browser autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)

Issued passes use **TearTicket** for a perforated keepsake that guests can detach by dragging or using the keyboard, then restore. The keepsake interaction is local to the page. The admission QR and ticket code stay on the main pass. The QR is available in the print layout and in the server-rendered page.

The public site forwards `/admin/*` links to the separate dashboard and preserves the query string on existing check-in links.

### Staff dashboard

| Route | What staff can do |
| --- | --- |
| `/admin/events` | Create, edit, preview, publish, feature, cancel or delete events. Copy the public link and review per-event inventory and orders. |
| `/admin/sales` | Review payments received, paid tickets sold, passes issued and check-ins. Filter by event or order status and search by guest, order reference or ticket code. |
| `/admin/check-in` | Open a guest’s QR link or enter the printed ticket code to check in each pass. |

The event editor covers the title, page address, schedule, category, descriptions, highlights, guest information, cover and gallery. It supports up to 12 reorderable rich-text sections and 12 ticket tiers per event. Staff can set a tier’s price, capacity, people admitted per ticket and maximum per order. Event times use India Standard Time.

Staff sign in with the configured password and receive a 12-hour session. Draft previews expire after 30 minutes. Published pages work with a direct link. Deleting an event removes its public page and stops sales for it. Its order history stays available in the sales dashboard.

## Booking and check-in

1. A guest selects ticket quantities and enters contact details. The API checks capacity and order limits against MongoDB. The overall limit is 10 tickets per order.
2. A free order issues its QR passes immediately. Paid orders add 18% GST to the ticket prices, and the API records the subtotal, GST and total on the order. Razorpay charges the GST-inclusive total in INR and shows the breakdown in the checkout description. The rate is `GST_PERCENT` in [`backend/src/lib/gst.ts`](backend/src/lib/gst.ts), mirrored for display in [`src/lib/pricing.ts`](src/lib/pricing.ts). The API holds the inventory for up to 15 minutes while the guest pays.
3. The API verifies the checkout signature and confirms the captured payment before issuing passes. The status check and signed webhook can reconcile an order when the guest closes the checkout page.
4. The guest opens their private link and shows the QR at the entrance. The QR points to the admin check-in page. Staff can enter the code manually and see the number of guests admitted. A repeat scan shows the original check-in time.

## Run locally

Use Node.js 22 LTS or newer, npm and a MongoDB Atlas cluster or local MongoDB replica set.

Install dependencies from the repository root.

```sh
npm ci
npm --prefix admin ci
npm --prefix backend ci
```

Create the local environment files from the examples below and set `MONGODB_URI` on the backend. Start the API first, then run the website and dashboard in separate terminals. Run all three commands from the repository root.

```sh
npm --prefix backend run dev
npm run dev
npm --prefix admin run dev
```

Open the website on port 3000 and the dashboard on port 3001. Check `http://127.0.0.1:5000/api/health` to verify the API can reach MongoDB. Development staff sign-in uses `crownpalace-dev` when `ADMIN_PASSWORD` is empty. A free event using theme artwork lets you try publishing, booking and check-in with just MongoDB configured.

## Environment variables

| File to configure | What belongs there | Template |
| --- | --- | --- |
| Root `.env.local` | `BACKEND_URL`, `PUBLIC_SITE_URL` and `ADMIN_URL` | [Public app example](.env.example) |
| `admin/.env.local` | `BACKEND_URL` and `PUBLIC_SITE_URL` | [Admin app example](admin/.env.example) |
| `backend/.env` | MongoDB, staff credentials, media storage, payment and email settings | [Backend example](backend/.env.example) |

`BACKEND_URL` is the API origin. `PUBLIC_SITE_URL` sets the public origin for social previews and copied event links. `ADMIN_URL` sets the staff origin embedded in ticket QR codes and legacy admin redirects. Use full origins with the scheme and port where applicable.

| Backend variable | Purpose |
| --- | --- |
| `MONGODB_URI` and `MONGODB_DB` | Replica set connection string and database name. The database name defaults to `crown_palace`. |
| `ADMIN_PASSWORD` and `SESSION_SECRET` | Staff password and secret used to sign staff sessions and draft previews. Use a long random signing secret in production. |
| `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` | Cloudflare R2 bucket and credentials for event uploads. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` | Razorpay checkout credentials and webhook signing secret. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `PUBLIC_SITE_URL` | Enable booking emails. Set the sender to an address on a verified Resend domain and the URL to the public website origin. |
| `PORT` and `HOST` | API port and bind address. They default to `5000` and `0.0.0.0`. |
| `TRUST_PROXY_HOPS` | Number of trusted proxies in front of the API, when applicable. |

Keep real secrets in the backend environment or the hosting provider’s secret settings. The examples use placeholder values.

Guests who provide an email receive their QR tickets after a free booking or a confirmed payment. For an unfinished paid checkout, the backend waits until the 15-minute hold ends and rechecks Razorpay before sending a reminder. [Resend sender setup](https://resend.com/docs/knowledge-base/how-do-I-create-an-email-address-or-sender-in-resend)

## Cloudflare R2

Use a private bucket and an Object Read & Write token scoped to that bucket. The API issues ten-minute URLs for direct browser uploads. It validates the uploaded file metadata, moves the file from `staging/` to `events/` and serves it through `/event-media/:key`. Video responses support byte ranges for seeking.

An event can use a bundled image, an uploaded image or theme artwork for its cover. Galleries are optional and support up to 12 images and videos. Supported image formats are JPEG, PNG, WebP, AVIF and GIF up to 15 MB each. Supported video formats are MP4 and WebM up to 100 MB each.

In the bucket CORS settings, allow the staff dashboard origins that will upload files. Replace the example production origin with your admin origin.

```json
[
  {
    "AllowedOrigins": ["http://localhost:3001", "https://staff.example.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type", "Content-Length"],
    "MaxAgeSeconds": 3600
  }
]
```

An R2 lifecycle rule can clear abandoned uploads under `staging/` after one day. [R2 upload URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) · [R2 bucket CORS](https://developers.cloudflare.com/r2/buckets/cors/)

## Razorpay

Set the checkout keys and webhook secret in the backend environment. In Razorpay, send `payment.captured` and `order.paid` to `https://<api-origin>/api/razorpay/webhook`. Use test credentials for staging. The booking flow shows pending, paid, cancelled, expired or refunded order statuses as recorded by the API. Staff can look up payment references in **Sales & tickets**.

## Deploy

1. Deploy [`backend/`](backend) first with `npm ci --omit=dev` and `npm start`. Supply the MongoDB URI and the backend environment settings in your hosting provider. Verify `/api/health` on the deployed API.
2. Deploy the public app from the repository root and the staff app from [`admin/`](admin). Run `npm ci`, `npm run build` and `npm start` in each deployment. Set the API and frontend origins before building so Next.js can configure its routing.
3. Use HTTPS for the production dashboard. The production staff session cookie is secure. Set `TRUST_PROXY_HOPS` to match the actual proxy setup. Give each Next.js app its own port when they share a host.
4. Add the deployed dashboard origin to the R2 bucket CORS settings and configure the Razorpay webhook on the deployed API. Verify a share link, a test booking and a QR check-in using the deployed origins.

## Import existing data

From `backend/`, run the importer with the legacy JSON file. It adds missing ticketed events and orders. Existing MongoDB records stay in place.

```sh
npm run import:legacy -- ../data/bookings.json
```

For a demo or staging database, add `--include-demo`. The root `npm run seed:demo` command can generate a legacy sample file if needed. The importer uses the backend’s configured MongoDB database. It can also migrate old local event uploads from an `event-media/` folder alongside the JSON file when R2 is configured.

## API reference

The following paths are on the Express API origin. Private buyer reads use an order token. Staff routes use the signed staff session.

| Area | Main endpoints |
| --- | --- |
| Health | `GET /api/health` |
| Event catalogue | `GET /api/events` and `GET /api/events/:slug` |
| Checkout | `POST /api/orders`, `POST /api/orders/verify`, `POST /api/orders/cancel` and `GET /api/orders/status` |
| Issued passes | `GET /api/tickets/:ref` and `GET /api/orders/ics` |
| Staff | `/api/staff/session`, `/api/staff/dashboard` and `/api/staff/events/*` |
| Gateway and media | `POST /api/razorpay/webhook` and `GET /event-media/:key` |

## Verification

Run these checks from the repository root.

```sh
npm run build
npm --prefix admin run build
npm --prefix backend run typecheck
```

The project was exercised with a local MongoDB replica set, an S3 fixture for the R2 upload flow and a local Razorpay test double. Browser and API checks covered draft publishing, share links, optional-media pages, photo and video uploads, free and paid orders, competition for the last ticket, QR check-in and preserving sales after event deletion. Holo Mosaic and TearTicket were checked on desktop and mobile, including reduced motion, keyboard controls and printed QR readability.

For staging, run the upload and checkout flows with your actual R2 bucket and Razorpay test credentials. Confirm that the copied event link uses the public domain and the QR uses the staff domain.

## Project map and assets

| Path | What to find |
| --- | --- |
| [`src/app/`](src/app) | Public pages for the hotel, events and tickets |
| [`src/components/events/`](src/components/events) | Countdown, checkout, music controls and React Bits components |
| [`src/content/`](src/content) | Hotel content and bundled photography references |
| [`admin/src/app/admin/`](admin/src/app/admin) | Event editor, sales and check-in |
| [`backend/src/`](backend/src) | Public and staff API routes, media, payments and booking rules |
| [`backend/src/lib/store.ts`](backend/src/lib/store.ts) | MongoDB collections and transaction handling |
| [`backend/scripts/import-legacy.ts`](backend/scripts/import-legacy.ts) | Legacy data and media migration |
| [`components.json`](components.json) | React Bits registry configuration for shadcn |

GSAP and Lenis power the hotel site’s scroll effects. Motion powers the keepsake animation, and the `qrcode` package renders each admission QR. The hotel image catalogue tracks the bundled photos and placeholders. [Design notes](DESIGN.md) · [Image catalogue](src/content/images.ts) · [Event soundtrack](public/audio/crown-after-dark.wav)

Holo Mosaic and TearTicket use the React Bits JS/CSS variants installed through shadcn. Their license notices are stored with the source. [Holo Mosaic](https://www.reactbits.dev/backgrounds/holo-mosaic) · [TearTicket](https://reactbits.dev/c/micro/tear-ticket) · [Holo Mosaic license](src/components/events/holo-mosaic/LICENSE.md) · [TearTicket license](src/components/events/tear-ticket/LICENSE.md)

### Fireworks artwork

The calendar’s hero artwork was generated with built-in ImageGen. [Fireworks artwork](public/images/events/celebration-hero.webp)

<details>
<summary>ImageGen prompt</summary>

> Use case: photorealistic-natural. Asset type: landscape 16:9 hero background for a luxury hotel's celebration and event ticketing page in Sagar, India. Cinematic editorial night photograph of a spectacular gold-champagne chrysanthemum firework exploding above an elegant open-air hotel lawn with warm festoon lights and hints of palm silhouettes at the bottom right. Place the main detailed burst around 70% across and 36% from top, clusters of fine falling sparks on the right, with the left half almost empty smooth near-black oxblood night sky to accommodate a very large white serif headline. The entire bottom edge eases into near-black wine tones. Restrained deep plum, burgundy, and amber color grading, warm real film grain, believable night photography, rich but elegant. No people in foreground, no signage, no text, no symbols, no panels, no watermark.

</details>
