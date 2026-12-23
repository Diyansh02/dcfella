# DCFella design system: three folders on a desk

Inspired by the Stripe Press page for Nomad Letters: a large condensed serif title, one physical object, soft morning light, and nothing else.

## The rule for every screen
Show one thing. The home page has three titles and three folders. A lesson has one page. A sheet has one chart and one sentence.

## Type
| Role | Face |
|---|---|
| Titles, page numbers, folder labels | Libre Caslon Condensed, first letter enlarged with `::first-letter` |
| Everything else, figures included | Schibsted Grotesk |

Body text is 20 to 23px on lesson pages. The buddy speaks at 20px (18px on small screens).

## Colour
| Name | Hex | Job |
|---|---|---|
| Ink / paper | #1B1A17 / #FFFDF8 | Text and pages |
| Blue, gold, red | #7FA8D9, #E9B440, #E8623A | Slow, steady and fast. In Master, red needs improvement and blue goes further |
| Green | #357A56 | Make, and topics that are great |
| Black folder | #26241F | Master |
| Input blue | #1F55A5 | Cells the reader can change |

`--folder` is the open folder's colour. It drives the page border, charts, sliders, page marker, focus and background light. `--on` is the text colour that is readable on it.

## Objects
- `scene.js`: the three home folders. Cover art is a small lit 3D still life, turned into ink lines at load.
- `guide.js`: the buddy, a white 3D figure with a folder tab on its head and the DCFella mark on its chest. It stands beside the page in Learn and Master, and in the chart column in Make. It has 13 feelings (`FEEL`), idle habits, a visor for Make and a cap for Master. It shares a fact from `facts.js` when asked, or after a long quiet spell.
- `kit.js`: the mark (the buddy's face), the studio light and the palette.

- Back button: glass, top left, quiet until hover or focus. It is the only glass in the app.
- `daily.js`: the 60-second call, in rose. One slip under the three folders opens it.

## Charts (`viz.js`)
Columns, steps, slices, ranges (the football field) and a small table. Hatching means money leaving, a dashed outline means the size before shrinking, black means the result. Every value is written on the chart.

## Motion
Folders fall in once on load, lean toward the pointer and open into the page. Ink fades in as each step appears. Interface motion is under 350ms. With reduced motion, everything appears in place.
