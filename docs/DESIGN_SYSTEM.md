# Design System

## Aesthetic Direction
Minimal modern neutral productivity dashboard with restrained green accents for completed prayer states. Clean visual hierarchy, crisp 1px subtle borders, generous scannability, zero decorative gradients, zero glassmorphism, zero generic AI artwork, and no emoji UI icons (Lucide icons only at consistent 16/20/24px sizes).

## Verified WCAG 2.2 AA Color Tokens

All foreground/background pairs below were mathematically verified against WCAG 2.2 luminance contrast thresholds (≥ 4.5:1 normal text, ≥ 3.0:1 UI components).

### Light Theme
| Token | Hex | Contrast Verified | Usage |
|---|---|---|---|
| `--bg` | `#F7F8F7` | — | App canvas |
| `--surface` | `#FFFFFF` | — | Cards, panels, sidebar, inputs |
| `--surface-subtle` | `#F0F3F1` | — | Hover states, subtle headers, skeleton base |
| `--text` | `#17221D` | 15.37:1 on `--bg`, 16.37:1 on `--surface` (AAA) | Primary text |
| `--text-muted` | `#4B5B53` | 6.75:1 on `--bg`, 7.19:1 on `--surface` (AA/AAA) | Secondary labels, captions |
| `--border` | `#D6DFD9` | Subtle container divider | Card/panel dividers |
| `--border-strong` | `#73857B` | > 3.5:1 on `--surface` | Input borders, interactive outlines |
| `--primary` | `#1F634A` | 7.14:1 on `--surface`, 6.70:1 on `--bg` (AA/AAA) | Primary actions, completed prayer indicator |
| `--primary-foreground` | `#FFFFFF` | 7.14:1 on `--primary` (AAA) | Text/icons on primary button |
| `--primary-subtle` | `#E7F2ED` | — | Soft completed badge background |
| `--danger` | `#A12D36` | 7.13:1 on `--surface` (AAA) | Destructive actions, error text |
| `--danger-foreground` | `#FFFFFF` | 7.13:1 on `--danger` (AAA) | Text on danger button |
| `--warning` | `#8A5600` | 6.16:1 on `--surface` (AA) | Caution/unlogged reminder badges |

### Dark Theme
| Token | Hex | Contrast Verified | Usage |
|---|---|---|---|
| `--bg` | `#111815` | — | App canvas |
| `--surface` | `#18211D` | — | Cards, panels, sidebar, inputs |
| `--surface-subtle` | `#202C27` | — | Hover states, subtle headers, skeleton base |
| `--text` | `#F1F5F2` | 16.38:1 on `--bg`, 14.98:1 on `--surface` (AAA) | Primary text |
| `--text-muted` | `#A8B5AD` | 8.48:1 on `--bg`, 7.75:1 on `--surface` (AAA) | Secondary labels, captions |
| `--border` | `#28352F` | Subtle container divider | Card/panel dividers |
| `--border-strong` | `#6B8075` | > 3.5:1 on `--surface` | Input borders, interactive outlines |
| `--primary` | `#1E6B4F` | 6.42:1 with `#FFFFFF` (AA) | Primary filled buttons |
| `--primary-text` | `#5CC29A` | 7.56:1 on `--surface`, 8.27:1 on `--bg` (AAA) | Accent text, active nav, completed icons |
| `--primary-foreground` | `#FFFFFF` | 6.42:1 on `--primary` (AA) | Text/icons on primary button |
| `--primary-subtle` | `#1A332A` | — | Soft completed badge background |
| `--danger` | `#A8323B` | 6.59:1 with `#FFFFFF` (AA) | Destructive filled buttons |
| `--danger-text` | `#F07A82` | 6.13:1 on `--surface` (AA) | Error text, danger links |
| `--danger-foreground` | `#FFFFFF` | 6.59:1 on `--danger` (AA) | Text on danger button |
| `--warning` | `#E5B04C` | 8.36:1 on `--surface` (AAA) | Caution/reminder text & icons |

## Typography, Spacing & Layout
- **Font stack:** System sans (`Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) with `tabular-nums` for counts, dates, streaks, and prayer times.
- **Scale:** 14px secondary/meta, 16px body, 20px section title, 24–28px page heading (never oversized hero display text inside the dashboard).
- **Spacing:** 4 / 8 / 12 / 16 / 24 / 32px scale.
- **Radius:** 8px controls/inputs, 10–12px cards/dialogs. Subtle borders over heavy drop shadows.
- **Layout:** Desktop sidebar `240px`, main content max-width `1440px`, `24px` desktop gutters (`16px` mobile). Tablet collapses sidebar; mobile uses single column + accessible slide-over drawer.
- **Breakpoints:** 640 / 768 / 1024 / 1280px. Responsive test widths: `320, 375, 390, 768, 1024, 1280, 1440, 1920px`.
- **Accessibility:** Interactive touch targets ≥ 44×44px on touch viewports; high-contrast `2px` visible keyboard focus ring (`focus-visible`); status always communicated via text + icon, never color alone; `prefers-reduced-motion` respected globally; all charts paired with accessible textual/table equivalents.
