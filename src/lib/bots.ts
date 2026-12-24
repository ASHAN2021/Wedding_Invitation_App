/**
 * Link-preview crawlers and search bots (Section 5, rule 4): their visits must not count as
 * "opened". Matched on the User-Agent. In-app browsers (Facebook, LINE, Viber, Snapchat) are real
 * people and are not matched; headless browsers used by our own tests are not bots here either.
 */
const BOT_UA =
  /whatsapp|facebookexternalhit|facebot|meta-externalagent|telegrambot|twitterbot|slackbot|slack-imgproxy|discordbot|linkedinbot|skypeuripreview|pinterestbot|redditbot|embedly|googlebot|google-inspectiontool|adsbot|bingbot|bingpreview|yandex|baiduspider|duckduckbot|applebot|petalbot|semrush|ahrefs|crawler|spider|preview/i;

export function isBot(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true; // real browsers always send one
  return BOT_UA.test(userAgent);
}
