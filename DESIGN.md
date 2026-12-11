# Crown Palace design

The homepage presents the hotel, with a featured event when tickets are available. Event pages use a separate palette for the celebration and ticketing experience.

## Subject and audience

The Crown Palace on Makronia Road in Sagar has 35 rooms and a restaurant. The site serves hotel visitors, diners and guests looking for upcoming events.

The homepage uses wide margins, a tall condensed serif and photographs with frame parallax. The events calendar uses burgundy, warm gold and fireworks artwork. Individual events can use champagne gold, rose pink or jade green artwork with an optional cover.

## Tokens
| Name | Hex | Role |
|---|---|---|
| Lake | `#14221F` | Dark surfaces; text on light |
| Deep water | `#1D2F2B` | Secondary dark, panels |
| Stone | `#E4E0D7` | Main light surface |
| Chalk | `#EEEBE5` | Form fields, lighter panels |
| Sandstone | `#B08D63` | Hairlines and marks on dark, focus. Never body text on light. |
| Reed / Mist | `#5E6A65` / `#95A09A` | Muted text on stone / on lake |

**Type**

- **Noto Serif Display** for headings.
- **Hanken Grotesk** for body copy and controls.
- The base type scale is 1.333 from 16px. The homepage wordmark runs to about 14vw.

## Layout

```
LOADER  stone panel, "Crown Palace" rises letter by letter, a hairline fills, the panel lifts (first visit per session only)

HERO    full-bleed photo, 100svh
        Crown Palace      Events  Rooms  Dine           Tickets
        A hotel on Makronia Road, Sagar               Scroll
        C R O W N   P A L A C E   (wordmark across the full width)
        scroll: photo sinks and scales, wordmark lifts away

INTRO   statement in serif; words brighten as you scroll
        [tall photo, slow]        [small photo, fast]    paragraph

ROOMS   pinned: a small window opens to a full-bleed bedroom; "Thirty-five" and "rooms" part
        two room types, photo and text alternating, photos drift inside their frames

DINE    lake-dark; tall photo with inner parallax; wide food photo wipes open; cuisine list

FOOTER  lake-dark; contact; the wordmark rises from below as the page ends
```
The homepage uses a 12-column grid with wide outer margins. The events calendar and event details use the same Holo Mosaic divider after their heroes. Ticket details and the QR sit on the main pass above the detachable keepsake.

## Principles

1. Use thin rules, square-cornered photographs and buttons for actions.
2. Use masked headings and frame parallax to keep the homepage readable during motion.
3. Preserve a static mosaic surface for reduced motion. Keep the QR and ticket code readable after the keepsake detaches and when the pass is printed.
4. Match descriptions to known hotel details. The catalogue records the stock photography. [Photo catalogue](src/content/images.ts)
