/**
 * Seed script: `npm run db:seed` (also run by `prisma migrate reset`).
 *
 * Creates / updates:
 *  1. The Super Admin from SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD.
 *  2. The built-in music library.
 *  3. A complete demo wedding "Kasun & Nethmi" (code `demo2027`), recreated from scratch on every run.
 *
 * Safe to re-run: only the demo wedding (matched by its fixed code) is deleted and rebuilt.
 * SEED_DEMO_WEDDING=false skips the demo wedding (for a production database).
 */
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import type {
  GuestSource,
  InviteStatus,
  Lang,
  RsvpStatus,
  Side,
} from "../src/generated/prisma/enums";
import { generateGuestCode } from "../src/lib/codes";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/password";
import {
  BUILT_IN_TRACKS,
  DEFAULT_SECTIONS,
  DEFAULT_TEMPLATES,
  DEFAULT_TEXTS,
  LANGS,
} from "../src/lib/wedding-defaults";

const DEMO_WEDDING_CODE = "demo2027";
/** Fixed so the demo guest link stays the same between seeds. Demo only: real codes are random. */
const DEMO_GUEST_CODE = "demoguest001";

/** Build a UTC Date from a Sri Lanka local time (UTC+05:30, no daylight saving). */
const colombo = (local: string): Date => new Date(`${local}:00+05:30`);

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} must be set in .env.local to run the seed.`);
  return value;
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: requireEnv("DATABASE_URL") }),
});

async function seedSuperAdmin() {
  const email = requireEnv("SEED_ADMIN_EMAIL").toLowerCase();
  const password = requireEnv("SEED_ADMIN_PASSWORD");
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`SEED_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const passwordHash = await hashPassword(password);
  const admin = await db.user.upsert({
    where: { email },
    // Re-seeding resets the password to the env value and re-activates the account.
    update: { passwordHash, role: "SUPER_ADMIN", isActive: true },
    create: { email, name: "Super Admin", passwordHash, role: "SUPER_ADMIN" },
  });
  console.log(`✔ Super Admin: ${admin.email}`);
  return admin;
}

async function seedMusic() {
  for (const [index, track] of BUILT_IN_TRACKS.entries()) {
    await db.musicTrack.upsert({
      where: { key: track.key },
      update: { title: track.title, url: track.url, sortOrder: index },
      create: {
        key: track.key,
        title: track.title,
        url: track.url,
        sortOrder: index,
        credit:
          "Generated placeholder loop. Replace with a licensed track (see public/music/README.md)",
      },
    });
  }
  console.log(`✔ Music library: ${BUILT_IN_TRACKS.length} tracks`);
}

interface DemoGuest {
  name: string;
  side: Side;
  group: string;
  seats: number;
  lang: Lang;
  phone?: string;
  invite: InviteStatus;
  rsvp: RsvpStatus;
  people?: number;
  meal?: "veg" | "nonveg";
  wishes?: string;
  wishesApproved?: boolean;
  /** Day in December 2026 the reply came in (for the replies-over-time chart). */
  repliedDay?: number;
  code?: string;
  source?: GuestSource;
}

