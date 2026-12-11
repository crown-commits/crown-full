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
    { role: "DJ", name: "Shriki Oswal", handle: "shrikiooswal", act: "On the decks" },
    { role: "Anchor", name: "Aman Maheshwari", handle: "aman_maheshwari06", act: "Your host for the night" },
    { role: "Belly dance", name: "Mohnaa Shrivastava", handle: "mohnaa.shrivastava", act: "Live performance" },
  ],
  passes: [
    {
      name: "Female stag pass", price: 1500, guests: 1, drinksCover: 600,
      admission: "Admits one female guest. Single entry.",
    },
    {
      name: "Male stag pass", price: 2499, guests: 1, drinksCover: 600,
      admission: "Admits one male guest. Single entry.",
    },
    {
      name: "Couple pass", price: 3000, guests: 2, drinksCover: 1200,
      admission: "Admits one couple (two guests). Single entry.",
    },
    {
      name: "Group pass", price: 6000, guests: 4, drinksCover: 2400,
      admission: "Admits four guests, including at least two female guests.",
    },
  ],
  highlights: [
    { title: "Live DJ set", text: "Shriki Oswal takes the decks for the biggest night of the year." },
    { title: "Belly dance", text: "A live belly dance performance by Mohnaa Shrivastava." },
    { title: "Drinks cover", text: "Every pass carries a cover you redeem against drinks at the event." },
    { title: "Midnight countdown", text: "Count down to 2027 together, with Aman Maheshwari as your anchor." },
  ],
  foodCloses: "11:30 pm",
  foodClosesAt: "2026-12-31T23:30:00+05:30",
  contacts: [
    { number: "+917470767707", label: "+91 74707 67707" },
    { number: "+917470767702", label: "+91 74707 67702" },
  ],
} as const;

export function showNewYearBash(now: number) {
  return now < Date.parse(newYearBash.midnight);
}
