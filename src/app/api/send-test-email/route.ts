import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

export async function POST(request: Request) {
  let input: { to?: string; profileEmail?: string; subject?: string; body?: string };
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Request must contain valid JSON." }, { status: 400 }); }
  const to = input.to?.trim().toLowerCase();
  const profileEmail = input.profileEmail?.trim().toLowerCase();
  const allowedTestRecipient = process.env.SMTP_TEST_RECIPIENT?.trim().toLowerCase();
  if (!allowedTestRecipient) {
    return NextResponse.json({ error: "Test sending is disabled until SMTP_TEST_RECIPIENT is set to an inbox you control." }, { status: 503 });
  }
  if (!to || !profileEmail || to !== profileEmail || to !== allowedTestRecipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return NextResponse.json({ error: "Test sends are restricted to the server-configured test inbox and the same address in your profile." }, { status: 400 });
  }
  if (!input.subject?.trim() || !input.body?.trim()) return NextResponse.json({ error: "Add a subject and message before sending a test." }, { status: 400 });
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    return NextResponse.json({ error: "SMTP is not configured. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM to .env.local." }, { status: 503 });
  }
  try {
    const transporter = nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } });
    await transporter.sendMail({ from: SMTP_FROM, to, subject: `[FOUNDR test] ${input.subject.trim()}`, text: input.body.trim() });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("FOUNDR test email failed", error instanceof Error ? error.message : "Unknown SMTP error");
    return NextResponse.json({ error: "SMTP could not send the test email. Check the server configuration and try again." }, { status: 502 });
  }
}
