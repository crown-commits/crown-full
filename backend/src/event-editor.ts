import { randomUUID } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import { eventCovers, eventMediaKey, eventMediaPrefix, eventThemes, istWallTime } from "./lib/event-media";
import { availability, MAX_TICKETS_PER_ORDER, OrderError, orderState } from "./lib/events";
import { mutateDB } from "./lib/store";
import type { EventImage, EventTheme, TicketedEvent, TicketTier } from "./lib/types";
import { eventMediaMime } from "./event-images";

type Fields = Record<string, unknown>;
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const object = (value: unknown): Fields => value && typeof value === "object" && !Array.isArray(value) ? value as Fields : {};

function required(value: unknown, name: string, max: number) {
  const field = text(value);
  if (!field || field.length > max) throw new OrderError(`${name} must be between 1 and ${max} characters.`, 422);
  return field;
}

function number(value: unknown, name: string, min: number, max: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new OrderError(`${name} must be a whole number from ${min} to ${max}.`, 422);
  }
  return value;
}

function date(value: unknown, name: string) {
  const local = text(value);
  const iso = `${local}:00+05:30`;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) || !Number.isFinite(Date.parse(iso)) || istWallTime(iso) !== local) {
    throw new OrderError(`Enter a valid ${name} in India Standard Time.`, 422);
  }
  return iso;
}

function lines(raw: unknown, max: number, length: number, name: string) {
  const values = Array.isArray(raw) ? raw.map(text).filter(Boolean) : [];
  if (values.length > max || values.some((value) => value.length > length)) {
    throw new OrderError(`${name} allows up to ${max} entries of ${length} characters each.`, 422);
  }
  return values;
}

function eventImage(raw: unknown, previous: EventImage[], name: string): EventImage {
  const value = object(raw);
  const src = text(value.src);
  const original = [...eventCovers, ...previous].find((item) => item.src === src);
  const isUpload = src.startsWith(eventMediaPrefix) && eventMediaKey.test(src.slice(eventMediaPrefix.length));
  if (!original && !isUpload) throw new OrderError(`Choose an image for ${name}.`, 422);
  return {
    src,
    kind: isUpload && eventMediaMime(src)?.startsWith("video/") ? "video" : "image",
    alt: required(value.alt, `Image description for ${name}`, 180),
    width: original?.width ?? number(value.width, "Image width", 1, 2000),
    height: original?.height ?? number(value.height, "Image height", 1, 2000),
    focus: value.focus === "top" || value.focus === "bottom" ? value.focus : "center",
  };
}

function eventSections(raw: unknown): NonNullable<TicketedEvent["sections"]> {
  const sections = Array.isArray(raw) ? raw : [];
  if (sections.length > 12) throw new OrderError("Add up to twelve event sections.", 422);
  return sections.map((value, index) => {
    const section = object(value);
    const title = required(section.title, `Section ${index + 1} title`, 100);
    const html = sanitizeHtml(required(section.html, `Section ${index + 1} description`, 14_000), {
      allowedTags: ["p", "br", "h2", "h3", "h4", "strong", "em", "s", "u", "blockquote", "ul", "ol", "li", "a", "hr", "code", "pre"],
      allowedAttributes: { a: ["href", "rel"], ol: ["start"] },
      allowedSchemes: ["http", "https", "mailto"],
      allowProtocolRelative: false,
      transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }) },
    });
    if (!sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;|&#160;/g, "").trim()) {
      throw new OrderError(`Add a description for “${title}”.`, 422);
    }
    return { id: randomUUID(), title, html };
  });
}