const DEMO_GUESTS: DemoGuest[] = [
  {
    name: "Nimal & family",
    side: "BRIDE",
    group: "Family",
    seats: 4,
    lang: "EN",
    phone: "+94771000001",
    invite: "OPENED",
    rsvp: "NO_REPLY",
    code: DEMO_GUEST_CODE,
  },
  {
    name: "Mr. & Mrs. Perera",
    side: "BRIDE",
    group: "Relatives",
    seats: 2,
    lang: "SI",
    phone: "+94771000002",
    invite: "OPENED",
    rsvp: "ATTENDING",
    people: 2,
    meal: "veg",
    wishes: "සුබ පැතුම්! Wishing you a lifetime of happiness.",
    wishesApproved: true,
    repliedDay: 3,
  },
  {
    name: "Amali Jayasinghe",
    side: "BRIDE",
    group: "Friends",
    seats: 1,
    lang: "EN",
    phone: "+94771000003",
    invite: "OPENED",
    rsvp: "ATTENDING",
    people: 1,
    meal: "nonveg",
    wishes: "So happy for you both! Can't wait to dance at the reception.",
    repliedDay: 4,
  },
  {
    name: "Dr. & Mrs. Wickramasinghe",
    side: "GROOM",
    group: "Relatives",
    seats: 2,
    lang: "SI",
    phone: "+94771000004",
    invite: "OPENED",
    rsvp: "NOT_ATTENDING",
    wishes: "Sorry we will be abroad. Our blessings are with you.",
    wishesApproved: true,
    repliedDay: 5,
  },
  {
    name: "Saman & Dilani",
    side: "GROOM",
    group: "Friends",
    seats: 2,
    lang: "EN",
    phone: "+94771000005",
    invite: "SENT",
    rsvp: "NO_REPLY",
  },
  {
    name: "Office team (Kasun)",
    side: "GROOM",
    group: "Office",
    seats: 6,
    lang: "EN",
    phone: "+94771000006",
    invite: "OPENED",
    rsvp: "ATTENDING",
    people: 5,
    meal: "nonveg",
    repliedDay: 7,
  },
  {
    name: "Priya Rajan",
    side: "BRIDE",
    group: "School",
    seats: 2,
    lang: "TA",
    phone: "+94771000007",
    invite: "OPENED",
    rsvp: "MAYBE",
    people: 2,
    meal: "veg",
    repliedDay: 8,
  },
  {
    name: "Mr. & Mrs. Silva",
    side: "BOTH",
    group: "Neighbours",
    seats: 2,
    lang: "SI",
    phone: "+94771000008",
    invite: "NOT_SENT",
    rsvp: "NO_REPLY",
  },
  {
    name: "Tharindu Bandara",
    side: "GROOM",
    group: "School",
    seats: 1,
    lang: "EN",
    phone: "+94771000009",
    invite: "OPENED",
    rsvp: "ATTENDING",
    people: 1,
    meal: "nonveg",
    repliedDay: 10,
  },
  {
    name: "Kumari Aunty & family",
    side: "BRIDE",
    group: "Family",
    seats: 5,
    lang: "SI",
    phone: "+94771000010",
    invite: "OPENED",
    rsvp: "ATTENDING",
    people: 4,
    meal: "veg",
    wishes: "Our dearest Nethmi, may your new life be filled with love.",
    wishesApproved: true,
    repliedDay: 10,
  },
  {
    name: "Ravi & Lakshmi Kumar",
    side: "GROOM",
    group: "Friends",
    seats: 2,
    lang: "TA",
    phone: "+94771000011",
    invite: "SENT",
    rsvp: "NO_REPLY",
  },
  {
    name: "Chamari Fernando",
    side: "GROOM",
    group: "Family",
    seats: 3,
    lang: "EN",
    phone: "+94771000012",
    invite: "OPENED",
    rsvp: "NOT_ATTENDING",
    repliedDay: 12,
  },
  {
    name: "Isuru & Hashini",
    side: "BRIDE",
    group: "Friends",
    seats: 2,
    lang: "EN",
    invite: "NOT_SENT",
    rsvp: "NO_REPLY",
  },
  {
    name: "Mr. Gunawardena",
    side: "BOTH",
    group: "Office",
    seats: 1,
    lang: "EN",
    phone: "+94771000014",
    invite: "OPENED",
    rsvp: "MAYBE",
    people: 1,
    repliedDay: 15,
  },
  {
    name: "Anjali 🌸 Mendis",
    side: "BRIDE",
    group: "Friends",
    seats: 2,
    lang: "EN",
    phone: "+447700900123",
    invite: "SENT",
    rsvp: "NO_REPLY",
  },
];

