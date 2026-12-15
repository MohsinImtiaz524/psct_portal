import "server-only";
import nodemailer from "nodemailer";
import { readAuthConfig } from "./config";

export type AccountMail = { to: string; purpose: "VERIFY_EMAIL" | "RESET_PASSWORD"; url: string };
export type Mailer = { ready: boolean; send(message: AccountMail): Promise<void> };

export function createGmailMailer(config: ReturnType<typeof readAuthConfig>): Mailer {
  const ready = Boolean(config.smtpUser && config.smtpPassword);
  // Google SMTP: implicit TLS, fixed host; no arbitrary transport supplied by the browser.
  const transport = ready ? nodemailer.createTransport({ host: config.smtpHost, port: config.smtpPort, secure: config.smtpSecure,
    auth: { user: config.smtpUser, pass: config.smtpPassword }, connectionTimeout: 10000, greetingTimeout: 10000,
    socketTimeout: 15000, disableFileAccess: true, disableUrlAccess: true }) : null;
  return { ready, async send(message) {
    if (!transport) throw new Error("Email delivery is unavailable");
    const verifying = message.purpose === "VERIFY_EMAIL";
    const result = await transport.sendMail({ from: { name: "NSCT Practice Portal", address: config.smtpUser! }, to: message.to,
      subject: verifying ? "Verify your NSCT account" : "Reset your NSCT password",
      text: `${verifying ? "Verify your email address" : "Reset your password"} using this single-use link:\n\n${message.url}\n\nIf you did not request this, ignore this email. Do not forward this link.` });
    if (!result.accepted?.length || result.rejected?.length) throw new Error("Email delivery was not accepted");
  } };
}
