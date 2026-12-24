# Build Prompt: Digital Wedding Invitation Platform

> **How to use this file**
> 1. Create an empty folder, open it in VS Code, and save this file in it as `docs/PROJECT_SPEC.md`.
> 2. In Claude Code, type: **"Read docs/PROJECT_SPEC.md fully. Then follow Section 16 (Build Plan) phase by phase. Stop after each phase so I can test it."**
> 3. All decisions in Section 2 are confirmed and final.

---

## 0. Your role and how to work

You are a senior full-stack engineer building a production-ready web application from scratch. This document is the single source of truth.

Working rules:

- Read this whole document before writing any code. Ask me questions only if something is truly blocking; otherwise pick the most sensible option, write it down in `docs/DECISIONS.md`, and continue.
- Build in the phases listed in Section 16. At the end of each phase: run the type check, lint and tests, run the app, summarise what was built, list anything left out, and wait for my "continue".
- Create and keep up to date a `CLAUDE.md` in the repo root with: the stack, folder layout, commands (dev, build, test, lint, db migrate, db seed), coding conventions and the current phase.
- Use TypeScript in strict mode everywhere. No `any` unless commented why.
- Never commit secrets. All secrets go in `.env.local`, and you keep an up-to-date `.env.example` with every variable and a comment explaining it.
- Use the latest stable versions of every library. Check the official docs if an API might have changed.
- The visual design must be **original**. The reference site below is only for understanding features and user flow. Do not copy its branding, images, text, music, logos or exact layout.
- Write clean, commented, modular code. Keep components small. Validate every input on the server.

---

## 1. Project overview

A web platform for **digital wedding invitations**, aimed at Sri Lankan weddings.

It has two sides:

1. **Admin panel**: where the couple (or a helper or planner) sets up the wedding details once, adds guests, sends each guest a personal invitation link through WhatsApp, and tracks who is coming.
2. **Guest invitation page**: a beautiful, animated, mobile-first page that each guest opens from their own personal link. It greets the guest by name, plays background music, animates as the guest scrolls, lets the guest confirm attendance (RSVP), and lets them add the wedding to Google Calendar.

**Core idea:** one wedding = one base template (venue, date, timeline, photos, music, theme). Only the guest-specific parts (guest name, seat limit, RSVP) change from link to link.

**Feature reference (flow only, do not copy design):** `https://invitation.lk/i/24zfd5t5?g=5gss6rbj61cs`
The guest experience there is: loading heart animation → closed envelope with the couple's initials on a wax seal and the text "Tap the seal to open" → tap opens the envelope, the letter slides out and soft music starts → "Specially for <guest name>" → scrolling sections (parents' blessing, couple names, date and venue, couple photo, countdown, Poruwa ceremony, gallery, event timeline, map, Add to Calendar, RSVP, closing note, call buttons for bride and groom).

---

## 2. Key decisions (confirmed)

| Topic | Decision | Notes |
|---|---|---|
| Number of weddings | **Multi-wedding.** One deployment can hold many weddings. A Super Admin creates weddings and assigns Wedding Admins (couples or helpers). A Wedding Admin sees only their own weddings. | If I only need one wedding, the same design still works with a single wedding. |
| WhatsApp sending | **Free `wa.me` click-to-send** (one tap per guest, opens WhatsApp with the message pre-filled). | Build the code so a paid WhatsApp Business Cloud API sender can be plugged in later behind a feature flag (`WHATSAPP_PROVIDER=wame|cloud_api`). Implement `wame` fully; implement `cloud_api` as an interface plus a stub with clear TODOs. |
| Languages | **English, Sinhala (සිංහල) and Tamil (தமிழ்)** for the guest page. Admin panel in English. | Wedding text fields can be entered per language. Guest page has a language switch; default language is set per wedding and can be set per guest. |
| RSVP answers | **Attending / Not attending / Maybe** (Maybe can be turned off per wedding). | |
| Extra RSVP questions | **Configurable.** Built-in optional fields: wishes message, meal preference, dietary needs. Admin can add custom questions (text, single choice, yes/no). | |
| Stack | Next.js (App Router) + TypeScript + Tailwind CSS + PostgreSQL + Prisma, hosted on Vercel. | See Section 4. |
| Time zone | All wedding times are stored and shown in `Asia/Colombo` (UTC+05:30). | Store timestamps in UTC; convert for display. |
| Currency/payments | None. No payment features. | |

---

## 3. User roles and permissions

| Role | Can do |
|---|---|
| **Super Admin** | Everything. Create, edit, archive and delete weddings. Create Wedding Admin accounts and assign them to weddings. See all data. Manage built-in themes and music library. |
| **Wedding Admin** | For weddings assigned to them only: edit wedding setup, manage guests, send invites, view and edit RSVPs, export data. Can invite another helper (as Wedding Admin or Viewer) to the same wedding. |
| **Viewer** (optional helper) | Read-only access to the guest list and RSVP dashboard of an assigned wedding. |
| **Guest** (no login) | Opens their personal link, views the invitation, submits or changes their own RSVP until the deadline. |

Enforce permissions on the **server** for every API route and server action, never only in the UI.

---

## 4. Technology stack and architecture

### 4.1 Stack

