# Indian Takeaway Website

A single-page website template for an Indian restaurant & takeaway. Copy uses the
`{TAKEAWAY NAME}` / `{TAKEAWAY TOWN}` placeholders from the content sheet, so it can be
reused for any takeaway.

Open `index.html` in a browser. No build step needed.

## Highlights

- **ASCII dish hero**: a dish cutout dissolves cell by cell from typed glyphs into the real
  photo over a giant dish-name word (KARAHI / BIRYANI / THALI). Hover reveals the other
  layer; loose glyphs trail the cursor; arrows and dots switch dishes.
- **Signature turntable**: a spinning "lazy Susan" of circled dish photos with name,
  category and spice level.
- **3D Pick Up & Delivery**: Three.js copper handi, gold mohur coins and a steel & brass
  tiffin carrier, with 3D card tilt and glare.
- **Our Services**: a 1600×600 banner plus Hygiene / Price / Values cards with cursor glow,
  tilt and draw-on icons.
- **Dine In / Takeaway switch**, reservation form, and a final "Order Now" call to action.
- **Motion**: GSAP + ScrollTrigger reveals and scrubbed parallax, Lenis smooth scrolling.

## Layout

1920px design width with a 1440px centred container (240px margins at 1920).
Values live at the top of `assets/css/style.css` (`--page-width`, `--container`, `--gutter`).
Press **G** in the browser to show the layout guide.

## Customise

Edit the top of `assets/js/main.js`:

- `SITE`: name, town, address, phone, email, opening hours (the hero's open/closed pill
  is calculated from the hours).
- `DISHES`: the turntable dishes (name, category, spice 0-3, veg, image in
  `assets/images/dishes/`).

## Files

| Path | What it does |
| --- | --- |
| `index.html` | Page markup |
| `assets/css/style.css` | All styles |
| `assets/js/main.js` | Settings, turntable, booking form, hover tilt |
| `assets/js/hero-ascii.js` | ASCII dish hero (Canvas 2D) |
| `assets/js/hero-dish-1..3.js` | Hero cutouts as inlined JPEG + alpha-mask data URIs (so the canvas works when opened from disk) |
| `assets/js/steps-3d.js` | Three.js objects for Pick Up & Delivery (loaded only near that section) |
| `assets/js/gsap-anim.js` | GSAP / ScrollTrigger animations and Lenis smooth scroll |

## Notes

- Three.js, GSAP and Lenis load from CDNs (cdnjs / jsDelivr). Without a connection the
  page falls back to simple CSS reveals and flat icons.
- The booking form and "Order Now" buttons are front-end only: "Order Now" calls the
  phone number set in `SITE`, and bookings are not sent anywhere yet.
