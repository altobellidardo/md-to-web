---
name: Md to Web
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#3a3939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#ddc0bb'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#a48b87'
  outline-variant: '#56423e'
  surface-tint: '#ffb4a7'
  primary: '#ffb4a7'
  on-primary: '#611108'
  primary-container: '#e06f5d'
  on-primary-container: '#580a03'
  inverse-primary: '#a03f30'
  secondary: '#ffb4a5'
  on-secondary: '#5b1a0e'
  secondary-container: '#7b3224'
  on-secondary-container: '#ff9f8c'
  tertiary: '#ffb4a1'
  on-tertiary: '#5d1805'
  tertiary-container: '#d9755a'
  on-tertiary-container: '#541101'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffdad4'
  primary-fixed-dim: '#ffb4a7'
  on-primary-fixed: '#400200'
  on-primary-fixed-variant: '#80281b'
  secondary-fixed: '#ffdad3'
  secondary-fixed-dim: '#ffb4a5'
  on-secondary-fixed: '#3e0501'
  on-secondary-fixed-variant: '#783022'
  tertiary-fixed: '#ffdbd2'
  tertiary-fixed-dim: '#ffb4a1'
  on-tertiary-fixed: '#3c0800'
  on-tertiary-fixed-variant: '#7c2e19'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
typography:
  display:
    fontFamily: Outfit
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Outfit
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Outfit
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Outfit
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Outfit
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-lg:
    fontFamily: Outfit
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Outfit
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  container-margin: 24px
  gutter: 16px
  tap-target-min: 48px
  stack-gap-lg: 32px
  stack-gap-md: 16px
---

## Brand & Style

This design system is engineered for the high-end nightlife industry, capturing the warmth of a dimly lit lounge and the energy of an exclusive event. The brand personality is sophisticated, nocturnal, and inviting. It targets a premium audience that values seamless, tactile interactions during late-night social experiences.

The aesthetic blends **Minimalism** with subtle **Glassmorphism**. By using heavy-weighted typography against a near-black canvas and accenting it with organic, earth-toned colors, the UI achieves a high-contrast look that remains easy on the eyes in low-light environments. Interactions should feel fluid and physical, evoking the sensation of a premium hospitality experience.

## Colors

The palette is anchored by a "Deep Dark" background (#0A0A0A) to ensure maximum contrast and battery efficiency on OLED mobile devices. The primary tones are drawn from a terracotta spectrum:

*   **Primary (Clay):** Used for primary actions, active states, and brand-defining moments.
*   **Secondary (Rust):** Used for secondary interactions, depth-level accents, and subtle states.
*   **Tertiary (Burnt Orange):** A high-brightness highlight for notifications and critical focus points.
*   **Surface Palette:** Layers are built using incremental steps of grey (#121212, #1A1A1A) to maintain the nocturnal atmosphere without losing structural definition.

Text contrast is strictly maintained using off-whites and muted clay tones to prevent eye strain.

## Typography

This design system utilizes **Outfit** for all levels, leveraging its geometric clarity and premium feel. 

*   **Headlines:** Utilize semi-bold and bold weights with tighter letter spacing to create a sense of editorial authority.
*   **Body:** Designed for maximum legibility in dark environments, using a slightly larger base size (16px-18px) to accommodate mobile viewing.
*   **Labels:** Use all-caps with generous letter spacing for categorizations and metadata to distinguish them from interactive body text.

## Layout & Spacing

The layout philosophy follows a **fluid grid** model optimized for single-hand mobile use. 

*   **Margins:** Generous 24px side margins ensure content does not hug the edge of the screen, improving focus and reachability.
*   **Tap Targets:** All interactive elements maintain a minimum height of 48px. 
*   **The "Reach Zone":** Critical navigation and primary actions are clustered in the bottom two-thirds of the screen to facilitate thumb-driven interaction.
*   **Vertical Rhythm:** A strict 4px/8px baseline grid is used to maintain consistent stacking, with larger 32px gaps between distinct content sections to create "breathable" luxury.

## Elevation & Depth

Hierarchy in this design system is achieved through **Tonal Layers** and **Subtle Inner Glows**:

1.  **Level 0 (Base):** #0A0A0A.
2.  **Level 1 (Cards/Surfaces):** #121212 with a 1px low-opacity border (#C05746 at 10% opacity).
3.  **Level 2 (Popovers/Modals):** #1A1A1A with a soft, diffused shadow (20px blur, 0.4 opacity) tinted with the primary terracotta color.

To enhance the nocturnal feel, use "Glassmorphism" for navigation bars and overlays: a backdrop blur of 20px combined with a 60% opaque dark fill. This keeps the background context visible while prioritizing the foreground.

## Shapes

The shape language is defined by a consistent **24px (1.5rem)** corner radius. This "smoothly rounded" approach softens the high-contrast color palette, making the interface feel more approachable and modern.

*   **Small Components:** Buttons and input fields use the base 24px radius.
*   **Large Components:** Containers and cards use the same 24px (1.5rem) radius to create a unified and spacious aesthetic.
*   **Interactive Elements:** Selection indicators and chips use a fully pill-shaped (100px) radius to distinguish them from structural containers.

## Components

### Buttons
Primary buttons use a subtle vertical gradient from #C05746 to #8B3E2F. Text is white for maximum contrast. Secondary buttons are "ghost" style with a terracotta border and no fill.

### Cards
Cards are the primary container for event listings. They feature a Level 1 elevation (#121212) and use generous 20px internal padding. Images within cards should have a subtle dark overlay to ensure text legibility.

### Input Fields
Inputs use a dark background (#161616) with a 16px radius. On focus, the border transitions to a 2px solid terracotta stroke with a subtle outer glow.

### Chips & Tags
Used for categories like "Live Music" or "Cocktails." These should be small, pill-shaped, and use high-contrast combinations (e.g., Rust background with white text).

### Bottom Sheets
Given the mobile focus, bottom sheets are preferred over standard modals. They should feature a 24px top-corner radius and a visible handle for swiping, reinforcing the tactile nature of the design system.