- **Framework:** Next.js (latest stable, App Router), React, TypeScript (strict).
- **Styling:** Tailwind CSS + shadcn/ui components for the admin panel. Custom hand-styled components for the guest invitation page.
- **Animation:** Framer Motion (or Motion) for reveals and the envelope; CSS keyframes for simple loops (petals, pulse). Must respect `prefers-reduced-motion`.
- **Database:** PostgreSQL (Supabase or Neon in production; Docker Postgres locally).
- **ORM:** Prisma, with migrations and a seed script.
- **Auth:** Auth.js (NextAuth) with email + password (credentials provider, bcrypt/argon2 hashing). Session cookies, httpOnly, secure.
- **File storage:** S3-compatible storage (Supabase Storage, Cloudflare R2 or AWS S3) via a small `storage` service so the provider can change. Local disk adapter for development.
- **Image handling:** resize and compress uploaded images server-side (sharp) into WebP at a few sizes; use `next/image`.
- **Forms and validation:** React Hook Form + Zod. Share the same Zod schemas between client and server.
- **Data tables:** TanStack Table for the guest list and RSVP table.
- **Charts:** Recharts for the dashboard.
- **Excel/CSV:** SheetJS (`xlsx`) or `exceljs` for import and export; Papa Parse for CSV.
- **i18n:** `next-intl` for UI strings in en / si / ta.
- **Fonts:** Google Fonts via `next/font`: an elegant script font for names, a serif for headings, a clean sans for body, plus Noto Sans Sinhala and Noto Sans Tamil.
- **Testing:** Vitest for unit tests, Playwright for end-to-end tests.
- **Code quality:** ESLint, Prettier, Husky + lint-staged pre-commit hook.
- **Hosting:** Vercel. Environment variables in Vercel settings.

### 4.2 Architecture

```
Browser (guest, mobile)           Browser (admin, desktop/mobile)
        │                                   │
        ▼                                   ▼
  Public route /i/[weddingCode]       Protected routes /admin/*
  (Server Component, SSR, noindex)    (Auth.js session required)
        │                                   │
        └──────────────┬────────────────────┘
                       ▼
          Next.js Server Actions + Route Handlers (/api/*)
          - Zod validation  - permission checks  - rate limiting
                       │
          ┌────────────┼──────────────┬───────────────┐
          ▼            ▼              ▼               ▼
      Prisma ORM   Storage service  WhatsApp service  Calendar service
          │        (S3/Supabase)    (wa.me / cloud)   (Google link + .ics)
          ▼
      PostgreSQL
```

### 4.3 Folder structure

```
/src
  /app
    /(public)/i/[weddingCode]/page.tsx        ← guest invitation page
    /(public)/i/[weddingCode]/opengraph-image.tsx
    /(public)/api/rsvp/route.ts               ← or server action
    /(public)/api/calendar/[weddingCode]/route.ts  ← .ics download
    /(admin)/admin/login/page.tsx
    /(admin)/admin/page.tsx                   ← wedding list / home
    /(admin)/admin/weddings/[id]/setup/...    ← wedding setup tabs
    /(admin)/admin/weddings/[id]/guests/...
    /(admin)/admin/weddings/[id]/send/...
    /(admin)/admin/weddings/[id]/rsvps/...
    /(admin)/admin/weddings/[id]/preview/...
    /(admin)/admin/users/...                  ← super admin only
  /components
    /invitation   ← envelope, sections, music player, countdown, rsvp form
    /admin        ← forms, tables, dashboard cards
    /ui           ← shadcn components
  /lib
    auth.ts, db.ts, permissions.ts, codes.ts, whatsapp/, calendar.ts,
    storage/, i18n/, validation/ (zod schemas), excel.ts, rate-limit.ts
  /messages       ← en.json, si.json, ta.json
/prisma
  schema.prisma, seed.ts, /migrations
/public
  /themes/<theme>/…  /music/…  /fonts/…
/tests
  /unit  /e2e
/docs
  PROJECT_SPEC.md (this file), DECISIONS.md, DEPLOYMENT.md
```

---

## 5. Personal invitation links

URL pattern:

```
https://<domain>/i/<weddingCode>?g=<guestCode>
```

- `weddingCode`: short, readable-but-random code for the wedding (8 chars, lowercase letters and digits, unique). Example: `24zfd5t5`. Optionally the admin can set a custom slug like `kasun-nethmi`.
- `guestCode`: **cryptographically random**, 12 characters from `[a-z0-9]` (use `crypto.randomBytes` / nanoid with a custom alphabet), unique across the system. Never sequential, never guessable.

Behaviour:

1. Server reads both codes. If the wedding code is invalid → friendly 404 page.
2. If the guest code is valid → render the invitation with that guest's name, seat limit, language and existing RSVP.
3. If the guest code is missing or invalid → render the invitation with a generic greeting ("Dear Guest"). RSVP section shows either nothing, or (configurable per wedding, `allowPublicRsvp`) a form that asks for name and phone and creates a guest record marked `source = public`.
4. On the **first** open of a valid guest link, record `firstOpenedAt` and set invite status to `OPENED`. On every open, increment `openCount` and update `lastOpenedAt`. Ignore known link-preview bots (WhatsApp, Facebook, Telegram crawlers by user-agent) so a preview does not count as "opened".
5. Admin can **regenerate** a guest's code. The old link then shows the generic invitation (not that guest's data).
6. If the wedding is **unpublished/draft**, the public link shows a "This invitation is not available yet" page (admins can still use Preview).
7. If the wedding is **archived** (after the event), the page still loads but RSVP is closed and a "Thank you for celebrating with us" note shows.

Every invitation page must have:
- `<meta name="robots" content="noindex, nofollow">` and an `X-Robots-Tag: noindex` header.
- Open Graph and Twitter tags (title like "Kasun & Nethmi are getting married", description with the date, and a preview image generated from the couple photo + names via `opengraph-image.tsx`) so the link looks good in WhatsApp.

