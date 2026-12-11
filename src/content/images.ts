/**
 * Every photo on the site.
 *
 * `stock: true` marks a licensed Pexels stand-in (https://www.pexels.com/license/), graded to
 * one look so the layout can be judged before the hotel's own photography arrives.
 * Replace each with a real photo of Crown Palace, run it through the same grade (README), and
 * set `stock: false`.
 *
 * The lake panorama is a real photo of Lakha Banjara Lake by Prateek Sharma, licensed
 * CC BY-SA 4.0. The original photo is retained with the project assets.
 */
export type SiteImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  stock: boolean;
  source?: string;
};

export const images = {
  hero: {
    src: "/images/hero-lobby.jpg",
    alt: "A lobby under a coffered ceiling, lit by a crystal chandelier",
    width: 1800,
    height: 2700,
    stock: true,
    source: "https://www.pexels.com/photo/elegant-chandelier-in-luxurious-hotel-lobby-29649741/",
  },
  corridor: {
    src: "/images/intro-corridor.jpg",
    alt: "A warm corridor with brass lamps and a staircase going down",
    width: 1600,
    height: 2400,
    stock: true,
    source: "https://www.pexels.com/photo/elegant-vintage-interior-of-istanbul-hotel-lobby-34120528/",
  },
  lights: {
    src: "/images/intro-lights.jpg",
    alt: "Lights strung through trees in a garden at dusk",
    width: 1400,
    height: 2100,
    stock: true,
    source: "https://www.pexels.com/photo/photo-of-string-light-12125368/",
  },
  lobby: {
    src: "/images/lobby-marble.jpg",
    alt: "A marble lobby with columns and a staircase",
    width: 2560,
    height: 1440,
    stock: true,
    source: "https://www.pexels.com/photo/ornamented-floor-in-hotel-16253098/",
  },
  lounge: {
    src: "/images/lobby-long.jpg",
    alt: "A long lounge with armchairs under a row of chandeliers",
    width: 2560,
    height: 1707,
    stock: true,
    source: "https://www.pexels.com/photo/interior-of-a-hotel-17264519/",
  },
  bed: {
    src: "/images/stay-bed.jpg",
    alt: "A made bed with white linen and an upholstered headboard",
    width: 2560,
    height: 1709,
    stock: true,
    source: "https://www.pexels.com/photo/cozy-modern-bedroom-with-neutral-decor-33197278/",
  },
  deluxe: {
    src: "/images/room-deluxe.jpg",
    alt: "A bed against a lit wooden headboard wall",
    width: 2200,
    height: 1467,
    stock: true,
    source: "https://www.pexels.com/photo/modern-hotel-room-interior-with-stylish-wood-paneling-39338455/",
  },
  executive: {
    src: "/images/room-executive.jpg",
    alt: "A larger room with a bed, a bench at its foot and an armchair by the curtains",
    width: 2200,
    height: 1467,
    stock: true,
    source: "https://www.pexels.com/photo/modern-luxury-bedroom-interior-design-31737843/",
  },
  restaurant: {
    src: "/images/dine-room.jpg",
    alt: "A restaurant with blue chairs, folded napkins and arches lit from above",
    width: 1600,
    height: 2133,
    stock: true,
    source: "https://www.pexels.com/photo/elegant-restaurant-interior-with-cozy-atmosphere-37172773/",
  },
  plate: {
    src: "/images/dine-plate.jpg",
    alt: "Paratha, curry in a brass pan, rice and small bowls of spices on a dark table",
    width: 2200,
    height: 1467,
    stock: true,
    source: "https://www.pexels.com/photo/traditional-indian-dish-on-a-grey-table-with-spices-20446401/",
  },
};
