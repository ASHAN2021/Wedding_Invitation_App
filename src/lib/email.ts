import "server-only";

/**
 * Outgoing email (password reset only, for now).
 * EMAIL_PROVIDER = resend | smtp | empty (disabled: the Super Admin resets passwords instead).
 */

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

type Provider = "resend" | "smtp";

function provider(): Provider | null {
  const value = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (value === "resend" && process.env.RESEND_API_KEY) return "resend";
  if (value === "smtp" && process.env.SMTP_URL) return "smtp";
  return null;
}

export const isEmailEnabled = (): boolean => provider() !== null;

const fromAddress = (): string =>
  process.env.EMAIL_FROM?.trim() || "Wedding Invitations <no-reply@localhost>";

export async function sendEmail(message: EmailMessage): Promise<void> {
  const p = provider();
  if (!p) throw new Error("Email is not configured (EMAIL_PROVIDER).");

  if (p === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: fromAddress(), ...message }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Resend failed: ${res.status} ${await res.text()}`);
    return;
  }

  // Loaded lazily so the dependency is only pulled in when SMTP is used.
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({ from: fromAddress(), ...message });
}
