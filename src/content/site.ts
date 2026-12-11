/**
 * Hotel facts in one place.
 *
 * Sources: WeddingWire listing (weddingwire.in/hotels/the-crown-palace--e453952) and
 * WedMeGood listing (wedmegood.com/wedding-venues/The-Crown-Palace-Hotel-25606108),
 * read November 2026. Anything marked VERIFY conflicts between sources or is missing,
 * and needs to be confirmed with the hotel before launch.
 */
export const site = {
  name: "Crown Palace",
  legalName: "The Crown Palace",
  url: "https://crownpalacesagar.com", // VERIFY: placeholder domain
  description:
    "Crown Palace is a hotel on Makronia Road in Sagar with thirty-five rooms, a restaurant and a programme of live events.",

  address: {
    line1: "Makronia Road, near Hawk Canteen",
    city: "Sagar",
    state: "Madhya Pradesh",
    pin: null as string | null, // VERIFY: WeddingWire says 470001, Makronia is usually 470004
  },
  // VERIFY: taken from the WeddingWire map pin, may be approximate.
  geo: { lat: 23.8508, lng: 78.7818 },

  // VERIFY: no public number found. Components hide call/WhatsApp buttons while these are null.
  phone: null as string | null, // e.g. "+91 98XXX XXXXX"
  whatsapp: null as string | null, // digits only, e.g. "9198XXXXXXXX"
  email: null as string | null,

  rooms: 35, // VERIFY: WeddingWire says 35 AC rooms, WedMeGood says 25.
  restaurantName: "The restaurant", // VERIFY: the restaurant's real name.
} as const;

export function fullAddress() {
  const a = site.address;
  return [a.line1, a.city, a.pin ? `${a.state} ${a.pin}` : a.state].join(", ");
}

export function mapsLink() {
  return `https://www.google.com/maps/search/?api=1&query=${site.geo.lat},${site.geo.lng}`;
}
