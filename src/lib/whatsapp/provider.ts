import "server-only";

/**
 * WhatsApp sending behind a switch (Section 2): `WHATSAPP_PROVIDER=wame` (default) uses free
 * click-to-send links that the admin taps; `cloud_api` will send automatically through the
 * WhatsApp Business Cloud API. Only the interface and a stub exist for the Cloud API.
 */
export type WhatsAppProviderName = "wame" | "cloud_api";

export interface OutgoingMessage {
  /** E.164, e.g. +94771234567. */
  to: string;
  /** The Cloud API only sends approved templates outside a 24-hour chat window. */
  templateName: string;
  lang: "en" | "si" | "ta";
  /** Values for the template's {{1}}, {{2}}, … in order. */
  params: string[];
}

export interface WhatsAppProvider {
  name: WhatsAppProviderName;
  /** True when messages go out without the admin tapping each one. */
  automatic: boolean;
  /** Queue one message; returns the provider's message id for status webhooks. */
  send(message: OutgoingMessage): Promise<{ providerMessageId: string }>;
}

export class ProviderNotAvailableError extends Error {}

const wame: WhatsAppProvider = {
  name: "wame",
  automatic: false,
  async send() {
    throw new ProviderNotAvailableError(
      "wa.me links are opened by the admin, not sent by the server.",
    );
  },
};

/**
 * Cloud API stub.
 * TODO(cloud_api):
 *  - POST https://graph.facebook.com/v{version}/{WHATSAPP_PHONE_NUMBER_ID}/messages with
 *    `Authorization: Bearer {WHATSAPP_CLOUD_TOKEN}` and a `type: "template"` body.
 *  - Register approved templates (invite / reminder / update per language) in Meta Business Manager
 *    and map our placeholders to their {{n}} parameters.
 *  - Queue sends (rate limits: tier-based), store the returned message id in MessageLog.
 *  - Handle delivery webhooks in /api/whatsapp/webhook (sent → delivered → read / failed).
 */
const cloudApi: WhatsAppProvider = {
  name: "cloud_api",
  automatic: true,
  async send() {
    throw new ProviderNotAvailableError(
      "Automatic sending through the WhatsApp Cloud API is not set up yet.",
    );
  },
};

export function whatsappProviderName(): WhatsAppProviderName {
  return process.env.WHATSAPP_PROVIDER === "cloud_api" ? "cloud_api" : "wame";
}

export function getWhatsAppProvider(): WhatsAppProvider {
  return whatsappProviderName() === "cloud_api" ? cloudApi : wame;
}
