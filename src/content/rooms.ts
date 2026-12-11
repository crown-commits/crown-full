import { images, type SiteImage } from "./images";

export type RoomTypeId = "deluxe" | "executive";

export type RoomType = {
  id: RoomTypeId;
  name: string;
  body: string;
  details: string[];
  image: SiteImage;
};

// VERIFY: room types come from WeddingWire photo captions. Descriptions and details need the
// hotel's confirmation (bed types, sizes, occupancy).
export const roomTypes: RoomType[] = [
  {
    id: "deluxe",
    name: "Deluxe room",
    body: "A quiet room for a business trip or a short family visit.",
    details: ["Double or twin beds", "Air-conditioned", "Private bathroom"],
    image: images.deluxe,
  },
  {
    id: "executive",
    name: "Executive room",
    body: "More floor space and a seating corner, for longer stays and families travelling together.",
    details: ["Larger room with a sitting area", "Air-conditioned", "Private bathroom"],
    image: images.executive,
  },
];