export function saveEvent(id: string | undefined, raw: unknown) {
  const body = object(raw);
  const title = required(body.title, "Event title", 100);
  const slug = required(body.slug, "Page address", 90);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new OrderError("Use lowercase letters, numbers and single hyphens in the page address.", 422);
  }
  const startsAt = date(body.startsAt, "start date and time");
  const endsAt = date(body.endsAt, "end date and time");
  if (Date.parse(endsAt) <= Date.parse(startsAt)) throw new OrderError("The event must end after it starts.", 422);
  const status = body.status;
  if (status !== "draft" && status !== "published" && status !== "cancelled") {
    throw new OrderError("Choose an event status.", 422);
  }
  const theme = eventThemes.find(({ id }) => id === body.theme)?.id ?? "gold";
  const category = text(body.category);
  if (category.length > 40) throw new OrderError("Use up to 40 characters for the category.", 422);
  const teaser = required(body.teaser, "Short description", 280);
  const description = lines(body.description, 10, 1000, "Event description");
  const highlights = lines(body.highlights, 10, 160, "Highlights");
  const goodToKnow = lines(body.goodToKnow, 10, 160, "Guest information");
  const featured = body.featured === true && status !== "cancelled";
  const sections = eventSections(body.sections);

  return mutateDB((db) => {
    const existing = db.events.find((item) => item.id === id);
    if (id && (!existing || existing.deletedAt)) throw new OrderError("Event not found.", 404);
    if (existing && existing.updatedAt !== body.updatedAt) {
      throw new OrderError("Someone saved changes to this event. Reload the dashboard before editing again.");
    }
    if (db.events.some((item) => item.slug === slug && item.id !== id)) {
      throw new OrderError("This page address already belongs to another event.");
    }
    const orders = db.orders.filter((item) => item.eventId === id);
    if (existing && (existing.status !== "draft" || orders.length) && slug !== existing.slug) {
      throw new OrderError("The page address is fixed once an event has been published or received bookings.");
    }
    if (existing?.status !== "draft" && existing && status === "draft") {
      throw new OrderError("Choose Published or Cancelled for an event that has gone live.");
    }
    if (status === "published" && existing?.status !== "published" && Date.parse(endsAt) <= Date.now()) {
      throw new OrderError("Choose a future end time before publishing this event.", 422);
    }

    const previousImages = existing ? [...(existing.image ? [existing.image] : []), ...(existing.gallery ?? [])] : [];
    const image = body.image ? eventImage(body.image, previousImages, "the cover") : undefined;
    if (image?.kind === "video") throw new OrderError("Choose an image for the cover. Videos can go in the gallery.", 422);
    const rawGallery = Array.isArray(body.gallery) ? body.gallery : [];
    if (rawGallery.length > 12) throw new OrderError("Add up to twelve gallery items.", 422);
    const gallery = rawGallery.map((item, index) => eventImage(item, previousImages, `gallery item ${index + 1}`));
    const rawTiers = Array.isArray(body.tiers) ? body.tiers : [];
    if (rawTiers.length > 12 || (status === "published" && rawTiers.length === 0)) {
      throw new OrderError("Published events need between one and twelve ticket tiers.", 422);
    }

    const previousTiers = new Map(existing?.tiers.map((item) => [item.id, item]));
    const tiers: TicketTier[] = rawTiers.map((rawTier, i) => {
      const tier = object(rawTier);
      const key = text(tier.id);
      const label = `Tier ${i + 1}`;
      const note = text(tier.note);
      if (note.length > 160) throw new OrderError(`${label} notes can have up to 160 characters.`, 422);
      return {
        id: previousTiers.has(key) ? key : `tier_${randomUUID()}`,
        name: required(tier.name, `${label} name`, 80),
        price: number(tier.price, `${label} price`, 0, 100_000),
        admits: number(tier.admits, `${label} people per ticket`, 1, 100),
        capacity: number(tier.capacity, `${label} capacity`, 0, 100_000),
        maxPerOrder: number(tier.maxPerOrder, `${label} maximum per order`, 1, MAX_TICKETS_PER_ORDER),
        note: note || null,
      };
    });
    if (new Set(tiers.map((item) => item.id)).size !== tiers.length) {
      throw new OrderError("Each ticket tier must appear only once.", 422);
    }
    if (existing) {
      const inventory = availability(db, existing);
      for (const tier of existing.tiers) {
        const committed = inventory[tier.id].sold + inventory[tier.id].held;
        const saved = tiers.find((item) => item.id === tier.id);
        const hasOrders = orders.some((order) => order.items.some((item) => item.tierId === tier.id));
        if (hasOrders && !saved) throw new OrderError(`${tier.name} has booking history. Keep its tier and adjust capacity instead.`);
        if ((saved?.capacity ?? 0) < committed) {
          throw new OrderError(`${tier.name} already has ${committed} sold or held passes. Set capacity to at least ${committed}.`);
        }
      }
    }

    const stamp = Math.max(Date.now(), existing ? Date.parse(existing.updatedAt) + 1 : 0);
    const now = new Date(stamp).toISOString();
    const dateOnly = body.dateOnly === true || (body.dateOnly !== false && existing?.dateOnly &&
      existing.startsAt === startsAt && existing.endsAt === endsAt);
    const saved: TicketedEvent = {
      id: existing?.id ?? `event_${randomUUID()}`, title, slug, startsAt, endsAt, status, teaser, description,
      highlights, goodToKnow, image, gallery, tiers, featured, category, theme: theme as EventTheme, sections,
      createdAt: existing?.createdAt ?? now, updatedAt: now, source: existing?.source ?? "admin",
      ...(dateOnly && { dateOnly: true }),
    };
    if (featured && status === "published") {
      for (const event of db.events) {
        if (event.id !== id && event.featured && event.status === "published") {
          event.featured = false;
          event.updatedAt = new Date(Math.max(stamp, Date.parse(event.updatedAt) + 1)).toISOString();
        }
      }
    }
    if (existing) Object.assign(existing, saved);
    else db.events.push(saved);
    return saved;
  });
}

export function deleteEvent(id: string, updatedAt: unknown) {
  return mutateDB((db) => {
    const event = db.events.find((item) => item.id === id);
    if (!event) throw new OrderError("Event not found.", 404);
    if (event.deletedAt) return;
    if (event.updatedAt !== updatedAt) throw new OrderError("This event changed. Reload the dashboard before deleting it.");
    event.deletedAt = new Date().toISOString();
    event.updatedAt = event.deletedAt;
    event.featured = false;
  });
}

export function checkInTicket(code: string) {
  return mutateDB((db) => {
    const order = db.orders.find((item) => item.tickets.some((ticket) => ticket.code === code));
    const ticket = order?.tickets.find((item) => item.code === code);
    const event = db.events.find((item) => item.id === order?.eventId);
    if (!order || !ticket || !event) throw new OrderError("Ticket not found.", 404);
    if (orderState(order) !== "paid" || event.status !== "published" || event.deletedAt) {
      throw new OrderError("This ticket is unavailable for admission.");
    }
    const already = Boolean(ticket.checkedInAt);
    ticket.checkedInAt ??= new Date().toISOString();
    if (!already) order.updatedAt = ticket.checkedInAt;
    return {
      already, checkedInAt: ticket.checkedInAt, admit: ticket.admits, tier: ticket.tierName,
      name: order.name, event: event.title, ref: order.ref,
    };
  });
}

