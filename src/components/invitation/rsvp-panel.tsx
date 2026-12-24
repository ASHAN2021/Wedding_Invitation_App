"use client";

import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

import { type MessageKey, pick, pluralKey, translate } from "@/lib/i18n";
import { invitePath } from "@/lib/invitation/links";
import type { InviteChoice, InviteQuestion, InviteReply } from "@/lib/invitation/types";
import { submitRsvp } from "@/lib/rsvp/actions";
import { MAX_DIETARY, MAX_WISHES } from "@/lib/rsvp/limits";
import type { ReplyStatus } from "@/lib/rsvp/rules";

import { useLang } from "./lang";

export interface RsvpSettings {
  allowMaybe: boolean;
  maxSeats: number;
  askMeal: boolean;
  mealOptions: InviteChoice[];
  askDietary: boolean;
  askWishes: boolean;
  questions: InviteQuestion[];
}

type View = "form" | "summary" | "thanks" | "closed";

interface FormState {
  status: ReplyStatus | null;
  peopleCount: number;
  mealChoice: string | null;
  dietaryNotes: string;
  wishesMessage: string;
  answers: Record<string, string | boolean>;
  name: string;
  phone: string;
}

function initialForm(reply: InviteReply | null, maxSeats: number): FormState {
  const replied = reply && reply.status !== "NO_REPLY" ? reply : null;
  return {
    status: (replied?.status as ReplyStatus | undefined) ?? null,
    peopleCount: Math.min(Math.max(replied?.peopleCount || 1, 1), maxSeats),
    mealChoice: replied?.mealChoice ?? null,
    dietaryNotes: replied?.dietaryNotes ?? "",
    wishesMessage: replied?.wishesMessage ?? "",
    answers: replied?.answers ?? {},
    name: "",
    phone: "",
  };
}

/**
 * The RSVP section's interactive part (Section 7.4): choice → people → meal, dietary needs,
 * custom questions and wishes → thank-you card. Shows the current reply with "Change my reply"
 * until the deadline, and only the reply (plus how to reach the couple) after it.
 */
