---
name: namaz-together-design
description: >-
  Enforce the Namaz Together minimal neutral design system, WCAG 2.2 AA light/dark tokens,
  responsive desktop-sidebar and mobile-drawer layouts, accessible component states, and
  anti-AI-slop visual restraint. Activate before building or reviewing any UI page or component.
---

# Namaz Together — Design System & UI Craft Skill

All rules here are subordinate to `AGENTS.md`, `docs/DESIGN_SYSTEM.md`, and `docs/UI_UX_GUIDELINES.md`.

## Core Visual Direction
- **Minimal modern neutral** productivity interface with restrained green accents for completed prayer states.
- **Strictly avoid:** decorative gradients, glassmorphism, glowing effects, oversized hero headings inside the dashboard, overly rounded pill cards, emoji-based UI icons, random stock imagery, and meaningless animations.
- **Typography:** System sans (`Inter` fallback stack), `tabular-nums` for all counts, dates, streaks, and prayer times. Body 16px, secondary 14px, headings 20–28px.
- **Spacing & Radius:** 4/8/12/16/24/32px scale; 8px controls, 10–12px cards; subtle 1px borders (`--border`) instead of heavy shadows.
- **Icons:** Lucide React only at consistent 16px / 20px / 24px sizes.

## Verified WCAG 2.2 AA Tokens (Light & Dark)
- Use semantic CSS custom properties (`--bg`, `--surface`, `--surface-subtle`, `--text`, `--text-muted`, `--border`, `--border-strong`, `--primary`, `--primary-text`, `--primary-foreground`, `--danger`, `--danger-text`, `--warning`) defined in `src/styles/tokens.css`.
- Never hardcode raw Tailwind palette colors (`bg-emerald-500`, `text-gray-400`) where a semantic token exists.
- Ensure both Light and Dark themes preserve ≥ 4.5:1 contrast for normal text and ≥ 3:1 for UI borders/controls.
- Never convey prayer status by color alone — always pair with explicit text labels and distinct Lucide icons.

## Responsive & Accessible Requirements
- **Desktop (`>= 1024px`):** Fixed 240px left sidebar, max-width 1440px content container, 24px gutters.
- **Tablet & Mobile (`< 1024px`):** Single-column layout with accessible slide-over navigation drawer, 16px gutters, zero horizontal overflow across `320, 375, 390, 768, 1024, 1280, 1440, 1920px`.
- **Every view must implement:** loading skeleton, empty state, error state with retry, success feedback, disabled state, and high-contrast `focus-visible` keyboard ring.
- **Motion:** Wrap app in `<MotionConfig reducedMotion="user">` and honor `@media (prefers-reduced-motion: reduce)`.
- **Charts:** Always provide an accessible textual or table summary equivalent.

## Mandatory Verification Before Marking UI Done
1. Inspect rendered desktop, tablet, and mobile views in the browser.
2. Verify both light and dark themes visually.
3. Confirm 0 console errors, 0 failed essential network requests, and 0 horizontal overflow.

