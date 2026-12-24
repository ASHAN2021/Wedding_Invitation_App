import "./invitation.css";

import Image from "next/image";
import { type CSSProperties, type ReactNode, Suspense } from "react";

import type { Lang } from "@/generated/prisma/enums";
import { eventEnd, googleCalendarUrl } from "@/lib/calendar";
import { LOCALE, makeTranslator, translate } from "@/lib/i18n";
import {
  appBaseUrl,
  icsPath,
  invitePath,
  mapEmbedUrl,
  telHref,
  whatsappHref,
} from "@/lib/invitation/links";
import type { InviteGuest, InviteMode, InviteWedding } from "@/lib/invitation/types";
import { directionsUrl } from "@/lib/maps";
import { rsvpOpen } from "@/lib/rsvp/rules";
import { formatInZone, formatTime } from "@/lib/time";
import type { LocalizedText } from "@/lib/wedding-defaults";
import { coupleName } from "@/lib/wedding-format";
import { getTheme, resolveThemeColors } from "@/themes";
import { readableOn } from "@/themes/contrast";
import type { OrnamentStyle } from "@/themes/types";

import { CalendarMenu } from "./calendar-menu";
import { Countdown } from "./countdown";
import { EnvelopeGate } from "./envelope";
import { EventGlyph } from "./event-glyph";
import { fontStacks, fontVariables } from "./fonts";
import { Gallery } from "./gallery";
import { InviteRoot, LangSwitch } from "./lang";
import { hasText, L } from "./localized";
import { MapEmbed } from "./map-embed";
import { MusicProvider } from "./music";
import { Corner, Divider } from "./ornaments";
import { OpenTracker } from "./open-tracker";
import { Particles } from "./particles";
import { RsvpPanel } from "./rsvp-panel";

/** Language the page opens in: the guest's, else the wedding's default (Section 7.6). */
export function initialLang(wedding: InviteWedding, guest: InviteGuest | null): Lang {
  return guest?.lang && wedding.langs.includes(guest.lang) ? guest.lang : wedding.defaultLang;
}

function SectionHead({
  title,
  ornament,
  id,
}: {
  title: LocalizedText;
  ornament: OrnamentStyle;
  id: string;
}) {
  return (
    <header className="inv-section-head">
      <Divider style={ornament} />
      <h2 id={id}>
        <L v={title} />
      </h2>
    </header>
  );
}

function Section({
  id,
  title,
  ornament,
  children,
  className,
}: {
  id: string;
  title?: LocalizedText;
  ornament: OrnamentStyle;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`inv-section ${className ?? ""}`}
      data-reveal
      aria-labelledby={title ? `inv-${id}` : undefined}
    >
      {title ? (
        <SectionHead title={title} ornament={ornament} id={`inv-${id}`} />
      ) : (
        <Divider style={ornament} />
      )}
      {/* Its own boundary: React hydrates each section separately and can yield in between,
          so no single long task blocks a slow phone (nothing here suspends; same HTML). */}
      <Suspense>{children}</Suspense>
    </section>
  );
}

/**
 * The guest invitation (Section 7.1), shared by the public page and the admin preview.
 * Server-rendered; small client islands handle the envelope, music, countdown, gallery,
 * map, calendar menu and language switch.
 */
