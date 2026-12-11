"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { rupees } from "@/lib/dates";
import { eventCovers, eventThemes, isEventUpload, istWallTime } from "@/lib/event-media";
import type { TierAvailability } from "@/lib/backend";
import type { EventImage, TicketedEvent, TicketTier } from "@/lib/types";
import RichTextEditor from "./RichTextEditor";
import styles from "./staff.module.css";

type Draft = ReturnType<typeof eventForm>;
type Stats = { sold: number; held: number; revenue: number; checkedIn: number };

function eventForm(event?: TicketedEvent) {
  return {
    id: event?.id,
    updatedAt: event?.updatedAt,
    title: event?.title ?? "",
    slug: event?.slug ?? "",
    category: event?.category ?? "",
    teaser: event?.teaser ?? "",
    startsAt: istWallTime(event?.startsAt ?? ""),
    endsAt: istWallTime(event?.endsAt ?? ""),
    description: event?.description.join("\n") ?? "",
    highlights: event?.highlights.join("\n") ?? "",
    goodToKnow: event?.goodToKnow.join("\n") ?? "",
    theme: event?.theme ?? "gold",
    featured: event?.featured ?? false,
    image: event?.image ?? null,
    gallery: event?.gallery ?? [],
    sections: event?.sections ?? [],
    status: event?.status ?? "draft",
    tiers: event?.tiers ?? [],
  };
}

function slugify(text: string) {
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").slice(0, 90).replace(/^-|-$/g, "");
}

function PreviewImage({ image, sizes }: { image: EventImage; sizes: string }) {
  return <Image src={image.src} alt={image.alt} fill sizes={sizes} unoptimized={isEventUpload(image.src)}
    style={{ objectFit: "cover", objectPosition: image.focus ?? "center" }} />;
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Could not reach the events server. Try again.");
  return payload as T;
}

