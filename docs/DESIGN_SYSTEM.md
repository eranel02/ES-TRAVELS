# Design system

Goal: a calm, professional, information-dense workspace for daily use by
travel agents. Inspiration: the usability of Linear/Notion/Monday — not their
look. Hebrew-first, RTL-native, works equally in LTR.

## Tokens (`src/app/globals.css`)

Semantic CSS variables, mapped to Tailwind via `@theme inline`. Components use
only semantic names (`bg-surface`, `text-muted-foreground`, `bg-accent`…).

| Token | Light | Use |
| --- | --- | --- |
| `primary` | deep navy | primary actions, avatar, brand |
| `accent` | turquoise | quick actions, active nav icon, progress, links |
| `background` / `surface` / `surface-muted` | cool neutrals | page / cards / table headers |
| `border`, `input`, `ring` | | 1px borders, field borders, focus ring |
| `success` (+`-soft`) | green | positive financial/operational status |
| `warning` (+`-soft`) | amber | pending actions |
| `danger` (+`-soft`) | red | overdue, critical, destructive |
| `sidebar*` | navy family | navigation column |

Dark mode: `.dark` on `<html>` (cookie `theme`) swaps every token.
Agency branding: `agencies.brand_primary/brand_accent` (validated hex);
applied to customer-facing pages in Phase 3+, previewed in Settings.

## Typography
Heebo (Hebrew + Latin) via `next/font`. Sizes: page title `text-2xl
semibold`, card title `text-base semibold`, body `text-sm`, meta `text-xs`.

## Layout
* Desktop: sticky collapsible sidebar (64 → 16 width units), sticky top bar
  (search, quick create, language, theme, account), content max-w-7xl.
* Mobile (< lg): sidebar becomes a slide-over sheet from the inline-start edge;
  lists become stacked rows; no horizontal page scrolling (E2E-tested).
* Cards: 1px border, `rounded-lg`, no heavy shadows. Shadows only on overlays.

## RTL / mixed content rules
* Only logical utilities: `ms/me/ps/pe/start/end/text-start/text-end`.
* Directional icons flip with `rtl:-scale-x-100` (arrows, plane, sign-out).
* Emails, phone numbers, URLs, codes, slugs, currency codes: `dir="ltr"`
  (inputs) or `<bdi dir="ltr">` (inline text). Numbers: `tabular-nums`.
* Never concatenate translated strings; use ICU messages with rich tags.

## Components (`src/components/ui`)
Button (primary/accent/outline/ghost/danger/link; sm/md/lg/icon), Input,
Textarea, NativeSelect, Label, Field (label + hint + translated error with
`aria-describedby`), Card*, Badge (tones), Alert (info/success/warning/danger
with roles), Skeleton, DropdownMenu*, Sheet*, SubmitButton (pending state).

## States
Every screen provides: loading (`loading.tsx` skeletons), empty (explicit
text, never fake numbers), error (`error.tsx` with retry), success (inline
alert), and forbidden (read-only notice or 404 for inaccessible areas).
Primary row actions are always visible (no hover-only actions) for touch.

## Accessibility
Skip link, landmark roles, `aria-current` in nav, labelled icon buttons,
visible focus ring, `aria-invalid` + described errors, color is never the
only signal (badges have text). Contrast target WCAG AA.