async function seedDemoWedding(adminId: string) {
  // Rebuild from scratch: cascades remove texts, events, photos, guests, RSVPs and logs.
  await db.wedding.deleteMany({ where: { weddingCode: DEMO_WEDDING_CODE } });

  const wedding = await db.wedding.create({
    data: {
      weddingCode: DEMO_WEDDING_CODE,
      customSlug: "kasun-nethmi",
      status: "PUBLISHED",
      publishedAt: new Date("2026-12-01T04:30:00Z"),
      brideFullName: "Nethmi Sachini Perera",
      groomFullName: "Kasun Tharindu Fernando",
      brideShortName: "Nethmi",
      groomShortName: "Kasun",
      sealInitials: "K & N",
      bridePhone: "+94770000001",
      groomPhone: "+94770000002",
      startAt: colombo("2027-03-20T09:30"),
      endAt: colombo("2027-03-20T16:00"),
      venueName: "The Lotus Grand Hotel",
      hallName: "Moonstone Ballroom",
      address: "123 Galle Road, Colombo 03, Sri Lanka",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=6.9010,79.8525",
      latitude: 6.901,
      longitude: 79.8525,
      dressCode: "Traditional or formal. Pastel colours welcome.",
      themeKey: "ivory-gold",
      sectionsEnabled: { ...DEFAULT_SECTIONS, wishesWall: true },
      musicEnabled: true,
      musicTrackKey: "gentle-piano",
      musicStartSec: 0,
      musicVolume: 0.6,
      defaultLang: "EN",
      enabledLangs: ["EN", "SI", "TA"],
      rsvpDeadline: colombo("2027-03-01T23:59"),
      allowMaybe: true,
      defaultMaxSeats: 2,
      allowPublicRsvp: false,
      askMeal: true,
      askDietary: true,
      askWishes: true,
      showWishesWall: true,
      mealOptions: [
        { key: "veg", labels: { EN: "Vegetarian", SI: "නිර්මාංශ", TA: "சைவம்" } },
        { key: "nonveg", labels: { EN: "Non-vegetarian", SI: "මාංශ", TA: "அசைவம்" } },
      ],
      createdById: adminId,
      updatedById: adminId,
      texts: {
        create: LANGS.map((lang) => ({
          lang,
          ...DEFAULT_TEXTS[lang],
          brideParents: {
            EN: "Mr. & Mrs. Sunil Perera",
            SI: "සුනිල් පෙරේරා මහතා සහ මහත්මිය",
            TA: "திரு. & திருமதி சுனில் பெரேரா",
          }[lang],
          groomParents: {
            EN: "Mr. & Mrs. Ranjith Fernando",
            SI: "රංජිත් ප්‍රනාන්දු මහතා සහ මහත්මිය",
            TA: "திரு. & திருமதி ரஞ்சித் பெர்னாண்டோ",
          }[lang],
        })),
      },
      events: {
        create: [
          {
            sortOrder: 0,
            icon: "car",
            startAt: colombo("2027-03-20T09:30"),
            titles: { EN: "Guest arrival", SI: "අමුත්තන් පැමිණීම", TA: "விருந்தினர் வருகை" },
          },
          {
            sortOrder: 1,
            icon: "poruwa",
            isPoruwa: true,
            startAt: colombo("2027-03-20T10:12"),
            endAt: colombo("2027-03-20T10:45"),
            titles: { EN: "Poruwa ceremony", SI: "පෝරුව චාරිත්‍රය", TA: "பொருவ சடங்கு" },
            descriptions: {
              EN: "At the auspicious time (nekath) of 10:12 am",
              SI: "පෙ.ව. 10.12 සුබ නැකතින්",
              TA: "காலை 10:12 சுப நேரத்தில்",
            },
          },
          {
            sortOrder: 2,
            icon: "registration",
            startAt: colombo("2027-03-20T10:50"),
            titles: { EN: "Signing of the register", SI: "විවාහ ලියාපදිංචිය", TA: "திருமணப் பதிவு" },
          },
          {
            sortOrder: 3,
            icon: "reception",
            startAt: colombo("2027-03-20T11:30"),
            endAt: colombo("2027-03-20T16:00"),
            place: "Moonstone Ballroom",
            titles: {
              EN: "Reception & lunch",
              SI: "මංගල සාදය සහ දිවා භෝජනය",
              TA: "வரவேற்பு & மதிய விருந்து",
            },
          },
        ],
      },
      photos: {
        create: [
          { type: "MAIN", url: "/demo/couple.webp", width: 1200, height: 1500 },
          { type: "COVER", url: "/demo/cover.webp", width: 1600, height: 1000 },
          ...[
            [1200, 1500, "Our first trip together"],
            [1500, 1000, "Engagement day"],
            [1200, 1500, "Galle Fort"],
            [1500, 1000, "With our families"],
            [1200, 1200, "Sunset in Bentota"],
            [1200, 1500, "The proposal"],
          ].map(([width, height, caption], i) => ({
            type: "GALLERY" as const,
            url: `/demo/gallery-${i + 1}.webp`,
            width: Number(width),
            height: Number(height),
            caption: String(caption),
            sortOrder: i,
          })),
        ],
      },
      questions: {
        create: [
          {
            type: "YES_NO",
            sortOrder: 0,
            labels: {
              EN: "Will you need transport from Colombo Fort?",
              SI: "කොළඹ කොටුවේ සිට ප්‍රවාහන පහසුකම් අවශ්‍යද?",
              TA: "கொழும்பு கோட்டையிலிருந்து போக்குவரத்து தேவையா?",
            },
          },
          {
            type: "SINGLE_CHOICE",
            sortOrder: 1,
            labels: {
              EN: "Which part will you join?",
              SI: "ඔබ සහභාගී වන්නේ කුමන කොටසටද?",
              TA: "எந்தப் பகுதியில் கலந்துகொள்வீர்கள்?",
            },
            options: [
              {
                key: "ceremony",
                labels: { EN: "Ceremony only", SI: "චාරිත්‍රය පමණි", TA: "சடங்கு மட்டும்" },
              },
              {
                key: "all",
                labels: {
                  EN: "Ceremony and reception",
                  SI: "චාරිත්‍රය සහ සාදය",
                  TA: "சடங்கு மற்றும் வரவேற்பு",
                },
              },
            ],
          },
        ],
      },
      templates: {
        create: (["INVITE", "REMINDER", "UPDATE"] as const).flatMap((kind) =>
          LANGS.map((lang) => ({ kind, lang, body: DEFAULT_TEMPLATES[kind][lang] })),
        ),
      },
    },
  });

  for (const [i, g] of DEMO_GUESTS.entries()) {
    const sentAt = g.invite === "NOT_SENT" ? null : new Date(Date.UTC(2026, 11, 2, 6, i));
    const opened = g.invite === "OPENED";
    const repliedAt = g.repliedDay ? new Date(Date.UTC(2026, 11, g.repliedDay, 8, i * 3)) : null;

    const guest = await db.guest.create({
      data: {
        weddingId: wedding.id,
        guestCode: g.code ?? generateGuestCode(),
        displayName: g.name,
        phoneE164: g.phone ?? null,
        side: g.side,
        groupName: g.group,
        maxSeats: g.seats,
        lang: g.lang,
        source: g.source ?? "ADMIN",
        inviteStatus: g.invite,
        sentAt,
        firstOpenedAt: opened ? new Date(Date.UTC(2026, 11, 2, 9, i)) : null,
        lastOpenedAt: opened ? (repliedAt ?? new Date(Date.UTC(2026, 11, 3, 9, i))) : null,
        openCount: opened ? 1 + (i % 3) : 0,
        rsvpStatus: g.rsvp,
        repliedAt: g.rsvp !== "NO_REPLY" ? repliedAt : null,
      },
    });

    if (sentAt) {
      await db.messageLog.create({
        data: {
          weddingId: wedding.id,
          guestId: guest.id,
          kind: "INVITE",
          channel: "WHATSAPP_LINK",
          status: "SENT",
          bodySnapshot: DEFAULT_TEMPLATES.INVITE[g.lang],
          sentByUserId: adminId,
          createdAt: sentAt,
        },
      });
    }

    if (g.rsvp !== "NO_REPLY" && repliedAt) {
      const peopleCount = g.rsvp === "NOT_ATTENDING" ? 0 : (g.people ?? 1);
      const rsvpData = {
        status: g.rsvp,
        peopleCount,
        mealChoice: peopleCount > 0 ? (g.meal ?? null) : null,
        wishesMessage: g.wishes ?? null,
        wishesApproved: g.wishesApproved ?? false,
      };
      await db.rsvp.create({
        data: {
          guestId: guest.id,
          ...rsvpData,
          changedBy: "GUEST",
          submittedAt: repliedAt,
          history: {
            create: {
              status: g.rsvp,
              peopleCount,
              snapshot: rsvpData,
              changedBy: "GUEST",
              createdAt: repliedAt,
            },
          },
        },
      });
    }
  }

  await db.activityLog.create({
    data: {
      weddingId: wedding.id,
      userId: adminId,
      action: "wedding.created",
      entityType: "Wedding",
      entityId: wedding.id,
      meta: { source: "seed" },
    },
  });

  console.log(`✔ Demo wedding: Kasun & Nethmi (${DEMO_GUESTS.length} guests)`);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  console.log(`  Demo guest link: ${appUrl}/i/${DEMO_WEDDING_CODE}?g=${DEMO_GUEST_CODE}`);
  return wedding.id;
}

