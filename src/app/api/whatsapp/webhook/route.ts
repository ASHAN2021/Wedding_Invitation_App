import { whatsappProviderName } from "@/lib/whatsapp/provider";

/**
 * WhatsApp Cloud API webhook (future, Section 6.5). Only active when WHATSAPP_PROVIDER=cloud_api.
 * GET answers Meta's verification handshake; POST will receive delivery statuses.
 */
export function GET(request: Request) {
  if (whatsappProviderName() !== "cloud_api") return new Response("Not found", { status: 404 });
  const params = new URL(request.url).searchParams;
  const token = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (token && params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === token) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export function POST() {
  if (whatsappProviderName() !== "cloud_api") return new Response("Not found", { status: 404 });
  // TODO(cloud_api): verify the X-Hub-Signature-256 header with the app secret, then for each
  // `statuses[]` entry update MessageLog (by providerMessageId) to DELIVERED / READ / FAILED.
  return new Response(null, { status: 200 });
}