export function InvitationView({
  wedding: w,
  guest,
  mode,
  skipEnvelope = false,
  now,
}: {
  wedding: InviteWedding;
  guest: InviteGuest | null;
  mode: InviteMode;
  /** Preview only: open straight onto the invitation. */
  skipEnvelope?: boolean;
  /** Request time (read after `await io()`), for the RSVP deadline. */
  now: Date;
}) {
  const theme = getTheme(w.themeKey);
  const colors = resolveThemeColors(theme, w.accentColor);
  const { t, plural, each, same } = makeTranslator(w.langs);
  const lang = initialLang(w, guest);
  const couple = coupleName(w);
  const ornament = theme.ornament;
  const S = w.sections;
  const archived = w.status === "ARCHIVED";
  const baseUrl = appBaseUrl();
  const guestCode = guest?.code ?? null;

  const style = {
    "--inv-backdrop": colors.backdrop,
    "--inv-paper": colors.paper,
    "--inv-ink": colors.ink,
    "--inv-muted": colors.muted,
    "--inv-accent": colors.accent,
    "--inv-on-accent": colors.onAccent,
    "--inv-accent-soft": colors.accentSoft,
    "--inv-envelope": colors.envelope,
    "--inv-envelope-shade": colors.envelopeShade,
    "--inv-envelope-liner": colors.envelopeLiner,
    "--inv-seal": colors.seal,
    "--inv-seal-text": colors.sealText,
    "--inv-petal": colors.petal,
    // Text drawn on the envelope and on the backdrop around it (dark themes need light text).
    "--inv-env-ink": readableOn(colors.envelope, [colors.ink, colors.paper]),
    "--inv-gate-ink": readableOn(colors.backdrop, [colors.muted, colors.ink, colors.paper]),
    "--inv-gate-accent": readableOn(colors.backdrop, [colors.accent, colors.paper], 3),
    ...fontStacks(theme.fonts),
  } as CSSProperties;

  const dateLong = each((l) =>
    formatInZone(
      w.startAt,
      w.timezone,
      { weekday: "long", day: "numeric", month: "long", year: "numeric" },
      LOCALE[l],
    ),
  );
  const time = (d: Date) => each((l) => formatTime(d, w.timezone, LOCALE[l]));
  const guestName = guest ? same(guest.displayName) : t("guest.generic");

  const location = [w.venueName, w.hallName, w.address].filter(Boolean).join(", ");
  const poruwa = S.poruwa ? w.events.find((e) => e.isPoruwa) : undefined;
  const timeline = S.timeline ? w.events : [];
  const mapSrc = S.map ? mapEmbedUrl({ lat: w.latitude, lng: w.longitude, query: location }) : null;
  const directions = directionsUrl({ lat: w.latitude, lng: w.longitude, query: location });

  const showRsvp = S.rsvp && (guest !== null || w.rsvp.allowPublicRsvp);
  // The preview behaves like the published page (drafts included); the server still refuses it.
  const rsvpIsOpen = rsvpOpen(
    {
      status: mode === "preview" && w.status === "DRAFT" ? "PUBLISHED" : w.status,
      deadline: w.rsvp.deadline,
      startAt: w.startAt,
    },
    now,
  );

  const phones = S.callButtons
    ? [
        { key: "groom", name: w.groomShortName, phone: w.groomPhone },
        { key: "bride", name: w.brideShortName, phone: w.bridePhone },
      ].filter((p): p is { key: string; name: string; phone: string } => Boolean(p.phone))
    : [];

  const callList =
    phones.length > 0 ? (
      <ul className="inv-calls">
        {phones.map((p) => (
          <li key={p.key}>
            <a className="inv-button" href={telHref(p.phone)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="inv-button-icon">
                <path d="M6.6 3.5h2.6l1.5 4-2 1.3a11 11 0 0 0 6.5 6.5l1.3-2 4 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />
              </svg>
              <L v={t("call.call", { name: p.name })} />
            </a>
            <a
              className="inv-button is-ghost"
              href={whatsappHref(p.phone)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="inv-button-icon">
                <path d="M4 20l1.3-4A8 8 0 1 1 8.4 19Z" />
                <path d="M9 9.5c.3 2.4 2.3 4.6 5.3 5.4l1-1.3-1.8-.9-.8.8c-1.1-.4-2-1.3-2.5-2.4l.8-.8-.9-1.8Z" />
              </svg>
              <L v={t("call.whatsapp", { name: p.name })} />
            </a>
          </li>
        ))}
      </ul>
    ) : null;

  const inviteUrl = `${baseUrl}${invitePath(w.path, guestCode)}`;
  const calendarLinks = S.calendar
    ? [
        {
          key: "google",
          external: true,
          label: <L v={t("calendar.google")} />,
          href: each((l) =>
            googleCalendarUrl(
              {
                title: translate(l, "calendar.eventTitle", { couple }),
                start: w.startAt,
                end: eventEnd(w.startAt, w.endAt),
                description: [
                  translate(l, "calendar.details"),
                  translate(l, "calendar.invitation", { link: inviteUrl }),
                ].join("\n\n"),
                location,
              },
              w.timezone,
            ),
          ),
        },
        {
          key: "apple",
          label: <L v={t("calendar.apple")} />,
          href: each((l) => icsPath(w.path, { guestCode, lang: l })),
        },
        {
          key: "outlook",
          label: <L v={t("calendar.outlook")} />,
          href: each((l) => icsPath(w.path, { guestCode, lang: l })),
        },
        ...(w.events.length > 1
          ? [
              {
                key: "all",
                label: <L v={t("calendar.all")} />,
                href: each((l) => icsPath(w.path, { guestCode, lang: l, all: true })),
              },
            ]
          : []),
      ]
    : [];

  return (
    <InviteRoot
      weddingId={w.id}
      initialLang={lang}
      langs={w.langs}
      className={`inv ${fontVariables}`}
      style={style}
    >
      <Particles kind={theme.particles} />
      <MusicProvider
        weddingId={w.id}
        music={w.music}
        labels={{ play: t("music.play"), pause: t("music.pause") }}
      >
        {mode === "preview" ? (
          <p className="inv-preview-banner" role="note">
            Preview · nothing is recorded
          </p>
        ) : null}
        <div className="inv-top">
          <LangSwitch langs={w.langs} label={t("lang.label")} />
        </div>

        {mode === "live" && guest?.code ? (
          <OpenTracker wedding={w.path} guestCode={guest.code} />
        ) : null}
        <EnvelopeGate
          weddingId={w.id}
          initials={w.sealInitials}
          toLabel={<L v={t("envelope.to")} />}
          guestName={<L v={guestName} />}
          hint={<L v={t("envelope.tapSeal")} />}
          openLabel={t("envelope.open")}
          skipLabel={<L v={t("envelope.skip")} />}
          loadingLabel={<L v={t("loading")} />}
          startOpen={mode === "preview" && skipEnvelope}
        >
          <main className="inv-card">
            <Corner style={ornament} className="inv-corner is-tl" />
            <Corner style={ornament} className="inv-corner is-tr" />

            {archived ? (
              <p className="inv-archived" role="note">
                <L v={t("archived.note")} />
              </p>
            ) : null}

            {w.coverPhoto ? (
              <div className="inv-cover">
                <Image
                  src={w.coverPhoto.url}
                  alt=""
                  width={w.coverPhoto.width}
                  height={w.coverPhoto.height}
                  sizes="(max-width: 480px) 100vw, 480px"
                  placeholder={w.coverPhoto.blurDataUrl ? "blur" : "empty"}
                  blurDataURL={w.coverPhoto.blurDataUrl ?? undefined}
                  // The largest image on first paint: preload it ahead of fonts and scripts.
                  preload
                  fetchPriority="high"
                />
              </div>
            ) : null}

            {/* 1. Greeting */}
            <section className="inv-greeting" data-reveal>
              {hasText(w.texts.welcomeText) ? (
                <p className="inv-welcome">
                  <L v={w.texts.welcomeText} />
                </p>
              ) : null}
              <p className="inv-for">
                <span className="inv-for-label">
                  <L v={t("greeting.for")} />
                </span>
                <span className="inv-for-name">
                  <L v={guestName} />
                </span>
              </p>
            </section>

            {/* 2. Parents' blessing */}
            {S.parentsBlessing &&
            (hasText(w.texts.brideParents) || hasText(w.texts.groomParents)) ? (
              <section className="inv-blessing" data-reveal>
                <p className="inv-blessing-lead">
                  <L v={w.texts.parentsBlessing} />
                </p>
                <div className="inv-parents">
                  {hasText(w.texts.groomParents) ? (
                    <p>
                      <L v={w.texts.groomParents} />
                    </p>
                  ) : null}
                  {hasText(w.texts.groomParents) && hasText(w.texts.brideParents) ? (
                    <span className="inv-parents-and" aria-hidden="true">
                      &amp;
                    </span>
                  ) : null}
                  {hasText(w.texts.brideParents) ? (
                    <p>
                      <L v={w.texts.brideParents} />
                    </p>
                  ) : null}
                </div>
              </section>
            ) : null}

            {/* 3. Couple */}
            <section className="inv-hero" data-reveal>
              <Divider style={ornament} className="inv-divider is-wide" />
              <h1 className="inv-names" tabIndex={-1} data-first-focus>
                <span>{w.groomShortName}</span>
                <span className="inv-names-and">
                  <L v={t("couple.and")} />
                </span>
                <span>{w.brideShortName}</span>
              </h1>
              <p className="inv-hero-line">
                {hasText(w.texts.invitationText) ? (
                  <L v={w.texts.invitationText} />
                ) : (
                  <L v={t("couple.gettingMarried")} />
                )}
              </p>
            </section>

            {/* 4. Date, time and venue */}
            <section className="inv-when" data-reveal aria-labelledby="inv-when">
              <h2 id="inv-when" className="inv-eyebrow">
                <L v={t("when.title")} />
              </h2>
              <p className="inv-date">
                <L v={dateLong} />
              </p>
              <p className="inv-time">
                <L v={time(w.startAt)} />
                {w.endAt ? (
                  <>
                    {" – "}
                    <L v={time(w.endAt)} />
                  </>
                ) : null}
              </p>
              {w.venueName ? <p className="inv-venue">{w.venueName}</p> : null}
              {w.hallName ? <p className="inv-hall">{w.hallName}</p> : null}
            </section>

            {/* 5. Couple photo */}
            {w.mainPhoto ? (
              <figure className="inv-photo" data-reveal>
                <div className="inv-photo-frame">
                  <div className="inv-photo-clip">
                    <Image
                      src={w.mainPhoto.url}
                      alt={couple}
                      width={w.mainPhoto.width}
                      height={w.mainPhoto.height}
                      sizes="(max-width: 480px) 78vw, 380px"
                      placeholder={w.mainPhoto.blurDataUrl ? "blur" : "empty"}
                      blurDataURL={w.mainPhoto.blurDataUrl ?? undefined}
                      // First-screen image only when there is no cover photo above it.
                      preload={!w.coverPhoto}
                      fetchPriority={w.coverPhoto ? "auto" : "high"}
                    />
                  </div>
                </div>
              </figure>
            ) : null}

            {/* 6. Countdown */}
            {S.countdown ? (
              <Section id="countdown" title={t("countdown.title")} ornament={ornament}>
                <Countdown
                  startAt={w.startAt.toISOString()}
                  timezone={w.timezone}
                  labels={{
                    days: <L v={t("countdown.days")} />,
                    hours: <L v={t("countdown.hours")} />,
                    minutes: <L v={t("countdown.minutes")} />,
                    seconds: <L v={t("countdown.seconds")} />,
                  }}
                  today={<L v={t("countdown.today")} />}
                  married={<L v={t("countdown.married")} />}
                />
              </Section>
            ) : null}

            {/* 7. Poruwa ceremony */}
            {poruwa ? (
              <Section
                id="poruwa"
                title={t("poruwa.title")}
                ornament={ornament}
                className="inv-poruwa"
              >
                <p className="inv-poruwa-label">
                  <L v={t("poruwa.auspicious")} />
                </p>
                <p className="inv-poruwa-time">
                  <L v={time(poruwa.startAt)} />
                </p>
                {poruwa.place || w.venueName ? (
                  <p className="inv-poruwa-place">{poruwa.place ?? w.venueName}</p>
                ) : null}
                {hasText(poruwa.description) ? (
                  <p className="inv-muted">
                    <L v={poruwa.description} />
                  </p>
                ) : null}
              </Section>
            ) : null}

            {/* 8. Timeline */}
            {timeline.length > 0 ? (
              <Section id="timeline" title={t("timeline.title")} ornament={ornament}>
                <ol className="inv-timeline">
                  {timeline.map((e, i) => (
                    <li key={e.id} data-reveal style={{ "--i": i } as CSSProperties}>
                      <span className="inv-timeline-icon">
                        <EventGlyph icon={e.icon} />
                      </span>
                      <div>
                        <p className="inv-timeline-time">
                          <L v={time(e.startAt)} />
                          {e.endAt ? (
                            <>
                              {" – "}
                              <L v={time(e.endAt)} />
                            </>
                          ) : null}
                        </p>
                        <h3 className="inv-timeline-title">
                          <L v={e.title} />
                        </h3>
                        {e.place ? <p className="inv-muted">{e.place}</p> : null}
                        {hasText(e.description) ? (
                          <p className="inv-muted">
                            <L v={e.description} />
                          </p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </Section>
            ) : null}

            {/* 9. Gallery */}
            {S.gallery && w.gallery.length > 0 ? (
              <Section id="gallery" title={t("gallery.title")} ornament={ornament}>
                <Gallery
                  photos={w.gallery}
                  altBase={couple}
                  labels={{
                    close: t("lightbox.close"),
                    previous: t("lightbox.previous"),
                    next: t("lightbox.next"),
                  }}
                />
              </Section>
            ) : null}

            {/* 10. Venue and map */}
            {S.map && (mapSrc || directions) ? (
              <Section id="venue" title={t("venue.title")} ornament={ornament}>
                {w.venueName ? <p className="inv-venue">{w.venueName}</p> : null}
                {w.hallName ? <p className="inv-hall">{w.hallName}</p> : null}
                {w.address ? <p className="inv-muted">{w.address}</p> : null}
                {mapSrc ? (
                  <MapEmbed src={mapSrc} title={t("venue.map", { venue: w.venueName ?? couple })} />
                ) : null}
                {directions ? (
                  <a
                    className="inv-button"
                    href={directions}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="inv-button-icon">
                      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
                      <circle cx="12" cy="9.5" r="2.5" />
                    </svg>
                    <L v={t("venue.directions")} />
                  </a>
                ) : null}
              </Section>
            ) : null}

            {/* 11. Dress code */}
            {S.dressCode && w.dressCode ? (
              <Section id="dress" title={t("dress.title")} ornament={ornament}>
                <p className="inv-text">{w.dressCode}</p>
              </Section>
            ) : null}

            {/* 12. Add to calendar */}
            {calendarLinks.length > 0 && !archived ? (
              <Section id="calendar" ornament={ornament} className="inv-calendar">
                <CalendarMenu label={<L v={t("calendar.button")} />} links={calendarLinks} />
              </Section>
            ) : null}

            {/* 13. RSVP */}
            {showRsvp ? (
              <Section id="rsvp" title={t("rsvp.title")} ornament={ornament} className="inv-rsvp">
                {hasText(w.texts.rsvpIntro) ? (
                  <p className="inv-text">
                    <L v={w.texts.rsvpIntro} />
                  </p>
                ) : null}
                {w.rsvp.deadline && !archived ? (
                  <p className="inv-rsvp-deadline">
                    <L
                      v={t("rsvp.replyBy", {
                        date: each((l) =>
                          formatInZone(
                            w.rsvp.deadline as Date,
                            w.timezone,
                            { day: "numeric", month: "long", year: "numeric" },
                            LOCALE[l],
                          ),
                        ),
                      })}
                    />
                  </p>
                ) : null}
                {guest ? (
                  <p className="inv-muted">
                    <L v={plural("rsvp.seats", guest.maxSeats)} />
                  </p>
                ) : null}
                <RsvpPanel
                  wedding={w.path}
                  guestCode={guest?.code ?? null}
                  isPublic={!guest && w.rsvp.allowPublicRsvp}
                  isOpen={rsvpIsOpen}
                  preview={mode === "preview"}
                  settings={{
                    allowMaybe: w.rsvp.allowMaybe,
                    maxSeats: guest?.maxSeats ?? w.rsvp.defaultMaxSeats,
                    askMeal: w.rsvp.askMeal,
                    mealOptions: w.rsvp.mealOptions,
                    askDietary: w.rsvp.askDietary,
                    askWishes: w.rsvp.askWishes,
                    questions: w.rsvp.questions,
                  }}
                  reply={guest?.rsvp ?? null}
                  calendar={
                    calendarLinks.length > 0 ? (
                      <CalendarMenu label={<L v={t("calendar.button")} />} links={calendarLinks} />
                    ) : null
                  }
                  contact={callList}
                />
              </Section>
            ) : null}

            {/* 14. Wishes wall (approved wishes) */}
            {S.wishesWall && w.wishes.length > 0 ? (
              <Section id="wishes" title={t("wishes.title")} ornament={ornament}>
                <ul className="inv-wishes">
                  {w.wishes.map((wish, i) => (
                    <li key={i} data-reveal>
                      <p className="inv-wish-text">{wish.message}</p>
                      <p className="inv-wish-name">— {wish.name}</p>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            {/* 15. Closing note */}
            <section className="inv-closing" data-reveal>
              <Divider style={ornament} />
              {hasText(w.texts.closingNote) ? (
                <p className="inv-text">
                  <L v={w.texts.closingNote} />
                </p>
              ) : null}
              <p className="inv-closing-sign">
                <L v={t("closing.title")} />
              </p>
              <p className="inv-closing-names">{couple}</p>
            </section>

            {/* 16. Call buttons */}
            {phones.length > 0 ? (
              <Section id="call" title={t("call.title")} ornament={ornament}>
                {callList}
              </Section>
            ) : null}

            {/* 17. Footer */}
            <footer className="inv-footer">
              <L v={t("footer.made", { couple })} />
            </footer>

            <Corner style={ornament} className="inv-corner is-bl" />
            <Corner style={ornament} className="inv-corner is-br" />
          </main>
        </EnvelopeGate>
      </MusicProvider>
    </InviteRoot>
  );
}