export default function EventEditor({ event, saved, today, stats, inventory, siteUrl }: {
  event: TicketedEvent | undefined;
  saved: boolean;
  today: string;
  stats: Stats;
  inventory: TierAvailability;
  siteUrl: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState(() => eventForm(event));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"cover" | "gallery" | null>(null);
  const [saveMessage, setSaveMessage] = useState(saved ? "Event saved." : "");
  const [saveError, setSaveError] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [shareStatus, setShareStatus] = useState("");
  const tierCount = useRef(0);
  const sectionCount = useRef(0);
  const slugTouched = useRef(Boolean(event));
  const locked = !!event && event.status !== "draft";
  const cover = form.image;
  const pageUrl = event && `${siteUrl}/events/${encodeURIComponent(event.slug)}`;

  function set<K extends keyof Draft>(field: K, value: Draft[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setSaveMessage("");
  }

  function updateTier(id: string, patch: Partial<TicketTier>) {
    set("tiers", form.tiers.map((tier) => tier.id === id ? { ...tier, ...patch } : tier));
  }

  function updateSection(id: string, patch: Partial<Draft["sections"][number]>) {
    setForm((current) => ({ ...current, sections: current.sections.map((section) => section.id === id ? { ...section, ...patch } : section) }));
    setSaveMessage("");
  }

  function moveSection(from: number, to: number) {
    const next = [...form.sections];
    [next[from], next[to]] = [next[to], next[from]];
    set("sections", next);
  }

  async function copyPageLink() {
    if (!pageUrl) return;
    try {
      await navigator.clipboard.writeText(pageUrl);
      setShareStatus("Page link copied.");
    } catch {
      setShareStatus("Select and copy the link below.");
    }
  }

  async function removeEvent() {
    if (!event || saving || !window.confirm(`Delete “${event.title}”? Its page will be removed and order history will stay in Sales.`)) return;
    setSaving(true);
    setSaveError("");
    try {
      await request<unknown>(`/api/staff/events/${event.id}`, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updatedAt: form.updatedAt }),
      });
      router.replace("/admin/events");
      router.refresh();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "The event could not be deleted.");
      setSaving(false);
    }
  }

  function changeTitle(title: string) {
    setForm((current) => ({ ...current, title, slug: slugTouched.current ? current.slug : slugify(title) }));
    setSaveMessage("");
  }

  async function addImages(files: File[], kind: "cover" | "gallery") {
    if (!files.length || uploading || saving) return;
    const remaining = kind === "cover" ? 1 : 12 - form.gallery.length;
    if (files.length > remaining) {
      setMediaError(kind === "cover" ? "Choose one cover image." : `You can add ${remaining} more gallery photos.`);
      return;
    }
    setUploading(kind);
    setMediaError("");
    setSaveMessage("");
    try {
      for (const file of files) {
        const headers = { "Content-Type": "application/json" };
        const target = await request<{ key: string; url: string; contentType: string }>("/api/staff/events/media", {
          method: "POST", headers, body: JSON.stringify({ mime: file.type, size: file.size }),
        });
        const upload = await fetch(target.url, {
          method: "PUT", headers: { "Content-Type": target.contentType }, body: file, signal: AbortSignal.timeout(240_000),
        });
        if (!upload.ok) throw new Error("The upload could not be completed. Try again.");
        const { image } = await request<{ image: EventImage }>("/api/staff/events/media/complete", {
          method: "POST", headers, body: JSON.stringify({ key: target.key }),
        });
        image.alt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 180);
        setForm((current) => kind === "cover" ? { ...current, image } : { ...current, gallery: [...current.gallery, image] });
      }
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : "The upload could not be completed.");
    } finally {
      setUploading(null);
    }
  }

  async function save(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    setSaveError("");
    setSaveMessage("");
    try {
      const { event: updated } = await request<{ event: TicketedEvent }>(
        form.id ? `/api/staff/events/${form.id}` : "/api/staff/events",
        {
          method: form.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form, description: form.description.split("\n"), highlights: form.highlights.split("\n"), goodToKnow: form.goodToKnow.split("\n"),
          }),
        },
      );
      setForm(eventForm(updated));
      setSaveMessage(updated.status === "published" ? "Event saved and live." : "Event saved.");
      if (!form.id) router.replace(`/admin/events?edit=${updated.id}&saved=1`, { scroll: false });
      router.refresh();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "The event could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {event && (
        <dl className={styles.stats}>
          <div><dt>Tickets sold</dt><dd>{stats.sold}</dd></div>
          <div><dt>Tickets held</dt><dd>{stats.held}</dd></div>
          <div><dt>Paid sales</dt><dd>{rupees(stats.revenue)}</dd></div>
          <div><dt>Passes checked in</dt><dd>{stats.checkedIn}</dd></div>
        </dl>
      )}
      <form onSubmit={save}>
        <div className={styles.editorHead}>
          <div>
            <h2>{event ? "Edit event" : "Create an event"}</h2>
            <nav className={styles.jumps} aria-label="Editor sections">
              <a href="#details">Details</a><a href="#sections">Sections</a><a href="#media">Design &amp; media</a><a href="#tiers">Tickets</a>
              {event && <a href="#orders">Orders</a>}
            </nav>
          </div>
          {event && <div className={styles.editorActions}>
            <Link href={event.status === "draft" ? `/admin/events/preview/${event.id}` : pageUrl!}
              prefetch={false} className={styles.secondary} target="_blank" rel="noreferrer">
              {event.status === "draft" ? "Preview draft" : "View event page"} ↗
            </Link>
            {event.status === "published" && <button type="button" className={styles.primary} onClick={copyPageLink}>Copy page link</button>}
          </div>}
        </div>
        {event?.status === "published" && pageUrl && <label className={`${styles.field} ${styles.share}`}>Public page link
          <input readOnly value={pageUrl} onFocus={(e) => e.target.select()} />
          {shareStatus && <small role="status">{shareStatus}</small>}
        </label>}
        <fieldset className={styles.editorFields} disabled={saving}>
          <section className={styles.section} id="details" aria-labelledby="event-details">
            <div className={styles.sectionHead}><h3 id="event-details">Event details</h3><p>Dates and times use India Standard Time.</p></div>
            <div className={styles.formGrid}>
              <label className={styles.field}>Event title
                <input value={form.title} onChange={(e) => changeTitle(e.target.value)} required maxLength={100} placeholder="An evening under the stars" />
              </label>
              <label className={styles.field}>Page address
                <span className={styles.withPrefix}><span>/events/</span><input value={form.slug} onChange={(e) => {
                  slugTouched.current = true;
                  set("slug", e.target.value);
                }} readOnly={locked} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={90} /></span>
              </label>
              <label className={styles.field}>Starts at
                <input type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)}
                  min={event ? undefined : `${today}T00:00`} required />
              </label>
              <label className={styles.field}>Ends at
                <input type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)}
                  min={form.startsAt || undefined} required />
              </label>
              <label className={styles.field}>Category <small>Optional</small>
                <input value={form.category} onChange={(e) => set("category", e.target.value)} maxLength={40} placeholder="Live music" />
              </label>
              <label className={`${styles.field} ${styles.full}`}>Short description
                <textarea value={form.teaser} onChange={(e) => set("teaser", e.target.value)} required maxLength={280} rows={2} />
              </label>
              <label className={`${styles.field} ${styles.full}`}>Event description <small>One paragraph per line</small>
                <textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={4} />
              </label>
              <label className={styles.field}>Highlights <small>One per line</small>
                <textarea value={form.highlights} onChange={(e) => set("highlights", e.target.value)} rows={3} />
              </label>
              <label className={styles.field}>Good to know <small>One per line</small>
                <textarea value={form.goodToKnow} onChange={(e) => set("goodToKnow", e.target.value)} rows={3} />
              </label>
            </div>
          </section>

          <section className={styles.section} id="sections" aria-labelledby="event-sections">
            <div className={styles.sectionHead}><h3 id="event-sections">Page sections</h3><p>Add a programme, menu, FAQ or other event details.</p></div>
            {form.sections.map((section, i) => (
              <div className={styles.tier} key={section.id}>
                <div className={styles.tierHead}>
                  <h4>{section.title || `Section ${i + 1}`}</h4>
                  <button type="button" className={styles.text} disabled={i === 0} onClick={() => moveSection(i, i - 1)}>Move up</button>
                  <button type="button" className={styles.text} disabled={i === form.sections.length - 1} onClick={() => moveSection(i, i + 1)}>Move down</button>
                  <button type="button" className={styles.text}
                    onClick={() => set("sections", form.sections.filter((item) => item.id !== section.id))}>Remove section</button>
                </div>
                <label className={styles.field}>Section title
                  <input required maxLength={100} value={section.title} onChange={(e) => updateSection(section.id, { title: e.target.value })} />
                </label>
                <div className={styles.richLabel}>Section description</div>
                <RichTextEditor html={section.html} label={`Description of section ${i + 1}`}
                  onChange={(html) => updateSection(section.id, { html })} />
              </div>
            ))}
            {form.sections.length < 12 && (
              <button className={styles.secondary} type="button" onClick={() => set("sections", [...form.sections, {
                id: `new-section-${++sectionCount.current}`, title: "", html: "",
              }])}>＋ Add section</button>
            )}
          </section>

          <section className={styles.section} id="media" aria-labelledby="event-media">
            <div className={styles.sectionHead}><h3 id="event-media">Design &amp; media</h3><p>Images and videos are optional.</p></div>
            <div className={styles.designGrid}>
              <div className={styles.designFields}>
                <label className={styles.field}>Colour theme
                  <select value={form.theme} onChange={(e) => set("theme", e.target.value as Draft["theme"])}>
                    {eventThemes.map((theme) => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
                  </select>
                </label>
                <label className={styles.field}>Cover image
                  <select value={cover?.src ?? ""} onChange={(e) => {
                    const selected = eventCovers.find((image) => image.src === e.target.value);
                    if (selected || !e.target.value) set("image", selected ?? null);
                  }}>
                    <option value="">Use the theme artwork</option>
                    {cover && isEventUpload(cover.src) && <option value={cover.src}>Uploaded photo</option>}
                    {cover && !isEventUpload(cover.src) && !eventCovers.some((item) => item.src === cover.src) &&
                      <option value={cover.src}>Current cover</option>}
                    {eventCovers.map((image) => <option key={image.src} value={image.src}>{image.alt}</option>)}
                  </select>
                </label>
                {cover && <><label className={styles.field}>Cover image description
                  <input required maxLength={180} value={cover.alt} onChange={(e) => set("image", { ...cover, alt: e.target.value })} />
                </label>
                <label className={styles.field}>Cover crop
                  <select value={cover.focus ?? "center"} onChange={(e) => set("image", { ...cover, focus: e.target.value as EventImage["focus"] })}>
                    <option value="top">Keep the top in view</option><option value="center">Centre the image</option><option value="bottom">Keep the bottom in view</option>
                  </select>
                </label></>}
              </div>
              <div>
                <div className={styles.preview} data-theme={form.theme} data-art={!cover}>
                  {cover ? <PreviewImage image={cover} sizes="(max-width: 800px) 100vw, 400px" /> : <span aria-hidden="true" />}
                  <div><p>{form.category || "Crown Palace"}</p><strong>{form.title || "Your event title"}</strong></div>
                </div>
                <label className={styles.upload}>
                  <span>{uploading === "cover" ? "Uploading cover…" : "Upload a cover photo"}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" disabled={!!uploading}
                    onChange={(e) => { void addImages(Array.from(e.target.files ?? []), "cover"); e.target.value = ""; }} />
                </label>
              </div>
            </div>
            <div className={styles.galleryHead}>
              <h4>Gallery <small>{form.gallery.length} / 12</small></h4>
              <p>Images up to 15 MB. MP4 and WebM videos up to 100 MB.</p>
            </div>
            {form.gallery.length > 0 && (
              <ul className={styles.gallery}>
                {form.gallery.map((image, i) => (
                  <li key={image.src}>
                    <div className={styles.thumb}>{image.kind === "video" ? (
                      <video controls playsInline src={image.src} preload="none" aria-label={image.alt} />
                    ) : <PreviewImage image={image} sizes="260px" />}</div>
                    <label className={styles.field}>{image.kind === "video" ? "Video description" : "Photo description"}
                      <input required maxLength={180} value={image.alt}
                        onChange={(e) => set("gallery", form.gallery.map((photo, j) => i === j ? { ...photo, alt: e.target.value } : photo))} />
                    </label>
                    <button type="button" className={styles.text} onClick={() => set("gallery", form.gallery.filter((_, j) => i !== j))}>Remove {image.kind === "video" ? "video" : "photo"}</button>
                  </li>
                ))}
              </ul>
            )}
            {form.gallery.length < 12 && <label className={styles.upload}>
              <span>{uploading === "gallery" ? "Uploading media…" : "Add photos or videos"}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm" multiple disabled={!!uploading}
                onChange={(e) => { void addImages(Array.from(e.target.files ?? []), "gallery"); e.target.value = ""; }} />
            </label>}
            {mediaError && <p className={styles.error} role="alert">{mediaError}</p>}
          </section>

          <section className={styles.section} id="tiers" aria-labelledby="ticket-tiers">
            <div className={styles.sectionHead}>
              <h3 id="ticket-tiers">Ticket tiers</h3>
              <p>Set price to ₹0 for a free pass. Capacity counts tickets.</p>
            </div>
            {form.tiers.map((tier, i) => (
              <div className={styles.tier} key={tier.id}>
                <div className={styles.tierHead}>
                  <h4>{tier.name || `Ticket tier ${i + 1}`}</h4>
                  {inventory[tier.id] && <small>{inventory[tier.id].sold} sold · {inventory[tier.id].held} held</small>}
                  <button type="button" className={styles.text}
                    onClick={() => set("tiers", form.tiers.filter((item) => item.id !== tier.id))}>Remove tier</button>
                </div>
                <div className={styles.formGrid}>
                  <label className={styles.field}>Ticket name
                    <input required maxLength={80} value={tier.name} onChange={(e) => updateTier(tier.id, { name: e.target.value })} />
                  </label>
                  <label className={styles.field}>Price (₹)
                    <input type="number" required min={0} max={100000} value={Number.isFinite(tier.price) ? tier.price : ""}
                      onChange={(e) => updateTier(tier.id, { price: e.target.valueAsNumber })} />
                  </label>
                  <label className={styles.field}>Ticket capacity
                    <input type="number" required min={0} max={100000} value={Number.isFinite(tier.capacity) ? tier.capacity : ""}
                      onChange={(e) => updateTier(tier.id, { capacity: e.target.valueAsNumber })} />
                  </label>
                  <label className={styles.field}>People per ticket
                    <input type="number" required min={1} max={100} value={Number.isFinite(tier.admits) ? tier.admits : ""}
                      onChange={(e) => updateTier(tier.id, { admits: e.target.valueAsNumber })} />
                  </label>
                  <label className={styles.field}>Maximum per order
                    <input type="number" required min={1} max={10} value={Number.isFinite(tier.maxPerOrder) ? tier.maxPerOrder : ""}
                      onChange={(e) => updateTier(tier.id, { maxPerOrder: e.target.valueAsNumber })} />
                  </label>
                  <label className={styles.field}>Ticket note <small>Optional</small>
                    <input maxLength={160} value={tier.note ?? ""} onChange={(e) => updateTier(tier.id, { note: e.target.value })} />
                  </label>
                </div>
              </div>
            ))}
            {form.tiers.length < 12 && (
              <button className={styles.secondary} type="button" onClick={() => set("tiers", [...form.tiers, {
                id: `new-${++tierCount.current}`, name: "", price: 0, capacity: 50, admits: 1, maxPerOrder: 6, note: null,
              }])}>＋ Add ticket tier</button>
            )}
          </section>

          <section className={styles.section} aria-labelledby="publishing">
            <div className={styles.sectionHead}><h3 id="publishing">Publishing</h3></div>
            <div className={styles.formGrid}>
              <label className={styles.field}>Status
                <select value={form.status} onChange={(e) => set("status", e.target.value as Draft["status"])}>
                  {!locked && <option value="draft">Draft</option>}
                  <option value="published">Published</option>
                  {(locked || form.status === "cancelled") && <option value="cancelled">Cancelled</option>}
                </select>
              </label>
              <label className={styles.check}><input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} />
                Feature on the hotel home page and events calendar
              </label>
            </div>
            <div className={styles.submitRow}>
              <button className={styles.primary} type="submit" disabled={!!uploading}>
                {saving ? "Saving…" : form.status === "published" && event?.status !== "published" ? "Publish event" : "Save event"}
              </button>
              {saveMessage && <p role="status">{saveMessage}</p>}
              {saveError && <p className={styles.error} role="alert">{saveError}</p>}
              {event && <button className={styles.danger} type="button" disabled={!!uploading} onClick={removeEvent}>Delete event</button>}
            </div>
          </section>
        </fieldset>
      </form>
    </>
  );
}