---

## 6. Admin panel: features in detail

General UI: left sidebar (collapsible on mobile) with the current wedding's name at the top and a wedding switcher. Pages: **Overview, Wedding Setup, Guests, Send Invites, RSVP Dashboard, Preview, Settings**. Super Admin also sees **Weddings** and **Users**. Admin panel must work well on a phone too.

### 6.1 Authentication

- Login page with email + password. "Forgot password" by emailed reset link (use Resend or SMTP; if no email provider is set, Super Admin can reset passwords from the Users page).
- Rate-limit login attempts (for example 5 per 15 minutes per IP + email).
- Logout. Session expiry after 7 days of inactivity.
- Super Admin is created by the seed script from env vars `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.

### 6.2 Weddings list (Super Admin) / Home

- Cards for each wedding: couple names, date, status (Draft / Published / Archived), guests count, RSVP progress bar.
- Create wedding (name of couple + date is enough to start; everything else filled later).
- Duplicate a wedding (copies setup, not guests). Archive. Delete (with typed confirmation).

### 6.3 Wedding Setup (the base template)

Split into tabs with autosave or clear "Save" buttons, and a live **Preview** side panel on desktop.

**a) Couple and family**
- Bride full name, groom full name, short display names (e.g. "Nethmi" & "Kasun").
- Initials for the wax seal (auto-filled from names, editable, e.g. "K & N").
- Bride's parents' names, groom's parents' names, and the blessing line ("With the blessings of…"). Editable per language.
- Bride's phone, groom's phone (for call buttons). Option to hide each.

**b) Date and venue**
- Wedding date, start time, end time (Asia/Colombo).
- Venue/hotel name, hall name, full address.
- Location: paste a Google Maps link **or** enter latitude/longitude **or** pick on a map. Store lat/lng and the maps URL. Used for the embedded map and the "Get directions" button.
- Dress code (optional text).

**c) Event timeline**
- Ordered list of events. Each event: title (per language), date, start time, optional end time, place (optional, defaults to venue), short description, icon (choose from a set: rings, poruwa, registration, reception, dinner, music, camera, car).
- Drag to reorder. Add, edit, delete.
- Mark one event as **Poruwa ceremony** to show it in its own highlighted section (with the auspicious time / nekath).

**d) Photos**
- Upload main couple photo (required before publishing) with a crop tool (portrait 4:5).
- Upload gallery photos (up to 20), drag to reorder, add captions, delete.
- Optional cover/hero image.
- Accept JPG, PNG, WebP, HEIC; max 10 MB each; resize server-side.

**e) Music**
- Choose a track from a built-in library (3 to 5 royalty-free tracks I will place in `/public/music`, with a placeholder file and a note in the README about licensing) **or** upload an MP3 (max 10 MB).
- Set start offset (seconds) and volume. Toggle music on/off for the wedding.

**f) Theme and design**
- Choose from at least **3 original themes**, for example: "Ivory & Gold" (classic, cream background, gold foil accents), "Blush Floral" (soft pink, watercolor flowers), "Royal Maroon" (deep maroon and gold, traditional Sri Lankan motifs). Each theme defines colors, fonts, decorative SVG ornaments, envelope colour and seal colour.
- Optional custom accent colour.
- Toggle which sections are shown: parents' blessing, countdown, Poruwa, gallery, timeline, map, calendar button, RSVP, wishes wall, call buttons, dress code.

**g) Texts and languages**
- Default language (en / si / ta). Enable/disable each language.
- For each enabled language: welcome text, invitation sentence, closing note ("We look forward to celebrating with you"), RSVP intro text. Provide good default texts in all three languages.

**h) RSVP settings**
- RSVP deadline (date/time). After it the form locks.
- Allow "Maybe" (on/off).
- Default max seats per invite (used when adding guests).
- Built-in optional fields on/off: wishes message, meal preference (admin defines options, e.g. Veg / Non-veg), dietary notes.
- Custom questions: add questions with type (short text, single choice, yes/no), required or not, per-language label.
- Allow public RSVP from the generic link (on/off).
- Show wishes wall on the invitation (on/off; admin approves messages before they show).

**i) Message template** (used in Send Invites)
- Template text with placeholders: `{guest_name}`, `{bride_name}`, `{groom_name}`, `{date}`, `{time}`, `{venue}`, `{link}`, `{rsvp_deadline}`.
- Separate reminder template.
- One template per language; the guest's language picks which is used.
- Live preview with a sample guest. Show character count.
- Good default templates in English, Sinhala and Tamil. Example English default:
  > "Dear {guest_name}, with great joy we invite you to celebrate the wedding of {bride_name} & {groom_name} on {date} at {venue}. Please open your personal invitation and let us know if you can join us: {link}"

**j) Publish**
- Status: Draft / Published / Archived.
- A checklist before publishing: names set, date set, venue set, main photo uploaded, at least one event. Show what is missing.

### 6.4 Guests

- Table columns: display name, phone, side (Bride / Groom / Both), group, max seats, language, invite status (Not sent / Sent / Opened), RSVP status (No reply / Attending / Not attending / Maybe), coming count, actions.
- **Add guest** form: display name as it should appear on the invite (e.g. "Mr. & Mrs. Perera", "Nimal & family"), WhatsApp number, side, group (free text with suggestions: Family, Relatives, Friends, Office, Neighbours, School), max seats (1 to 20), language, notes (private).
- Phone numbers: normalise to E.164. Default country Sri Lanka (+94): accept `0771234567`, `771234567`, `+94771234567`, `94 77 123 4567`. Show an error for invalid numbers. Allow foreign numbers with a country code. Phone is optional (guest can still get a copied link).
- Warn on duplicate phone numbers within the same wedding.
- **Bulk import** from Excel (.xlsx) or CSV: downloadable template file; upload → column mapping screen → preview with row-by-row validation errors → confirm import. Report how many were added, skipped and failed.
- Edit, delete (with confirmation), bulk delete, bulk change group/side/max seats.
- Search by name or phone. Filter by side, group, invite status, RSVP status. Sort by any column. Pagination (or virtual scrolling) for 1,000+ guests.
- Per-guest actions: copy link, open invite as this guest, regenerate link code, view RSVP history.
- Guest detail drawer: all info, link, open history (first opened, last opened, open count), RSVP answers and change history.

### 6.5 Send Invites (WhatsApp)

- List of guests with their **ready-made message** (template filled with that guest's name, link, etc.) and filters (Not sent, Sent, Opened, No reply).
- **Send on WhatsApp** button per guest: opens `https://wa.me/<number-without-plus>?text=<url-encoded message>` in a new tab (WhatsApp Web on desktop, the app on mobile). When clicked, mark the guest as `SENT`, set `sentAt`, and create a `MessageLog` entry. Admin can undo "mark as sent".
- **Copy message** and **Copy link** buttons (for Viber, SMS, email). Copying also offers "Mark as sent".
- **Guided bulk send** mode: a "Next guest" flow that opens each unsent guest's WhatsApp chat one after another, so the admin can send 50 invites quickly with one tap each. Show progress (e.g. 12 / 50).
- **Reminders:** same flow for guests who have not replied (or not opened), using the reminder template. Log each reminder.
- If `WHATSAPP_PROVIDER=cloud_api` (future): a "Send automatically" button that queues messages, sends through the WhatsApp Business Cloud API using an approved template, and shows delivered/read/failed status from webhooks. Implement only the interface, config and a stub now.
- Warn when a guest has no phone number.

