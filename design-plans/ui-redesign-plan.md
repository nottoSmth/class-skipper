# SixSeven — Cohesive Visual & UX Redesign Plan

Written against: `e7ed797`

## Design language

- **Audited surface:** Full application (`/` Home workspace, `/login`, `/settings`, `/admin` and its four editor panels)
- **Design sources:** Source code across `src/app/` and `src/lib/client/components/` (no `DESIGN.md` existed in repository)
- **Brand identity (preserved):** **SixSeven** — ระบบช่วยหาวันโดดเรียน โรงเรียนเตรียมอุดมศึกษา (Triam Udom Suksa School). Primary brand hue is Triam Udom rose-pink (`pink`/`rose`), paired with semantic attendance states (emerald = attended, amber = partial, rose = absent, violet = day off, neutral = future/out-of-range).
- **Governing owners and consumers:**
  - Tokens & typography: `src/app/globals.css`, `src/app/layout.tsx`
  - Global chrome: `src/lib/client/components/Components.tsx` (`Header`)
  - Student workspace: `src/app/page.tsx`, `BuildingRoomSelector.tsx`, `Calendar.tsx`, `Timetable.tsx`, `AbsenceCalculator.tsx`
  - Account surfaces: `src/app/login/page.tsx`, `src/app/settings/page.tsx`
  - Admin console: `src/app/admin/page.tsx`, `TimetableEditor.tsx`, `UserEditor.tsx`, `CalendarEditor.tsx`, `DayOffEditor.tsx`
- **Explicit exceptions:** Preserve the exact Thai quota summary specification in `AbsenceCalculator.tsx` (`{subject} {id} โดย {teacher} ขาด {totalMissed}/{maxAbsence} จากทั้งหมด {totalHours}ชั่วโมงเรียน` + explanatory note), the violet day-off convention referenced in `admin/page.tsx`, and the support contact note in `settings/page.tsx`.

## Evidence chain (Combined `/improve-ui` + Anti-Slop Audit)

1. **Typography & metadata defect (`src/app/layout.tsx`, `src/app/globals.css`):**
   - `body` hardcodes `font-family: Arial, Helvetica, sans-serif;`, overriding the loaded `Geist` variable and leaving Thai typography without a dedicated Thai webfont.
   - Page metadata uses placeholder copy (`"App Name WOW"` / `"Amazing"`).
2. **Mobile viewport overflow & awkward vertical desktop flow (`src/lib/client/components/Calendar.tsx`, `src/app/page.tsx`):**
   - `Calendar.tsx` sets fixed `w-xl` and `min-w-xl` (576px), overflowing mobile screens.
   - `page.tsx` stacks Calendar and AbsenceCalculator in a narrow `max-w-xl` single column on desktop, preventing students from seeing live quota updates while toggling attendance days.
3. **Decorative stacking & card redundancy (`AbsenceCalculator.tsx`, `admin/page.tsx`, `settings/page.tsx`):**
   - `AbsenceCalculator.tsx` repeats subject name, code, and teacher twice inside nested boxes, wrapped under a generic gradient header, plus 4 nested stat tiles per card.
   - `admin/page.tsx` applies four clashing rainbow gradient card headers (`blue/indigo`, `violet/purple`, `emerald/teal`, `pink/rose`) and three conflicting tab colors.
4. **Low-contrast attendance cells & fragile chrome (`Calendar.tsx`, `Timetable.tsx`, `Components.tsx`):**
   - White text on `bg-emerald-400` and `bg-amber-400` fails contrast legibility, especially with `opacity-75` secondary text.
   - `Header` uses translucent `bg-pink-400/50` over scrolling content with font-size jumps (`text-2xl` -> `text-lg`) and a `<details>` dropdown that stays open on outside clicks.
5. **Missing error feedback & inconsistent inputs (`login/page.tsx`, `TimetableEditor.tsx`):**
   - `/login` logs failed authentication only to `console.error` with zero UI feedback and mixes `bg-white` and `bg-slate-50` across sibling inputs.
   - `TimetableEditor.tsx` relies on native `window.prompt` for adding rooms.

## Design decision

