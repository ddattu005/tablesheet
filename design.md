# TableSheet — Design System (`design.md`)

**Genre:** **Quiet** (editorial hospitality stationery × Flighty clarity).  
**Positioning:** *Social Tables draws the room. TableSheet turns the room into the numbers.*

## 1. 60 / 30 / 10 Color System
- **60% Canvas:** Warm paper ivory `#FAF9F7` (`#111110` matte ink on dark event pass/run-sheet headers).
- **30% Surfaces:** Pure white `#FFFFFF` and warm tint `#F3F1EC` separated by **alpha borders** (`border-black/[0.08]`, `divide-black/[0.06]` on light; `border-white/[0.12]` on dark) instead of opaque gray boxes.
- **10% Accent:** Forest green `#1B4D3E` reserved strictly for primary CTAs and confirmed/approved states.
- **Semantic Alert:** Crimson `#B91C1C` reserved strictly for **severe allergies** (anaphylactic / celiac / cross-contact risk).
- **Amber Diff:** `#B45309` reserved strictly for pending/updated highlights (`border-l-2 border-amber-500 bg-amber-500/[0.06]`).

## 2. Typography
- **Display:** `Fraunces` (editorial serif, tight tracking `-0.02em`, leading `1.06` on page headlines).
- **Body / UI:** `Inter` (regular weight for body copy, `tabular-nums` on every price, headcount, seat count, time, and metric).
- **Casing:** Sentence case for headings, labels, and buttons (`Banquet event orders`, `Save & publish`).

## 3. Shape, Depth & Motion
- **Concentric radii:** Inner radius ≤ outer radius minus padding (`rounded-2xl p-5` → `rounded-lg`; `rounded-3xl p-6` → `rounded-xl` / `rounded-lg`).
- **Tactile mass:** Primary and secondary buttons respond to press with `transform: scale(0.97)` over `120ms`.
- **Flat hierarchy:** Prefer hairline dividers (`border-y border-black/[0.08]`) over boxed KPI grids.

## 4. Mobile Precision
- Use `min-h-dvh` instead of `min-h-screen` to avoid Safari viewport bugs.
- Minimum `16px` font size on form inputs below `640px` to prevent iOS auto-zoom.
- Use `inputMode="numeric"` on headcount, seat, and price inputs.
- Minimum `44px` (`min-h-11`) tap height on primary actions.
- Apply `-webkit-tap-highlight-color: transparent` and `overscroll-contain` on scrollable modals.

## 5. Never List
- No purple/blue AI gradient glows or blurred decorative orbs.
- No `Sparkles` icons or emoji UI icons.
- No rainbow multi-color pill soup on department labels or card headers.
- No decorative all-caps eyebrows above every heading or unverified hype stats ("10x faster").
- No visible developer version tags (`v1`, `v2`, `v3`) on hospitality screens.
