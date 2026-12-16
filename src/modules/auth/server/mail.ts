import "server-only";
import nodemailer from "nodemailer";
import { readAuthConfig } from "./config";

export type AccountMail = { to: string; purpose: "VERIFY_EMAIL" | "RESET_PASSWORD"; url: string };
export type Mailer = { ready: boolean; send(message: AccountMail): Promise<void> };

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]!);
}

function accountEmailContent(message: AccountMail) {
  const verifying = message.purpose === "VERIFY_EMAIL";
  const title = verifying ? "Verify your email address" : "Reset your password";
  const intro = verifying
    ? "Please confirm your email address to finish setting up your NSCT Practice Portal account."
    : "Use the button below to choose a new password for your NSCT Practice Portal account.";
  const expiry = verifying ? "24 hours" : "30 minutes";
  const safeUrl = escapeHtml(message.url);
  const text = `${title}\n\n${intro}\n\n${title}: ${message.url}\n\nThis single-use link expires in ${expiry}. Please do not share it. ${verifying ? "If you did not create this account, you can ignore this email." : "If you did not request a password reset, you can ignore this email. Your password will not change."}\n\nNSCT Practice Portal`;
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:0;background-color:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#172554;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(intro)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f6fb;">
      <tr><td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e5eaf5;border-radius:18px;">
          <tr><td style="padding:34px 36px 12px;">
            <p style="margin:0;color:#173b8f;font-size:15px;font-weight:700;letter-spacing:.2px;">NSCT Practice Portal</p>
            <h1 style="margin:28px 0 12px;color:#10285f;font-size:32px;line-height:1.2;font-weight:700;">${escapeHtml(title)}</h1>
            <p style="margin:0;color:#4b556b;font-size:17px;line-height:1.55;">${escapeHtml(intro)}</p>
          </td></tr>
          <tr><td style="padding:24px 36px 8px;">
            <a href="${safeUrl}" style="display:inline-block;padding:15px 28px;border-radius:9px;background-color:#155eef;color:#ffffff;font-size:17px;line-height:1.3;font-weight:700;text-decoration:none;">${escapeHtml(title)}</a>
          </td></tr>
          <tr><td style="padding:14px 36px 30px;">
            <p style="margin:0;color:#4b556b;font-size:15px;line-height:1.55;">This link works only once and expires in ${expiry}. Please don’t share it.</p>
            <p style="margin:16px 0 0;color:#667085;font-size:14px;line-height:1.55;">${verifying ? "If you didn’t create this account, you can ignore this email." : "If you didn’t request a password reset, ignore this email. Your password will not change."}</p>
            <p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #e8ecf4;color:#7a8498;font-size:12px;line-height:1.5;">NSCT Practice Portal · Account security</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  return { subject: verifying ? "Verify your NSCT Practice Portal account" : "Reset your NSCT Practice Portal password", text, html };
}

export function createGmailMailer(config: ReturnType<typeof readAuthConfig>): Mailer {
  const ready = Boolean(config.smtpUser && config.smtpPassword);
  // Google SMTP: implicit TLS, fixed host; no arbitrary transport supplied by the browser.
  const transport = ready ? nodemailer.createTransport({ host: config.smtpHost, port: config.smtpPort, secure: config.smtpSecure,
    auth: { user: config.smtpUser, pass: config.smtpPassword }, connectionTimeout: 10000, greetingTimeout: 10000,
    socketTimeout: 15000, disableFileAccess: true, disableUrlAccess: true }) : null;
  return { ready, async send(message) {
    if (!transport) throw new Error("Email delivery is unavailable");
    const content = accountEmailContent(message);
    const result = await transport.sendMail({ from: { name: "NSCT Practice Portal", address: config.smtpUser! }, to: message.to, ...content });
    if (!result.accepted?.length || result.rejected?.length) throw new Error("Email delivery was not accepted");
  } };
}
