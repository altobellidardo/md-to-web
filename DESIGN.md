---
name: md to web
mode: Operate (editor/dashboard/user) / Read (standalone published post)
colors:
  bg: "#0e0e0d"
  surface: "#151513"
  surface-raised: "#1d1d1a"
  fg: "#f4f0ea"
  fg-prose: "#d8d2c9"
  fg-muted: "#a8a29a"
  border: "rgba(244, 240, 234, 0.10)"
  border-strong: "rgba(244, 240, 234, 0.18)"
  accent: "#f08067"
  accent-hover: "#f49782"
  accent-fg: "#1b0b07"
  danger: "#f87171"
typography:
  display: "Newsreader (editorial serif)"
  sans: "IBM Plex Sans (UI controls & prose)"
  mono: "JetBrains Mono (Markdown editor & code blocks)"
motion:
  ease-out: "cubic-bezier(0.22, 1, 0.36, 1)"
  enter-duration: "320ms"
  reduced-motion: "disables transforms, preserves state changes"
---

# md to web — Design System

A calm, high-contrast editorial-developer workspace for writing and publishing Markdown pages from the browser or CLI.

## Principles

- **Writing first:** the editor sheet grows naturally with content (no inner scroll trap in normal mode), and Zen mode expands edge-to-edge with `Esc` to exit.
- **Standalone reading:** published pages (`/post/[id]`) render as independent, distraction-free web pages without app navigation chrome.
- **One primary action:** reserve the solid terracotta accent (`--accent`) strictly for the primary CTA (`Publish` / `Sign in` / `Save` / `Approve`), links, focus rings, caret, and text selection.
- **Zero fluff:** no decorative blur glows, no eyebrow kickers, no nested cards.
- **Native browser surfaces:** caret, selection, scrollbars, focus rings, and underline offsets all inherit the palette.

## Surfaces & Hierarchy

- **Canvas (`--bg`):** `#0e0e0d` — warm dark ink, easy on the eyes for long writing/reading sessions.
- **Sheet (`--surface`):** `#151513` — editor canvas, auth forms, dashboard cards, and profile settings.
- **Raised (`--surface-raised`):** `#1d1d1a` — active segmented tab, hover states, and input backgrounds.
- **Borders (`--border`):** 1px hairline `rgba(244, 240, 234, 0.10)`.

## Typography

- **Headings & Post Titles:** `Newsreader` (tight tracking `-0.02em`, balanced wrapping).
- **UI & Body:** `IBM Plex Sans` (clean technical/editorial legibility, `tabular-nums` for dates, IDs, and counts).
- **Editor & Code:** `JetBrains Mono` (generous line-height `1.65` for authoring Markdown).
- **Reading Measure:** `65–75ch` on standalone published posts (`/post/[id]`).

## Motion

- Single purposeful easing (`--ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1)`).
- Subtle vertical settle on page/sheet entrance (`.animate-enter`), gentle press feedback on interactive controls, smooth mode transitions.
- Respects `prefers-reduced-motion: reduce`.

## Accessibility & Responsiveness

- All body/muted text meets WCAG AA (≥4.5:1 contrast against `--bg` and `--surface`).
- All form fields have explicit `htmlFor`/`id` labels or `aria-label` attributes.
- Destructive actions (deleting a post) require an explicit inline confirmation step.
- Icon-only buttons declare explicit `aria-label` attributes and maintain comfortable touch targets (≥40px).
- Toolbars wrap cleanly on narrow viewports (`390px+`) so primary actions never clip.
