import nodemailer from "nodemailer";
import { env } from "../config/env.js";

function providerError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character]);
}

function useDevFallback() {
  return env.nodeEnv === "development" && env.otp.debug;
}

export function isEmailConfigured() {
  return Boolean(
    env.smtp.host &&
      Number.isInteger(env.smtp.port) &&
      env.smtp.port >= 1 &&
      env.smtp.port <= 65535 &&
      env.smtp.user &&
      env.smtp.pass &&
      env.smtp.from,
  );
}

export function buildVerificationEmail(fullName, code, expiryMinutes = 5) {
  const safeName = escapeHtml(fullName || "there");

  return {
    subject: "Verify your Khelo League account",
    text: `Hi ${fullName || "there"},\n\nYour Khelo League verification code is ${code}. It expires in ${expiryMinutes} minutes. If you did not request this code, you can ignore this email.\n\nNever share this code with anyone.`,
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta charset="utf-8">
    <title>Verify your Khelo League account</title>
  </head>
  <body style="margin:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#101828">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f7fa;padding:28px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border:1px solid #e4e7ec;border-radius:16px;overflow:hidden">
            <tr>
              <td style="padding:24px 28px;background:#eef4ff;border-bottom:1px solid #dbe6ff">
                <div style="font-size:21px;font-weight:800;letter-spacing:-.5px;color:#101828">Khelo <span style="color:#1769ff">League</span></div>
                <div style="margin-top:4px;font-size:12px;color:#475467">Your game. Your league. Your community.</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px">
                <h1 style="margin:0 0 12px;font-size:22px;letter-spacing:-.5px">Verify your email</h1>
                <p style="margin:0 0 20px;color:#475467;font-size:14px;line-height:1.6">Hi ${safeName}, enter this code in Khelo League to activate your account.</p>
                <div style="padding:18px;border:1px solid #dbe6ff;border-radius:12px;background:#f8faff;text-align:center;color:#1769ff;font-size:32px;font-weight:800;letter-spacing:8px">${code}</div>
                <p style="margin:17px 0;color:#475467;font-size:12px;line-height:1.6">This code expires in <strong>${expiryMinutes} minutes</strong>. You can request a new code if it expires.</p>
                <p style="margin:0;padding-top:16px;border-top:1px solid #edf0f5;color:#667085;font-size:11px;line-height:1.6">For your security, never share this code. If you did not request it, you can ignore this email; your account activates only after your email address is verified.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}

export async function sendVerificationEmail({
  to,
  fullName,
  code,
  expiryMinutes = 5,
}) {
  if (!isEmailConfigured()) {
    if (useDevFallback()) {
      console.log(`[Khelo League dev OTP] Email to ${to}: ${code}`);
      return {};
    }

    throw providerError(
      "Email verification is not configured.",
      "OTP_PROVIDER_NOT_CONFIGURED",
    );
  }

  const message = buildVerificationEmail(fullName, code, expiryMinutes);

  try {
    const transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    await transporter.sendMail({ from: env.smtp.from, to, ...message });
  } catch {
    throw providerError(
      "Email verification delivery failed.",
      "OTP_PROVIDER_DELIVERY_FAILED",
    );
  }

  return {};
}
