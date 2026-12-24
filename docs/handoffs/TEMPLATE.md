# Handoff NN: <title>

<!--
How to use this template (Claude fills it in; Allen pastes the finished file into Astra):
- Copy to docs/handoffs/NN-title.md. One packet = one Astra session = one PR from `astra/NN-title`.
- A packet must stand alone. Astra's usage is scarce: no exploring, no open questions.
- Before handing off, Claude confirms: main is green; every knob Astra needs already exists as a
  value; baseline screenshots are committed; the lab shows it if 3D is involved.
- Delete this comment.
-->

You are **Astra**, the visual and UX designer on allenkh.com. Claude (engineering) wrote this
packet. Read `AGENTS.md` and `docs/DESIGN.md` first, then only the files listed below.

## Goal

<!-- One paragraph: what should be better when you are done, and how we will know. -->

## Non-goals

<!-- What to leave alone even if it looks wrong. Be specific. -->

## Where you may edit

Only these paths. Values are free to change; **keys are API** (do not rename or remove them).

- `src/app/worlds/…`, `src/app/palette.js`
- `src/styles/site.css`

## Read these first (5 files at most)

1. `docs/DESIGN.md`: the standing brief
2. …

## Baseline

Screenshots of `main` at commit `<sha>`, in `docs/handoffs/NN-assets/`:

| | Galaxy | Plain |
| --- | --- | --- |
| Desktop 1280×800 | `galaxy-desktop.png` | `plain-desktop.png` |
| Phone 360×740 | `galaxy-phone.png` | `plain-phone.png` |

Colours: `src/app/palette.js` (each space's eight are `--s0` to `--s7` on the page).

## Commands

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm run verify
```

`npm run dev` serves http://localhost:4321. Add `?plain` to any URL for the plain page.

Your PR also gets a second check, `e2e`: real browsers (Chromium, WebKit, a phone-sized Chromium)
measure several lines of the checklist below on the built site: nothing scrolls sideways, axe finds no
issue on any page, keyboard focus lands where it should. It is not required for merging, but a red `e2e` after a restyle
almost certainly means one of those broke: read its report (an artifact of the run). To run it
yourself: `npx playwright install chromium webkit` once, then `npm run e2e` (slow; optional).

## Acceptance checklist (copy into the PR description and tick)

- [ ] Text contrast is at least WCAG AA (4.5:1 body, 3:1 large text) on every surface it sits on
- [ ] Touch targets are at least 44×44 px
- [ ] No horizontal scroll at 360 px wide, with and without the galaxy
- [ ] With reduced motion requested, nothing animates and nothing is lost
- [ ] Keyboard focus is always visible (gold)
- [ ] Plain mode still looks designed, not like a fallback
- [ ] No new dependencies; no renamed keys
- [ ] `npm run verify` is green
- [ ] <!-- packet-specific checks -->

## Rules

- Design directly in code. No mockups, no image files unless this packet asks for them.
- **No logic edits.** If you need something outside the allowed paths (a new token key wired into
  the engine, a markup change, a new knob), do not do it. Write one line in the PR description:
  `ASTRA-REQUEST: <what you need and why>`. Claude picks those up.
- Small lint or formatting failures outside your paths are Claude's to fix. Mention them; move on.

## Stop when

<!-- The explicit finish line. E.g. "the checklist is ticked and the four screenshots are retaken". -->

Open a PR from `astra/NN-title` to `main` titled `Astra NN: <title>`, with before/after
screenshots, the ticked checklist, and any `ASTRA-REQUEST:` lines.
