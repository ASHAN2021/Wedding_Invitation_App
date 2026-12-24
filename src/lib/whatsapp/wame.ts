/**
 * Free click-to-send links (Section 6.5): https://wa.me/<number without +>?text=<message>.
 * Opens WhatsApp Web on a computer and the app on a phone. Client-safe and pure.
 */
export function waMeUrl(phoneE164: string | null | undefined, text: string): string {
  const digits = (phoneE164 ?? "").replace(/\D/g, "");
  // Without a number WhatsApp asks which chat to send to.
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
