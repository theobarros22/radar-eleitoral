---
name: Strategic War Room
colors:
  surface: '#101415'
  surface-dim: '#101415'
  surface-bright: '#363a3b'
  surface-container-lowest: '#0b0f10'
  surface-container-low: '#181c1d'
  surface-container: '#1c2021'
  surface-container-high: '#272b2c'
  surface-container-highest: '#313536'
  on-surface: '#e0e3e4'
  on-surface-variant: '#bec9c6'
  inverse-surface: '#e0e3e4'
  inverse-on-surface: '#2d3132'
  outline: '#889391'
  outline-variant: '#3f4947'
  surface-tint: '#87d4cb'
  primary: '#87d4cb'
  on-primary: '#003733'
  primary-container: '#5ba8a0'
  on-primary-container: '#003a36'
  inverse-primary: '#0e6a63'
  secondary: '#ffb4ab'
  on-secondary: '#690006'
  secondary-container: '#921416'
  on-secondary-container: '#ff9f95'
  tertiary: '#8ccdff'
  on-tertiary: '#00344e'
  tertiary-container: '#38a3e3'
  on-tertiary-container: '#003652'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#a3f1e8'
  primary-fixed-dim: '#87d4cb'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#00504b'
  secondary-fixed: '#ffdad6'
  secondary-fixed-dim: '#ffb4ab'
  on-secondary-fixed: '#410002'
  on-secondary-fixed-variant: '#8e1114'
  tertiary-fixed: '#cae6ff'
  tertiary-fixed-dim: '#8ccdff'
  on-tertiary-fixed: '#001e2f'
  on-tertiary-fixed-variant: '#004b6f'
  background: '#101415'
  on-background: '#e0e3e4'
  surface-variant: '#313536'
  surface-border: '#1B4D5C'
  surface-subtle: '#141A1C'
  data-blue: '#2D9CDB'
  alert-critical: '#E6534A'
  intel-teal: '#5BA8A0'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  data-mono-lg:
    fontFamily: JetBrains Mono
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 28px
    letterSpacing: -0.01em
  data-mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-caps:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.08em
  headline-md-mobile:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  gutter: 16px
  margin-desktop: 32px
  margin-mobile: 16px
  panel-gap: 1px
---

## Brand & Style

This design system is engineered for the high-stakes environment of electoral intelligence. It adopts a **Tactical High-Contrast** style, blending the information density of a Bloomberg Terminal with the sleek, analytical sophistication of modern defense software.

The UI communicates absolute authority and precision. It utilizes a "Deep Dark" color profile to minimize eye strain during long monitoring sessions while using high-chroma accents to direct attention to critical data shifts. The aesthetic is clinical, technical, and urgent, ensuring that every visual element serves a functional purpose in the decision-making process. Key characteristics include:
- **Zero-Latency Visuals:** Sharp edges and rapid transitions.
- **Data-First Hierarchy:** Prioritizing telemetry and real-time metrics over decorative imagery.
- **Glassmorphic Overlays:** Subtle translucency on secondary panels to maintain environmental awareness of the main dashboard.

## Colors

The palette is anchored in a near-black "Void" surface (`#0B0F10`) to provide maximum contrast for data visualization. 

- **Primary (Intel Teal):** Used for primary actions, active states, and "intelligence-led" insights. It represents stability and analytical clarity.
- **Secondary (Alert Orange):** Reserved strictly for critical warnings, negative trends, or high-priority alerts that require immediate intervention.
- **Tertiary (Opportunity Blue):** Used to highlight favorable trends, growth areas, or emerging demographic opportunities.
- **Neutral/Borders:** We use a deep teal-tinted border (`#1B4D5C`) instead of pure gray to maintain the technical "War Room" atmosphere even in structural elements.

## Typography

The typography strategy employs a dual-font system to separate narrative from telemetry.

- **Inter** is the workhorse for the UI structure, headings, and descriptive text. It provides modern legibility and a clean, neutral tone.
- **JetBrains Mono** is utilized for all dynamic data points, timestamps, coordinates, and technical labels. The monospaced nature ensures that jumping numbers during real-time updates do not cause layout shifts, maintaining visual stability.

All labels for data widgets should use `label-caps` to evoke a "instrument panel" feel. Large metrics should use `data-mono-lg` to emphasize their technical origin.

## Layout & Spacing

This design system uses a **Rigid Grid** model inspired by industrial monitors. 

- **Layout Model:** A 12-column grid for desktop with 1px gaps between secondary panels to create a "tiled" cockpit effect. 
- **Information Density:** High. Padding is kept tight (8px-12px within components) to maximize the amount of visible data on a single screen.
- **Responsive Behavior:** On mobile, panels stack vertically. Data density is reduced by hiding secondary telemetry columns in tables, prioritizing the "Alert" and "Primary Metric" columns.
- **Side Panels:** Use fixed-width lateral panels (320px) for global filters and live feeds, utilizing a light glassmorphism backdrop-blur (20px) to separate them from the main map/data canvas.

## Elevation & Depth

In this dark-mode environment, depth is achieved through **Tonal Layering** and **Luminescent Outlines** rather than traditional shadows.

1.  **Floor:** The base background (`#0B0F10`).
2.  **Raised Panels:** Surfaces use `#141A1C` with a 1px solid border of `#1B4D5C`. 
3.  **Active/Hover State:** Elements do not lift; instead, their borders "glow" by increasing the brightness of the Teal or Orange accent.
4.  **Glassmorphism:** Navigation rails and modal overlays use a 60% opacity version of the neutral color with a heavy background blur. This allows the user to see movement on the maps or charts behind the UI.
5.  **Shadows:** When used for modals, use a sharp, zero-blur "spread" shadow to simulate a hard light source typical of technical displays.

## Shapes

The shape language is **Soft-Technical**. We avoid aggressive roundedness to maintain a professional, serious architectural feel.

- **Standard UI Elements:** (Buttons, Inputs, Cards) use a 4px (Soft) radius.
- **Data Points:** Small circular pips are used for status indicators.
- **Charts:** Line graphs should use sharp angles or very minimal smoothing to emphasize the raw accuracy of the data.
- **Active Indicators:** Vertical 2px bars on the left side of a card or list item signify the current selection.

## Components

- **Buttons:** Primary buttons use a solid Teal (`#5BA8A0`) with black text for maximum legibility. Secondary buttons are ghost-style with a Teal border. Critical buttons (e.g., "Deploy Alert") use solid Orange.
- **Telemetry Chips:** Small, monospaced badges with background tints (e.g., a subtle Emerald green background with bright Emerald text) to indicate percentage shifts or status.
- **Input Fields:** Darker than the panel surface, with a 1px Teal bottom border that expands to a full outline on focus.
- **Cards/Modules:** Every module must have a header with a `label-caps` title and a monospaced "Last Updated" timestamp in the top right.
- **Data Grids:** Zebra-striping is forbidden. Use 1px Teal-tinted dividers and highlight rows on hover with a subtle background shift.
- **Live Feed List:** A vertical list of brief text updates, preceded by a monospaced timestamp and a color-coded status pip (Teal for Info, Orange for Alert).