Establish an **Editorial Academic Porcelain & Triam Udom Rose** design system:

- **Palette & Depth:** Warm porcelain canvas (`#faf8f9`), crisp pure-white elevated surfaces (`#ffffff`), warm charcoal ink (`#1c191c` primary, `#575055` secondary, `#8c838a` muted), hairline warm borders (`#eae4e7`), anchored by Triam Udom rose-pink (`#e11d74` / `#ec4899` primary accent, `#be185d` deep ink, `#fdf2f7` blush tint).
- **Typography:** Load `IBM Plex Sans Thai` for crisp, balanced Thai & Latin UI copy, `Plus Jakarta Sans` for display headings and the `SixSeven` wordmark, and `JetBrains Mono` for subject codes and tabular numerals (`tabular-nums`).
- **Tactile High-Contrast Semantic System:** Replace low-contrast solid pastel blocks with crisp tinted surfaces, deep WCAG-AAA ink, and vivid semantic indicator dots/accents so both monthly calendars and weekly period grids scan effortlessly without eye strain.
- **Anti-Slop Discipline:** Eliminate decorative rainbow gradient banners, eliminate card-inside-card nesting, replace triple-redundant text with unified typographic hierarchy, and give each page (`/`, `/login`, `/settings`, `/admin`) a purposeful layout tailored to its task.

## Changes

1. **`src/app/layout.tsx` & `src/app/globals.css`**
   - Load `IBM_Plex_Sans_Thai`, `Plus_Jakarta_Sans`, and `JetBrains_Mono`; define semantic CSS custom properties and Tailwind `@theme inline` tokens; add smooth focus-visible rings and reduced-motion safeguards; update metadata to `SixSeven`.
2. **`src/lib/client/components/Components.tsx` (`Header`)**
   - Redesign into a refined, stable-height translucent porcelain header with a signature Triam Udom rose top hairline, geometric `67` monogram mark, clear navigation, and an accessible interactive user menu (outside-click & `Escape` dismissal, role pill, Thai/clean labels).
3. **`src/app/page.tsx` & `src/lib/client/components/BuildingRoomSelector.tsx`**
   - Redesign `/` into a responsive workspace: compact hero/context bar with integrated room selector, then a desktop 2-column split (sticky Calendar on left, live Absence Calculator on right) collapsing smoothly on mobile/tablet.
4. **`src/lib/client/components/Calendar.tsx` & `src/lib/client/components/Timetable.tsx`**
   - Make month carousel 100% fluid (`w-full`) across all viewports; elevate calendar cells with high-contrast semantic styling, subtle hover/press feedback, and refined Today ring; upgrade the weekly Timetable modal with `Escape` key support, crisp header, and legible period cards.
5. **`src/lib/client/components/AbsenceCalculator.tsx`**
   - Add a real-data semester summary strip (total subjects, safe, warning/at-limit, over-quota); remove redundant nested boxes while preserving the exact required Thai quota formula readout; refine progress bar and inline metrics.
6. **`src/app/login/page.tsx` & `src/app/settings/page.tsx`**
   - Craft an asymmetric editorial split layout on `/login` with inline error handling and consistent inputs; refine `/settings` with password visibility toggles, live requirement checks, and clean non-gradient framing.
7. **`src/app/admin/page.tsx` & `src/app/admin/_components/*`**
   - Unify the Admin Console into the same porcelain + charcoal + Triam Udom rose system; replace rainbow headers with crisp editorial headers and consistent rose active tabs; replace `window.prompt` in `TimetableEditor` with an inline room-creation bar; upgrade `UserEditor`, `CalendarEditor`, and `DayOffEditor` (2-column responsive month grid, dirty-state cues, unified toasts).

## Preservation & Validation

- **Preserve:** All Firestore paths, API routes, JWT session cookie flow, `localStorage` attendance sync, attendance calculation math (`Math.floor(totalHours * 0.20)`), and role-based access guards.
- **Validation:**
  - `npm run lint` and `npm run build` succeed cleanly with zero TypeScript or ESLint errors.
  - Visual & responsive verification across desktop and mobile viewports.
