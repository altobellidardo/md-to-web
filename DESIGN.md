---
name: md to web
mode: Operate (editor/dashboard) / Read (published post)
colors:
  bg: "#0e0e0d"
  surface: "#151513"
  surface-raised: "#1d1d1a"
  fg: "#f4f0ea"
  fg-muted: "#a8a29a"
  border: "rgba(244, 240, 234, 0.10)"
  border-strong: "rgba(244, 240, 234, 0.18)"
  accent: "#f08067"
  accent-hover: "#f49782"
  accent-fg: "#1b0b07"
  danger: "#f87171"
typography:
  display: "Newsreader (editorial serif)"
  sans: "Instrument Sans (UI controls & prose)"
  mono: "JetBrains Mono (Markdown editor & code blocks)"
---

# md to web — Design System

A calm, high-contrast editorial-developer workspace for writing and publishing Markdown pages from the browser or CLI.

## Principles

- **Writing first:** the editor sheet and published article dominate the viewport; chrome recedes into hairline borders and quiet controls.
- **One primary action:** reserve the solid terracotta accent (`--accent`) strictly for the primary CTA (`Publish` / `Sign in` / `Approve`), links, focus rings, and text selection.
- **Zero fluff:** no decorative blur glows, no eyebrow kickers, no nested cards.
- **Native browser surfaces:** caret, selection, scrollbars, focus rings, and underline offsets all inherit the palette.

## Surfaces & Hierarchy

- **Canvas (`--bg`):** `#0e0e0d` — warm dark ink, easy on the eyes for long writing/reading sessions.
- **Sheet (`--surface`):** `#151513` — editor canvas, auth forms, dashboard rows, and published post surface.
- **Raised (`--surface-raised`):** `#1d1d1a` — active segmented tab, hover states, and input backgrounds.
- **Borders (`--border`):** 1px hairline `rgba(244, 240, 234, 0.10)`.

## Typography

- **Headings & Post Titles:** `Newsreader` (tight tracking `-0.02em`, balanced wrapping).
- **UI & Body:** `Instrument Sans` (clean legibility, `tabular-nums` for dates, IDs, and counts).
- **Editor & Code:** `JetBrains Mono` (generous line-height `1.65` for authoring Markdown).
- **Reading Measure:** `65–75ch` on published posts (`/post/[id]`).

## Accessibility & Responsiveness

- All body/muted text meets WCAG AA (≥4.5:1 contrast against `--bg` and `--surface`).
- All form fields have explicit `htmlFor`/`id` labels or `aria-label` attributes.
- Icon-only buttons declare explicit `aria-label` attributes and maintain comfortable touch targets (≥40–44px on mobile).
- Toolbars wrap cleanly on narrow viewports (`390px+`) so primary actions never clip.
- Motion respects `prefers-reduced-motion: reduce`.