### 6.6 RSVP Dashboard

- **Summary cards:** total invites, total seats offered, replied, attending (invites), not attending, maybe, not replied, **total headcount** (sum of people coming where attending), opened but not replied, not opened.
- **Charts:** response donut (attending / not / maybe / no reply); bride side vs groom side headcount bar; headcount by group; replies over time (line).
- Meal preference totals (if enabled) and answers to custom questions (counts for choice questions).
- **RSVP table:** guest name, side, group, status, coming / max seats, meal, wishes message, custom answers, reply date, last updated. Filters and search same as Guests.
- **Manual edit:** admin can set or change any guest's RSVP (for example, a guest who replied by phone). Record that it was changed by the admin.
- **Wishes:** list of guest messages with approve/hide for the wishes wall.
- **Export:** Excel (.xlsx) and CSV of the full list, with a summary sheet. Also a "Print-friendly" attendee list (name, side, group, headcount) for the hotel and seating.
- Updates live: refresh data every 30 seconds or use revalidation after each RSVP so new replies appear without a full reload.

### 6.7 Preview

- Shows the invitation exactly as a guest sees it, inside a phone-size frame (and full-screen option), using a sample guest or any chosen guest. Preview does not count as an "open" and does not allow submitting a real RSVP (shows a "Preview mode" banner).

### 6.8 Users (Super Admin)

- List, create, deactivate users. Assign users to weddings with role Wedding Admin or Viewer. Reset passwords.

### 6.9 Activity log

- Record key actions (wedding updated, guest added/deleted/imported, invite marked sent, RSVP submitted/changed, code regenerated) with who and when. Simple list page per wedding.

---

## 7. Guest invitation page: features in detail

Mobile first (design for 360–430 px wide), also looks good on tablet and desktop (centred card, max width ~480 px, decorative background around it).

### 7.1 Page sequence

1. **Loader:** a small animated heart (or ring) while assets load. Preload the couple photo, fonts and music.
2. **Envelope screen:** a closed envelope centred on the screen, a wax seal with the couple's initials, guest's name written on the envelope ("To: Nimal & family"), and a pulsing hint "Tap the seal to open" (translated).
3. **Opening animation:** on tap, the seal cracks/fades, the flap opens (3D rotate), the letter slides up and expands to fill the screen. **Music starts on this tap.**
4. **Invitation content**, scrolling, each section revealed with animation:
   1. Personal greeting: "Specially for <guest name>".
   2. Parents' blessing: "With the blessings of Mr. & Mrs. … and Mr. & Mrs. …".
   3. Couple names in large script font, "are getting married" / invitation sentence.
   4. Date (day, date, month, year), time, venue name and hall.
   5. Main couple photo with a decorative frame.
   6. Countdown: days, hours, minutes, seconds until the start time (ticks every second; after the date shows "Today is the day!" or "Just married").
   7. Poruwa ceremony highlight (time and place), if set.
   8. Event timeline: vertical timeline with icon, time, title, place for each event.
   9. Photo gallery: swipeable carousel or grid; tap opens a full-screen lightbox with swipe.
   10. Venue and map: embedded Google Map (lazy loaded) + "Get directions" button (opens Google Maps app/site with the destination).
   11. Dress code (if set).
   12. Add to Calendar.
   13. RSVP section.
   14. Wishes wall (approved messages), if enabled.
   15. Closing note with couple names: "We look forward to celebrating with you".
   16. Call buttons: "Call bride" / "Call groom" (`tel:` links). Optional WhatsApp chat button.
   17. Small footer.
