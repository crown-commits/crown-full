export type TicketTier = {
  id: string;
  name: string;
  /** Price per ticket in rupees. 0 makes it a free pass. */
  price: number;
  /** How many people one ticket lets in (a couple pass admits 2). */
  admits: number;
  capacity: number;
  note: string | null;
  maxPerOrder: number;
};

export type EventImage = { src: string; alt: string; width: number; height: number; kind?: "image" | "video"; focus?: "top" | "center" | "bottom" };

export type EventTheme = "gold" | "rose" | "jade";

export type TicketedEvent = {
  id: string;
  slug: string;
  title: string;
  teaser: string;
  description: string[];
  highlights: string[];
  goodToKnow: string[];
  /** ISO 8601 with the +05:30 offset. */
  startsAt: string;
  endsAt: string;
  dateOnly?: boolean;
  image?: EventImage;
  sections?: { id: string; title: string; html: string }[];
  deletedAt?: string;
  category?: string;
  theme?: EventTheme;
  gallery?: EventImage[];
  tiers: TicketTier[];
  status: "draft" | "published" | "cancelled";
  featured: boolean;
  createdAt: string;
  updatedAt: string;
  source: "demo" | "admin";
};

export type OrderItem = { tierId: string; name: string; price: number; admits: number; qty: number };

export type Ticket = { code: string; tierId: string; tierName: string; admits: number; checkedInAt: string | null };

export type OrderStatus = "pending" | "paid" | "cancelled" | "refunded";
export type OrderEmailDelivery = {
  kind: "confirmation" | "unpaid";
  nextAttemptAt: string;
  firstAttemptAt?: string;
};

export type Order = {
  ref: string;
  token: string;
  eventId: string;
  items: OrderItem[];
  /** Amount charged in rupees, including GST. May include paise. */
  amount: number;
  /** Ticket price before GST, in rupees. Missing on orders created before GST was added. */
  subtotal?: number;
  /** GST charged on the subtotal, in rupees. */
  gst?: number;
  name: string;
  phone: string;
  email: string | null;
  emailDelivery?: OrderEmailDelivery;
  status: OrderStatus;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  /** Seats stay held for a pending order until this time. */
  holdExpiresAt: string;
  paidAt: string | null;
  tickets: Ticket[];
  /** Set when a payment arrived after its hold expired and the tier was already full. */
  needsReview: boolean;
  createdAt: string;
  updatedAt: string;
  source: "web" | "admin" | "demo";
};

export type DB = {
  events: TicketedEvent[];
  orders: Order[];
};
