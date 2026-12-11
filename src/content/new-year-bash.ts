export const newYearBash = {
  slug: "crown-new-year-bash",
  href: "/events/crown-new-year-bash",
  title: "The Crown New Year Bash 2.0",
  date: "2026-12-31",
  midnight: "2027-01-01T00:00:00+05:30",
  hero: { src: "/images/events/new-year-eve.jpg", alt: "Golden firework lighting up a night sky" },
  logo: "/images/events/new-year-bash/crown-palace-logo.png",
  instagramPost: "https://www.instagram.com/p/DgnJJvLKCkw/",
  lineup: [
    { role: "DJ", name: "Shriki Oswal", handle: "shrikiooswal" },
    { role: "Anchor", name: "Aman Maheshwari", handle: "aman_maheshwari06" },
    { role: "Belly dance", name: "Mohnaa Shrivastava", handle: "mohnaa.shrivastava" },
  ],
  passes: [
    {
      name: "Female stag pass", price: 1500, guests: 1, drinksCover: 600,
      admission: "Admits one female guest. Single entry.", artwork: "female-stag-pass.png",
    },
    {
      name: "Male stag pass", price: 2499, guests: 1, drinksCover: 600,
      admission: "Admits one male guest. Single entry.", artwork: "male-stag-pass.png",
    },
    {
      name: "Couple pass", price: 3000, guests: 2, drinksCover: 1200,
      admission: "Admits one couple (two guests). Single entry.", artwork: "couple-pass.png",
    },
    {
      name: "Group pass", price: 6000, guests: 4, drinksCover: 2400,
      admission: "Admits four guests, including at least two female guests.", artwork: "group-pass.png",
    },
  ],
  foodCloses: "11:30 pm",
  contacts: [
    { number: "+917470767707", label: "+91 74707 67707" },
    { number: "+917470767702", label: "+91 74707 67702" },
  ],
} as const;

export function showNewYearBash(now: number) {
  return now < Date.parse(newYearBash.midnight);
}