5. Floating controls: music play/pause button (bottom corner), language switch (top corner, only if more than one language enabled).

### 7.2 Background music

- Browsers block autoplay with sound, so music starts on the **seal tap** (a real user gesture). Do not try to bypass this.
- Loops for the whole visit. Fades in over ~2 seconds.
- Floating round music button shows play/pause state with a gentle spinning or equaliser animation while playing.
- Pauses automatically when the page is hidden (`visibilitychange`) and resumes when visible again, if it was playing before.
- Remember the guest's mute choice in `localStorage` for that wedding.
- If the wedding has music turned off, hide the button.
- If the guest returns to an already-opened invite (same browser), still show the envelope but allow a "Skip" link; music starts on any first tap.

### 7.3 Animations

- Envelope opening (Section 7.1).
- Scroll reveal for every section: fade + slide up, slight stagger for list items (timeline events, gallery). Use `IntersectionObserver` / Framer Motion `whileInView`, trigger once.
- Gentle floating flower petals or sparkles in the background (CSS, few elements, GPU-friendly `transform`/`opacity` only).
- Subtle parallax on the couple photo.
- Countdown digits flip or fade when they change.
- Buttons have tap feedback.
- **Performance:** must stay smooth (60 fps) on low-end Android phones. No video backgrounds. Lazy-load images below the fold. Respect `prefers-reduced-motion` (turn off petals and parallax, keep simple fades).

### 7.4 RSVP

- The form knows who the guest is from the link, so no name entry.
- Shows: "Kindly reply by <deadline>" and "We have reserved <max seats> seat(s) for you".
- Choice buttons: **Joyfully accept** / **Regretfully decline** / **Maybe** (if enabled).
- If accept (or maybe): number of people coming, stepper or dropdown from 1 to max seats.
- Optional fields as configured: meal preference, dietary needs, wishes message (max 500 chars), custom questions.
- Submit → server validates (guest code valid, before deadline, count ≤ max seats, wedding published) → save → show a thank-you card with an animation (e.g. hearts burst) and a summary of their answer, plus an "Add to Calendar" button if attending.
- If the guest already replied, show their current answer with a "Change my reply" button (until the deadline).
- After the deadline: form locked, shows their last answer, and "Please contact the couple" with call buttons.
- Prevent double submits (disable button while sending). Rate-limit the endpoint per guest code and IP.
- Keep a history of every RSVP change (`RsvpHistory`).
- Generic link with public RSVP enabled: ask for name, phone, number of people; creates a guest with `source = PUBLIC` and max seats = default.

### 7.5 Add to Calendar

- Button opens a small menu: **Google Calendar**, **Apple / iPhone Calendar (.ics)**, **Outlook (.ics)**.
- Google: build a link to `https://calendar.google.com/calendar/render?action=TEMPLATE` with `text` (e.g. "Wedding of Kasun & Nethmi"), `dates` (start/end in UTC format `YYYYMMDDTHHMMSSZ`), `details` (short note + invitation link), `location` (venue + address), and `ctz=Asia/Colombo`.
- .ics: route `/api/calendar/[weddingCode]?g=<guestCode>` returns a valid iCalendar file (`text/calendar`) with VEVENT, UID, DTSTART/DTEND in UTC, SUMMARY, LOCATION, DESCRIPTION, GEO and a 1-day reminder VALARM.
- Include the main event; optionally include all timeline events as separate entries.

### 7.6 Language

- Language switch EN / සිං / த. Initial language: guest's language → wedding default → browser language.
- All fixed UI strings come from `messages/*.json`; wedding texts come from the database per language (fallback to the default language if a translation is missing).
- Use proper fonts for Sinhala and Tamil so letters render correctly on all phones.

### 7.7 Accessibility and quality

- Semantic HTML, alt text for images, visible focus states, buttons with labels (e.g. music button `aria-label`), colour contrast AA on text.
- Lighthouse on mobile: Performance ≥ 85, Accessibility ≥ 95, Best Practices ≥ 95.
- First meaningful paint fast on 4G: compress images, preload only what is needed, code-split the gallery and map.

---

## 8. Workflows

### 8.1 Admin setup and sending

```
Login → Create/select wedding → Fill Wedding Setup tabs → Upload photos & music
→ Choose theme → Set RSVP settings → Write message template → Preview
→ Publish → Add guests (manual or Excel import) → Send Invites (WhatsApp, one tap each)
→ Watch RSVP Dashboard → Send reminders to non-responders → Export final list for hotel
→ After the wedding: Archive
```

### 8.2 Guest

```
Receives WhatsApp message → Taps link → Loader → Envelope with their name
→ Taps seal (music starts, envelope opens) → Scrolls through animated invitation
→ Adds to calendar → Submits RSVP → Thank-you screen
→ (Optional) returns later via same link to change reply before deadline
```

### 8.3 Status lifecycle of a guest invite

```
NOT_SENT → SENT (admin clicked Send / Mark as sent) → OPENED (guest opened link)
RSVP: NO_REPLY → ATTENDING | NOT_ATTENDING | MAYBE (can change until deadline)
```

### 8.4 Edge cases to handle

- Guest opens link after wedding is archived → closed RSVP, thank-you note.
- Admin reduces max seats below a guest's existing count → warn admin, keep the RSVP but flag it on the dashboard.
- Admin deletes a guest who has replied → confirmation warning; soft delete (keep for history).
- Admin changes wedding date after sending → banner suggesting sending an update message, and calendar links auto-update.
- Two admins edit the same wedding → last save wins, but show "updated by X at Y" and reload prompt if data changed (use an `updatedAt` check).
- Invalid or very long names, emoji in names → handled and displayed properly.
- Missing optional data (no gallery, no Poruwa, no phone) → section simply hidden, never an empty box.