const SECOND_WEDDING_CODE = "demo2028";

/**
 * Development only: accounts for testing roles, plus a second wedding they must NOT see.
 *   couple@example.com  → Wedding Admin of the demo wedding
 *   viewer@example.com  → Viewer of the demo wedding
 * Both use SEED_ADMIN_PASSWORD. Skipped when NODE_ENV=production.
 */
async function seedDemoAccess(adminId: string, demoWeddingId: string) {
  if (process.env.NODE_ENV === "production") return;
  const passwordHash = await hashPassword(requireEnv("SEED_ADMIN_PASSWORD"));
  const accounts = [
    { email: "couple@example.com", name: "Kasun Fernando", role: "ADMIN" as const },
    { email: "viewer@example.com", name: "Helper Viewer", role: "VIEWER" as const },
  ];
  for (const a of accounts) {
    const user = await db.user.upsert({
      where: { email: a.email },
      update: { passwordHash, isActive: true, role: "USER" },
      create: { email: a.email, name: a.name, passwordHash, role: "USER" },
    });
    await db.weddingMember.upsert({
      where: { userId_weddingId: { userId: user.id, weddingId: demoWeddingId } },
      update: { role: a.role },
      create: { userId: user.id, weddingId: demoWeddingId, role: a.role },
    });
  }

  await db.wedding.deleteMany({ where: { weddingCode: SECOND_WEDDING_CODE } });
  await db.wedding.create({
    data: {
      weddingCode: SECOND_WEDDING_CODE,
      status: "DRAFT",
      brideFullName: "Sanduni Silva",
      groomFullName: "Ruwan Jayawardena",
      brideShortName: "Sanduni",
      groomShortName: "Ruwan",
      sealInitials: "R & S",
      startAt: colombo("2027-08-14T16:00"),
      sectionsEnabled: DEFAULT_SECTIONS,
      createdById: adminId,
      texts: { create: LANGS.map((lang) => ({ lang, ...DEFAULT_TEXTS[lang] })) },
    },
  });
  console.log("✔ Demo access: couple@example.com (Wedding Admin), viewer@example.com (Viewer)");
  console.log("  + a second draft wedding (Ruwan & Sanduni) that only the Super Admin can see");
}

async function main() {
  const admin = await seedSuperAdmin();
  await seedMusic();
  if (process.env.SEED_DEMO_WEDDING === "false") {
    console.log("– Demo wedding skipped (SEED_DEMO_WEDDING=false)");
    return;
  }
  const demoWeddingId = await seedDemoWedding(admin.id);
  await seedDemoAccess(admin.id, demoWeddingId);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