export function RsvpPanel({
  wedding,
  guestCode: initialCode,
  isPublic,
  isOpen,
  preview,
  settings,
  reply: initialReply,
  calendar,
  contact,
}: {
  /** Wedding code or custom link name. */
  wedding: string;
  guestCode: string | null;
  /** Generic link with public replies allowed: also asks for name and phone. */
  isPublic: boolean;
  isOpen: boolean;
  preview: boolean;
  settings: RsvpSettings;
  reply: InviteReply | null;
  /** "Add to calendar" for the thank-you card (attending / maybe). */
  calendar: ReactNode;
  /** Call buttons shown when replies are closed. */
  contact: ReactNode;
}) {
  const lang = useLang();
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const hasReply = Boolean(initialReply && initialReply.status !== "NO_REPLY");

  const [reply, setReply] = useState(hasReply ? initialReply : null);
  const [guestCode, setGuestCode] = useState(initialCode);
  const [view, setView] = useState<View>(hasReply ? "summary" : isOpen ? "form" : "closed");
  const [form, setForm] = useState(() => initialForm(initialReply, settings.maxSeats));
  const [errors, setErrors] = useState<Record<string, MessageKey>>({});
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [sending, setSending] = useState(false);
  const [savedLink, setSavedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const ids = useId();
  const thanksRef = useRef<HTMLDivElement>(null);

  // The card is much shorter than the form: bring it into view and move focus to it.
  useEffect(() => {
    if (view !== "thanks") return;
    const card = thanksRef.current;
    if (!card) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" });
    card.focus({ preventScroll: true });
  }, [view]);

  const coming = form.status !== null && form.status !== "NOT_ATTENDING";
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const setAnswer = (id: string, value: string | boolean) =>
    setForm((f) => ({ ...f, answers: { ...f.answers, [id]: value } }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (sending || preview) return;
    if (!form.status) {
      setErrors({ status: "rsvp.error.choose" });
      setFormError("rsvp.error.check");
      return;
    }
    setSending(true);
    setFormError(null);
    try {
      const result = await submitRsvp({
        wedding,
        guestCode,
        guest: guestCode ? null : { name: form.name, phone: form.phone },
        status: form.status,
        peopleCount: coming ? form.peopleCount : 0,
        mealChoice: coming ? form.mealChoice : null,
        dietaryNotes: coming ? form.dietaryNotes : "",
        wishesMessage: form.wishesMessage,
        answers: coming ? form.answers : {},
        lang,
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        if (result.error === "rsvp.error.closed") setView(reply ? "summary" : "closed");
        return;
      }
      setErrors({});
      setReply(result.reply);
      if (result.newGuestCode) {
        // The new guest's personal link, so a later visit shows (and can change) this reply.
        const path = invitePath(wedding, result.newGuestCode);
        window.history.replaceState(null, "", path);
        setGuestCode(result.newGuestCode);
        setSavedLink(`${window.location.origin}${path}`);
      }
      setView("thanks");
    } catch {
      setFormError("rsvp.error.generic");
    } finally {
      setSending(false);
    }
  }

  const statusLabel = (s: string) =>
    t(`rsvp.status.${s as "ATTENDING" | "NOT_ATTENDING" | "MAYBE"}`);
  const people = (n: number) => t(pluralKey(lang, "rsvp.people", n), { count: n });
  const mealLabel = (key: string | null) => {
    const option = settings.mealOptions.find((o) => o.key === key);
    return option ? pick(option.label, lang) : null;
  };

  const summary = reply ? (
    <div className="inv-rsvp-current">
      <p className="inv-eyebrow">{t("rsvp.yourReply")}</p>
      <p className="inv-rsvp-status">
        {statusLabel(reply.status)}
        {reply.status !== "NOT_ATTENDING" ? ` · ${people(reply.peopleCount)}` : null}
      </p>
      {reply.status !== "NOT_ATTENDING" && mealLabel(reply.mealChoice) ? (
        <p className="inv-muted">{mealLabel(reply.mealChoice)}</p>
      ) : null}
      {reply.wishesMessage ? <p className="inv-rsvp-wish">“{reply.wishesMessage}”</p> : null}
    </div>
  ) : null;

  if (view === "thanks" && reply) {
    return (
      <div className="inv-rsvp-thanks" role="status" ref={thanksRef} tabIndex={-1}>
        <div className="inv-hearts" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
        <p className="inv-rsvp-thanks-title">{t("rsvp.thanks")}</p>
        <p className="inv-text">{t(`rsvp.thanks.${reply.status as ReplyStatus}`)}</p>
        {summary}
        {savedLink ? (
          <div className="inv-rsvp-link">
            <p className="inv-muted">{t("rsvp.saveLink")}</p>
            <code>{savedLink}</code>
            <button
              type="button"
              className="inv-button is-ghost"
              onClick={() => {
                void navigator.clipboard?.writeText(savedLink).then(() => setCopied(true));
              }}
            >
              {copied ? t("rsvp.copied") : t("rsvp.copy")}
            </button>
          </div>
        ) : null}
        {reply.status !== "NOT_ATTENDING" ? calendar : null}
        {isOpen ? (
          <button type="button" className="inv-link-button" onClick={() => setView("form")}>
            {t("rsvp.change")}
          </button>
        ) : null}
      </div>
    );
  }

  if (view === "summary" || view === "closed" || !isOpen) {
    return (
      <div className="inv-rsvp-summary">
        {summary}
        {isOpen ? (
          <button type="button" className="inv-button" onClick={() => setView("form")}>
            {t("rsvp.change")}
          </button>
        ) : (
          <>
            <p className="inv-muted inv-rsvp-note">{t("rsvp.closed")}</p>
            {contact}
          </>
        )}
      </div>
    );
  }

  const err = (key: string) =>
    errors[key] ? (
      <p className="inv-field-error" id={`${ids}-${key}-err`} role="alert">
        {t(errors[key])}
      </p>
    ) : null;
  const described = (key: string) => (errors[key] ? `${ids}-${key}-err` : undefined);

  const choices: { value: ReplyStatus; label: MessageKey }[] = [
    { value: "ATTENDING", label: "rsvp.accept" },
    { value: "NOT_ATTENDING", label: "rsvp.decline" },
    ...(settings.allowMaybe ? [{ value: "MAYBE" as const, label: "rsvp.maybe" as const }] : []),
  ];

  return (
    <form className="inv-rsvp-form" onSubmit={onSubmit} noValidate>
      {isPublic && !guestCode ? (
        <div className="inv-fields">
          <label className="inv-field">
            <span>{t("rsvp.yourName")}</span>
            <input
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
              autoComplete="name"
              maxLength={80}
              aria-invalid={Boolean(errors["guest.name"])}
              aria-describedby={described("guest.name")}
            />
            {err("guest.name")}
          </label>
          <label className="inv-field">
            <span>{t("rsvp.yourPhone")}</span>
            <input
              value={form.phone}
              onChange={(e) => set({ phone: e.target.value })}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={30}
              aria-invalid={Boolean(errors["guest.phone"])}
              aria-describedby={described("guest.phone")}
            />
            {err("guest.phone")}
          </label>
        </div>
      ) : null}

      <fieldset className="inv-fieldset" aria-describedby={described("status")}>
        <legend>{t("rsvp.choice")}</legend>
        <div className="inv-choices is-status">
          {choices.map((c) => (
            <label key={c.value} className="inv-choice">
              <input
                type="radio"
                name={`${ids}-status`}
                value={c.value}
                checked={form.status === c.value}
                onChange={() => set({ status: c.value })}
              />
              <span>{t(c.label)}</span>
            </label>
          ))}
        </div>
        {err("status")}
      </fieldset>

      {coming ? (
        <>
          <fieldset className="inv-fieldset">
            <legend>{t("rsvp.howMany")}</legend>
            <div className="inv-stepper">
              <button
                type="button"
                onClick={() => set({ peopleCount: Math.max(1, form.peopleCount - 1) })}
                disabled={form.peopleCount <= 1}
                aria-label={t("rsvp.fewer")}
              >
                −
              </button>
              <output aria-live="polite">{people(form.peopleCount)}</output>
              <button
                type="button"
                onClick={() =>
                  set({ peopleCount: Math.min(settings.maxSeats, form.peopleCount + 1) })
                }
                disabled={form.peopleCount >= settings.maxSeats}
                aria-label={t("rsvp.more")}
              >
                +
              </button>
            </div>
            {err("peopleCount")}
          </fieldset>

          {settings.askMeal && settings.mealOptions.length > 0 ? (
            <fieldset className="inv-fieldset" aria-describedby={described("mealChoice")}>
              <legend>{t("rsvp.meal")}</legend>
              <div className="inv-choices">
                {settings.mealOptions.map((o) => (
                  <label key={o.key} className="inv-choice">
                    <input
                      type="radio"
                      name={`${ids}-meal`}
                      value={o.key}
                      checked={form.mealChoice === o.key}
                      onChange={() => set({ mealChoice: o.key })}
                    />
                    <span>{pick(o.label, lang)}</span>
                  </label>
                ))}
              </div>
              {err("mealChoice")}
            </fieldset>
          ) : null}

          {settings.askDietary ? (
            <label className="inv-field">
              <span>
                {t("rsvp.dietary")} <small>({t("rsvp.optional")})</small>
              </span>
              <input
                value={form.dietaryNotes}
                onChange={(e) => set({ dietaryNotes: e.target.value })}
                maxLength={MAX_DIETARY}
              />
              {err("dietaryNotes")}
            </label>
          ) : null}

          {settings.questions.map((q) => {
            const key = `answers.${q.id}`;
            const value = form.answers[q.id];
            const label = (
              <>
                {pick(q.label, lang)}
                {q.required ? null : <small> ({t("rsvp.optional")})</small>}
              </>
            );
            if (q.type === "TEXT") {
              return (
                <label key={q.id} className="inv-field">
                  <span>{label}</span>
                  <input
                    value={typeof value === "string" ? value : ""}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                    maxLength={300}
                    aria-invalid={Boolean(errors[key])}
                    aria-describedby={described(key)}
                  />
                  {err(key)}
                </label>
              );
            }
            const options =
              q.type === "YES_NO"
                ? [
                    { value: true, label: t("rsvp.yes") },
                    { value: false, label: t("rsvp.no") },
                  ]
                : q.options.map((o) => ({ value: o.key, label: pick(o.label, lang) }));
            return (
              <fieldset key={q.id} className="inv-fieldset" aria-describedby={described(key)}>
                <legend>{label}</legend>
                <div className="inv-choices">
                  {options.map((o) => (
                    <label key={String(o.value)} className="inv-choice">
                      <input
                        type="radio"
                        name={`${ids}-${q.id}`}
                        checked={value === o.value}
                        onChange={() => setAnswer(q.id, o.value)}
                      />
                      <span>{o.label}</span>
                    </label>
                  ))}
                </div>
                {err(key)}
              </fieldset>
            );
          })}
        </>
      ) : null}

      {settings.askWishes && form.status ? (
        <label className="inv-field">
          <span>
            {t("rsvp.wishes")} <small>({t("rsvp.optional")})</small>
          </span>
          <textarea
            value={form.wishesMessage}
            onChange={(e) => set({ wishesMessage: e.target.value })}
            maxLength={MAX_WISHES}
            rows={3}
          />
          <small className="inv-count" aria-live="polite">
            {t("rsvp.chars", { count: form.wishesMessage.length, max: MAX_WISHES })}
          </small>
          {err("wishesMessage")}
        </label>
      ) : null}

      {formError ? (
        <p className="inv-form-error" role="alert">
          {t(formError)}
        </p>
      ) : null}
      {preview ? <p className="inv-muted inv-rsvp-note">{t("rsvp.preview")}</p> : null}

      <div className="inv-form-actions">
        <button type="submit" className="inv-button" disabled={sending || preview}>
          {sending ? t("rsvp.sending") : reply ? t("rsvp.update") : t("rsvp.send")}
        </button>
        {reply ? (
          <button
            type="button"
            className="inv-link-button"
            onClick={() => {
              setForm(initialForm(reply, settings.maxSeats));
              setErrors({});
              setFormError(null);
              setView("summary");
            }}
          >
            {t("rsvp.keep")}
          </button>
        ) : null}
      </div>
    </form>
  );
}