---

## 9. Database design (Prisma schema outline)

Use `cuid()` or `uuid` ids, `createdAt`/`updatedAt` on every table, soft delete (`deletedAt`) for Wedding and Guest. Add indexes on all foreign keys and lookup codes.

```prisma
enum UserRole        { SUPER_ADMIN  USER }
enum WeddingRole     { ADMIN  VIEWER }
enum WeddingStatus   { DRAFT  PUBLISHED  ARCHIVED }
enum Side            { BRIDE  GROOM  BOTH }
enum InviteStatus    { NOT_SENT  SENT  OPENED }
enum RsvpStatus      { NO_REPLY  ATTENDING  NOT_ATTENDING  MAYBE }
enum Lang            { EN  SI  TA }
enum PhotoType       { MAIN  COVER  GALLERY }
enum QuestionType    { TEXT  SINGLE_CHOICE  YES_NO }
enum MessageKind     { INVITE  REMINDER  UPDATE }
enum MessageChannel  { WHATSAPP_LINK  WHATSAPP_API  COPY }
enum GuestSource     { ADMIN  IMPORT  PUBLIC }
enum ChangedBy       { GUEST  ADMIN }

model User {
  id, name, email (unique), passwordHash, role UserRole, isActive Boolean,
  lastLoginAt, memberships WeddingMember[], createdAt, updatedAt
}

model WeddingMember {
  id, userId, weddingId, role WeddingRole   @@unique([userId, weddingId])
}

model Wedding {
  id, weddingCode (unique), customSlug (unique, nullable), status WeddingStatus,
  brideFullName, groomFullName, brideShortName, groomShortName, sealInitials,
  bridePhone, groomPhone, showBridePhone, showGroomPhone,
  date (DateTime, the start in UTC), endAt (DateTime), timezone default "Asia/Colombo",
  venueName, hallName, address, mapsUrl, latitude Float?, longitude Float?,
  dressCode?,
  themeKey, accentColor?, sectionsEnabled Json,   // { countdown: true, gallery: true, ... }
  musicEnabled, musicTrackKey?, musicFileUrl?, musicStartSec Int, musicVolume Float,
  defaultLang Lang, enabledLangs Lang[],
  rsvpDeadline DateTime?, allowMaybe, defaultMaxSeats Int, allowPublicRsvp,
  mealOptions Json?, askMeal, askDietary, askWishes, showWishesWall,
  createdById, createdAt, updatedAt, deletedAt?
  texts WeddingText[], events Event[], photos Photo[], guests Guest[],
  questions RsvpQuestion[], templates MessageTemplate[], members WeddingMember[]
}

model WeddingText {           // per-language texts
  id, weddingId, lang Lang,
  welcomeText, invitationText, parentsBlessing, brideParents, groomParents,
  closingNote, rsvpIntro
  @@unique([weddingId, lang])
}

model Event {
  id, weddingId, sortOrder Int, isPoruwa Boolean, icon,
  startAt DateTime, endAt DateTime?, place?, 
  titles Json     // { EN: "...", SI: "...", TA: "..." }
  descriptions Json?
}

model Photo {
  id, weddingId, type PhotoType, url, width, height, blurDataUrl?, caption?, sortOrder
}

model Guest {
  id, weddingId, guestCode (unique), displayName, phoneE164?, side Side,
  groupName?, maxSeats Int, lang Lang?, notes?, source GuestSource,
  inviteStatus InviteStatus, sentAt?, firstOpenedAt?, lastOpenedAt?, openCount Int,
  rsvpStatus RsvpStatus (denormalised for fast filtering),
  createdAt, updatedAt, deletedAt?
  rsvp Rsvp?, messages MessageLog[]
  @@index([weddingId, inviteStatus]) @@index([weddingId, rsvpStatus])
}

model Rsvp {
  id, guestId (unique), status RsvpStatus, peopleCount Int,
  mealChoice?, dietaryNotes?, wishesMessage?, wishesApproved Boolean,
  answers Json?,           // { [questionId]: value }
  changedBy ChangedBy, submittedAt, updatedAt
  history RsvpHistory[]
}

model RsvpHistory {
  id, rsvpId, status, peopleCount, snapshot Json, changedBy ChangedBy,
  changedByUserId?, ip?, userAgent?, createdAt
}

model RsvpQuestion {
  id, weddingId, type QuestionType, labels Json, options Json?, required, sortOrder
}

model MessageTemplate {
  id, weddingId, kind MessageKind, lang Lang, body Text   @@unique([weddingId, kind, lang])
}

model MessageLog {
  id, weddingId, guestId, kind MessageKind, channel MessageChannel,
  bodySnapshot Text, status (QUEUED|SENT|DELIVERED|READ|FAILED)?, providerMessageId?,
  sentByUserId, createdAt
}

model ActivityLog {
  id, weddingId?, userId?, action String, entityType, entityId, meta Json?, createdAt
}

model MusicTrack {            // built-in library (Super Admin)
  id, key (unique), title, url, durationSec
}
```

Write the real `schema.prisma` from this outline with proper relations, `onDelete` rules and indexes.

**Seed script** creates: the Super Admin from env, the built-in music tracks, and one complete demo wedding ("Kasun & Nethmi", published, with texts in all 3 languages, 4 events including Poruwa, placeholder photos, 15 guests in mixed statuses with some RSVPs) so the dashboard and invite can be tested immediately.

