import { NextResponse } from "next/server";
import { z } from "zod";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

/**
 * Enquiry intake.
 *
 * Validates with the same shape the client uses, rejects oversized payloads,
 * and applies a crude per-IP rate limit. Deliveries are appended to a JSONL
 * file under `.data/` so the form is genuinely functional out of the box; in
 * production, replace `persist` with your CRM or mail provider call.
 *
 * Environment:
 *   ENQUIRY_WEBHOOK_URL - optional. If set, each enquiry is also POSTed there.
 */

const EnquirySchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(120),
  email: z.string().trim().email("Invalid email").max(200),
  company: z.string().trim().max(160).optional().default(""),
  interest: z.string().trim().max(80).optional().default("General"),
  message: z.string().trim().min(12, "Message is too short").max(4000),
});

type Enquiry = z.infer<typeof EnquirySchema>;

// Simple in-memory limiter. Per-instance only - swap for Redis/Upstash if the
// site is deployed across multiple instances.
const hits = new Map<string, { count: number; reset: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;

function rateLimited(ip: string) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.reset) {
    hits.set(ip, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

async function persist(enquiry: Enquiry, meta: { ip: string; ua: string }) {
  const dir = path.join(process.cwd(), ".data");
  await mkdir(dir, { recursive: true });
  const record = {
    ...enquiry,
    receivedAt: new Date().toISOString(),
    ip: meta.ip,
    ua: meta.ua,
  };
  await appendFile(
    path.join(dir, "enquiries.jsonl"),
    JSON.stringify(record) + "\n",
    "utf8"
  );
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";

  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many enquiries. Please try again later." },
      { status: 429 }
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Unsupported content type." },
      { status: 415 }
    );
  }

  let body: unknown;
  try {
    const text = await request.text();
    // 16 KB is far more than this form needs; anything larger is abuse.
    if (text.length > 16_384) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const parsed = EnquirySchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "Invalid submission." },
      { status: 422 }
    );
  }

  const enquiry = parsed.data;

  try {
    await persist(enquiry, {
      ip,
      ua: request.headers.get("user-agent") ?? "",
    });

    const webhook = process.env.ENQUIRY_WEBHOOK_URL;
    if (webhook) {
      // Fire and forget - a webhook failure must not fail the user's submit.
      void fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(enquiry),
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("[enquiry] persist failed", err);
    return NextResponse.json(
      { error: "Could not record your enquiry. Please email us directly." },
      { status: 500 }
    );
  }
}

// Only POST is meaningful here.
export async function GET() {
  return NextResponse.json({ error: "Method not allowed." }, { status: 405 });
}
