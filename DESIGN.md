# Dayline design

## Direction

The name is the idea: **your day is one line.** It rises to midday, settles at night, and a peach dot shows where you are now.

The line appears in three places and nowhere else:

- the logo,
- the Today page, with planned hours as dots on the line,
- the planner, where the schedule hangs on a vertical line.

Everything around it is quiet: white panels on warm beige, thin dividers, almost no shadow. Blue means "you can act on this" or "this is done". Peach means "now".

## Colour

Defined once in `src/config/brand.config.ts`. Tailwind replaces its default palette with these tokens, so no other colour class exists.

| Token | Hex | Role |
| --- | --- | --- |
| canvas | `#FBF8F3` | Page background |
| surface | `#FFFFFF` | Panels, fields |
| divider | `#E8E1D5` | Borders, table lines |
| primary | `#2563EB` | Buttons, progress, checked boxes, charts |
| primary-hover | `#1E4FB8` | Hover, pressed, and blue text on tint |
| primary-tint | `#E6EFFD` | Selected and highlighted rows |
| accent | `#F2A36B` | The "now" dot and the unread dot |
| ink | `#1F2A37` | Headings and body text |
| muted | `#6B6A63` | Secondary text, field borders |
| success | `#2F8F6B` | Done |
| warning | `#C98A1B` | Due soon |
| danger | `#B42318` | Late, errors, delete |

### Contrast rules

- Text is ink, muted, primary, primary-hover or danger, plus white (surface) on primary.
- Success, warning and accent are too light for small text (below 4.5:1 on white). They colour icons and backgrounds, and the word beside them stays ink.
- Blue text on primary-tint uses primary-hover. Plain primary there is about 4.4:1, just under AA.
- Colour never carries meaning alone: every status has a word and an icon.

## Type

- **Headings:** Red Hat Display. Geometric with soft, human curves.
- **Body:** Red Hat Text, its matching reading face, with clear small sizes.
- **Tamil:** Noto Sans Tamil, loaded only when Tamil text appears.
- Numbers are tabular everywhere. Fonts are bundled, so they work offline and no request goes to a font service.

| Token | Size | Use |
| --- | --- | --- |
| display | 26 to 38px | One line per page: the date, the goal, the count |
| metric | 28px | Figures and totals |
| heading | 21px | Page title, dialogs |
| title | 17px | Panel titles |
| body | 15px (16px in fields on phones) | Text |
| label | 14px | Field labels, buttons |
| caption | 13px | Hints |
| micro | 12px | Tab labels, print footer |

Sentence case throughout. No all-caps labels.

## Shape, space, depth

- **Spacing:** Tailwind's 4px scale. Panels use 16px padding on phones and 24px above. Sections are 24px apart.
- **Radius:** mark 4px (checkboxes), control 8px (buttons, fields), panel 16px. Radius shows what kind of thing it is.
- **Elevation:** panels have a border and no shadow. Only floating things (menus, dialogs) use `shadow-float`.
- **Messages:** one dark bar, fixed near the bottom (above the phone menu), with Undo after a delete.
- **Touch:** every control is at least 44 by 44px.

## Motion

- `quick` 140ms for colour changes, `calm` 240ms for progress and the sidebar, `rise` for menus and messages.
- Motion only answers an action. Nothing animates on page load.
- `prefers-reduced-motion` turns it off.

## Layout

- **Desktop:** a 240px sidebar that folds to 72px, with content up to 1240px wide.
- **Phone:** a bottom bar with Today, Planner, Goals, Plans and More.
- Wide tables become stacked cards or rows on small screens.

## Charts

One series each, so one colour: primary. Bars carry their value as a label. Grid lines are dividers.

## Print

A4 portrait with the Dayline header, a blue rule and a footer. Menus, buttons and placeholders are removed, and scrolling areas open to full length.

## Why not…

- **Keep navy, gold and cream?** They imitated a paper diary. Dayline is a screen-first planner.
- **A dark sidebar?** It would be the loudest thing on every page. The day should be.
- **Cards for every figure?** Four figures share one divided strip, so they read as one summary.