Dashboard numbers are calculated with SQL aggregations, for example headcount = `SUM(peopleCount) WHERE status = ATTENDING`.

---

## 10. API / server actions

Use Server Actions for admin forms and Route Handlers for public endpoints and file downloads. Every admin action checks: logged in → member of this wedding → role allows the action.

| Area | Endpoint / action | Notes |
|---|---|---|
| Auth | Auth.js routes, `requestPasswordReset`, `resetPassword` | rate limited |
| Weddings | `createWedding`, `updateWeddingSection(section, data)`, `publishWedding`, `archiveWedding`, `duplicateWedding`, `deleteWedding` | |
| Events | `createEvent`, `updateEvent`, `reorderEvents`, `deleteEvent` | |
| Media | `POST /api/upload` (signed upload or server upload), `deletePhoto`, `reorderPhotos` | type/size checks, resize |
| Guests | `createGuest`, `updateGuest`, `deleteGuests`, `bulkUpdateGuests`, `regenerateGuestCode`, `importGuests(preview|commit)`, `GET /api/guests/template.xlsx` | |
| Sending | `getComposedMessage(guestId, kind)`, `markSent(guestId, kind, channel)`, `undoMarkSent` | |
| RSVP (admin) | `adminSetRsvp`, `approveWish`, `GET /api/export/[weddingId]?format=xlsx|csv` | |
| Public | `GET /i/[weddingCode]?g=` (page), `POST /api/rsvp`, `POST /api/open` (record open, called client-side after the envelope is shown, ignoring bots), `GET /api/calendar/[weddingCode]?g=` | rate limited, no auth |
| Users | `createUser`, `assignMember`, `removeMember`, `deactivateUser`, `adminResetPassword` | Super Admin |

All responses return typed results `{ ok: true, data } | { ok: false, error }`. Show friendly toasts in the UI.

---

## 11. UI/UX design guidelines

### 11.1 Guest invitation page

- Feeling: elegant, romantic, premium, calm. Lots of white space, centred layout, gentle motion.
- Typography: script font for couple names (e.g. Great Vibes / Pinyon Script), serif for headings (e.g. Cormorant Garamond / Playfair Display), sans for body (e.g. Inter / Lato), Noto Sans Sinhala / Noto Sans Tamil for local scripts.
- Decorative elements: original SVG floral corners and dividers per theme (create them as simple SVGs, no copied artwork), thin gold lines, soft paper texture background (CSS gradient/noise, not a heavy image).
- Envelope: built with CSS/SVG (not an image), 3D flap rotation, wax seal as SVG with initials text.
- Buttons: rounded, theme colour, large touch targets (min 44 px).
- Each section is a "card" or block with a small ornament heading.

### 11.2 Admin panel

- Clean, modern dashboard (shadcn/ui), light theme with optional dark mode.
- Sidebar navigation, top bar with wedding switcher and user menu.
- Clear empty states with a helpful call to action ("No guests yet. Add your first guest or import from Excel.").
- Loading skeletons, toast notifications, confirm dialogs for destructive actions.
- Tables usable on phones (cards on small screens).
- Status badges with consistent colours: Attending = green, Not attending = red, Maybe = amber, No reply = gray; Not sent = gray, Sent = blue, Opened = purple.

### 11.3 Theme system

- Themes defined in `src/themes/<key>.ts` as tokens (colours, fonts, ornament components, envelope style) and applied with CSS variables, so adding a theme means adding one file.

---

## 12. Security and privacy

- Passwords hashed with argon2id or bcrypt (cost ≥ 12).
- CSRF protection (Auth.js + Server Actions defaults), secure httpOnly cookies, `SameSite=Lax`.
- Server-side Zod validation on every input; escape all user text when rendering; no `dangerouslySetInnerHTML` with user data.
- Rate limiting (Upstash Redis or in-memory fallback in dev) on login, RSVP, open tracking and uploads.
- Guest codes random and unguessable; the public page never exposes other guests' data or any admin data. API responses for the guest page include only what that page needs.
- Upload checks: MIME sniffing, size limits, strip EXIF location data from photos.
- Security headers: CSP, X-Frame-Options (allow framing only for the admin preview), Referrer-Policy, Permissions-Policy.
- Invitation pages `noindex`.
- Phone numbers and names are personal data: only Wedding Admins of that wedding can see them. Provide "Delete all guest data" for a wedding after the event.

---

## 13. Performance

- Server-render the invitation page with all wedding data in one query (Prisma `include`), cached per wedding (revalidate on admin save with `revalidateTag`); guest-specific bits fetched with the guest code without breaking the cache (or render dynamically, but keep the query fast).
- Images: WebP, responsive sizes, blur placeholders, lazy loading.
- Music: stream the MP3, do not block rendering; preload metadata only until the seal tap.
- Map: load the iframe only when the section is near the viewport.
- Target: invitation page JS bundle under ~200 KB gzipped for the first load.

---

## 14. Environment variables (`.env.example`)

```
DATABASE_URL=
DIRECT_URL=
AUTH_SECRET=
AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
SEED_ADMIN_EMAIL=
SEED_ADMIN_PASSWORD=
STORAGE_PROVIDER=local            # local | supabase | s3
STORAGE_BUCKET=
STORAGE_ENDPOINT=
STORAGE_ACCESS_KEY=
STORAGE_SECRET_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
WHATSAPP_PROVIDER=wame            # wame | cloud_api
WHATSAPP_CLOUD_TOKEN=             # future
WHATSAPP_PHONE_NUMBER_ID=         # future
WHATSAPP_WEBHOOK_VERIFY_TOKEN=    # future
EMAIL_PROVIDER=                   # resend | smtp | (empty = disabled)
RESEND_API_KEY=
SMTP_URL=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
GOOGLE_MAPS_EMBED_API_KEY=        # optional; fall back to keyless embed URL
DEFAULT_COUNTRY_CODE=94
DEFAULT_TIMEZONE=Asia/Colombo
```

---

## 15. Testing and acceptance criteria

### 15.1 Unit tests (Vitest)
- Guest code generator: length, alphabet, uniqueness retry.
- Phone normaliser: all Sri Lankan formats listed in 6.4, invalid cases, foreign numbers.
- Message template renderer: all placeholders, missing values, all 3 languages, URL encoding for `wa.me`.
- Google Calendar link builder and .ics generator (correct UTC conversion from Asia/Colombo).
- RSVP validation: deadline, max seats, status rules.
- Dashboard aggregation functions.
- Permission checks for each role.

### 15.2 End-to-end tests (Playwright, mobile and desktop viewports)
- Admin logs in, creates a wedding, fills setup, uploads a photo, publishes.
- Admin adds a guest and imports guests from a sample Excel file.
- Admin opens Send Invites, clicks Send on WhatsApp (assert the `wa.me` URL and the guest becomes SENT).
- Guest opens personal link → sees their name on the envelope → taps seal → content visible → submits RSVP with 2 people → sees thank-you.
- Admin dashboard shows the new headcount.
- Guest changes reply; after deadline the form is locked.
- Invalid guest code shows generic invite; invalid wedding code shows 404.
- Viewer cannot edit; Wedding Admin cannot see another wedding.

### 15.3 Acceptance checklist (the project is "done" when all are true)
- [ ] Admin can configure hotel/venue name, location, date, timeline, couple images, music, theme and texts, and every value appears correctly on the invitation.
- [ ] Each guest gets a unique link; the guest's name changes dynamically on the same template.
- [ ] Admin can add guests (single and Excel import), generate the personalised message, and send it via WhatsApp with one tap.
- [ ] Admin sees participation: per-guest status, number of people per household, declined, maybe, not replied, totals by side and group, and can export.
- [ ] Guest page plays looping background music after the seal tap, with a working pause/play button.
- [ ] Sections animate smoothly while scrolling, including on a low-end Android phone.
- [ ] Guest can confirm attendance with headcount and submit; can change it until the deadline.
- [ ] Guest can add the event to Google Calendar (and .ics for Apple/Outlook) with the correct time in Sri Lanka time.
- [ ] Works in English, Sinhala and Tamil.
- [ ] Link preview in WhatsApp shows the couple image and title.
- [ ] Invitation pages are not indexed by search engines.
- [ ] All tests pass, lint and type check are clean, Lighthouse targets met.

---

## 16. Build plan (do these phases in order, stop after each)

**Phase 1: Project setup**
Next.js + TypeScript + Tailwind + shadcn/ui, ESLint/Prettier/Husky, folder structure, `CLAUDE.md`, `.env.example`, Docker Compose for local Postgres, Prisma schema + first migration, seed script, Vitest + Playwright configured. Deliver: app runs, DB seeded.

**Phase 2: Auth and admin shell**
Auth.js credentials login, roles, permission helpers, admin layout (sidebar, wedding switcher), weddings list, create wedding, users page (Super Admin).

**Phase 3: Wedding Setup**
All setup tabs (6.3 a–j), file uploads with storage service and image processing, theme registry with 3 themes, music library + upload, multi-language texts with defaults, publish checklist.

**Phase 4: Guest invitation page (the showpiece)**
Public route, link logic (Section 5), loader, envelope + seal animation, music player, all sections, scroll animations, countdown, gallery lightbox, map, Add to Calendar (Google + .ics), language switch, Open Graph image, noindex, reduced motion. Test on mobile viewport. Admin Preview page.

**Phase 5: RSVP**
Guest RSVP form with all options, validation, history, deadline lock, thank-you screen, wishes, public RSVP option, open tracking with bot filtering.

**Phase 6: Guests management**
Guests table, add/edit/delete, filters/search, phone normalisation, duplicate warning, Excel/CSV import with mapping and preview, regenerate code, guest detail drawer.

**Phase 7: Send Invites**
Message templates, composer, `wa.me` sending, copy buttons, mark sent/undo, guided bulk send, reminders, message log, WhatsApp provider interface + Cloud API stub.

**Phase 8: RSVP Dashboard**
Summary cards, charts, RSVP table, manual edit, wishes moderation, Excel/CSV export, print view, auto refresh, activity log.

**Phase 9: Hardening**
Security headers, rate limiting, error pages (404, 500, closed invite), accessibility pass, performance pass (Lighthouse), full unit + E2E test run, edge cases from 8.4.

**Phase 10: Deployment**
`docs/DEPLOYMENT.md` with step-by-step: create Supabase/Neon database and storage bucket, set env vars on Vercel, run migrations, seed, connect a custom domain, test the WhatsApp link preview. Add a GitHub Actions workflow that runs lint, type check and tests on every push. Update `README.md` with setup instructions for a new developer.

---

## 17. Final notes

- If any requirement here conflicts with a technical limit (for example, browsers blocking autoplay), follow the closest allowed behaviour and note it in `docs/DECISIONS.md`.
- Prefer simple, reliable solutions over clever ones. This app will be used by non-technical couples and their relatives on phones.
- When you finish all phases, give me: a summary of everything built, how to run it locally, how to deploy, the demo login, and a demo guest link.
