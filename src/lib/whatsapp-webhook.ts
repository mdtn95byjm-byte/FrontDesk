/**
 * Frontdesk AI — WhatsApp Webhook Handler
 *
 * Standalone fetch-compatible handler for the WhatsApp webhook.
 * Handles both GET (Meta webhook verification) and POST (incoming messages).
 *
 * Imported directly by serve.ts to bypass TanStack Start's file-based routing.
 */

import { generateReply } from "./ai";
import { getSystemPrompt } from "./prompts";
import { sendMessage } from "./whatsapp";

// ===========================================================================
// TYPES
// ===========================================================================

/** Shape of an incoming WhatsApp message in the Meta webhook payload. */
interface WhatsAppMessage {
  from: string;
  id: string;
  text?: { body: string };
}

/** Shape of the changes array inside the Meta webhook entry. */
interface WhatsAppChange {
  value?: {
    messages?: WhatsAppMessage[];
  };
}

// ===========================================================================
// HELPERS
// ===========================================================================

/**
 * Try to store a message in the messages table.
 * Gracefully skips if the database is not connected.
 */
async function tryStoreMessage(params: {
  businessId: string;
  fromNumber: string;
  direction: "inbound" | "outbound";
  content: string;
  aiResponse?: string;
}): Promise<void> {
  try {
    const { sql } = await import("../db.ts");
    await sql()`
      INSERT INTO messages (business_id, from_number, direction, content, ai_response)
      VALUES (${params.businessId}, ${params.fromNumber}, ${params.direction}, ${params.content}, ${params.aiResponse ?? null})
    `;
  } catch (error: unknown) {
    // Database might not be connected — that's OK for now
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes("DATABASE_URL is not set")) {
      console.log("[whatsapp] Database not connected — skipping message storage.");
    } else {
      console.warn("[whatsapp] Failed to store message:", msg);
    }
  }
}

/**
 * Try to look up a business by its WhatsApp phone number ID.
 * Returns the business ID or null if not found / DB not connected.
 */
async function tryFindBusiness(): Promise<string | null> {
  try {
    const { sql } = await import("../db.ts");
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!phoneNumberId) return null;

    const rows = await sql()`
      SELECT id FROM businesses WHERE whatsapp_number = ${phoneNumberId}
      LIMIT 1
    `;
    if (rows.length > 0) {
      return (rows[0] as { id: string }).id;
    }
    // Fall back to first business
    const all = await sql()`SELECT id FROM businesses ORDER BY created_at ASC LIMIT 1`;
    if (all.length > 0) {
      return (all[0] as { id: string }).id;
    }
    return null;
  } catch {
    return null;
  }
}

// ===========================================================================
// HANDLER
// ===========================================================================

/**
 * Fetch-compatible handler for the WhatsApp webhook.
 *
 * GET  — Meta webhook verification (hub.mode=subscribe&hub.verify_token=...&hub.challenge=...)
 * POST — Incoming WhatsApp messages from the Meta webhook
 */
export async function whatsappWebhookHandler(req: Request): Promise<Response> {
  if (req.method === "GET") {
    return handleVerification(req);
  }
  if (req.method === "POST") {
    return handleIncoming(req);
  }
  return new Response("Method not allowed.", { status: 405 });
}

// ===========================================================================
// GET — META WEBHOOK VERIFICATION
// ===========================================================================

/**
 * Meta sends: ?hub.mode=subscribe&hub.verify_token=<token>&hub.challenge=<challenge>
 * We respond with the challenge string if the token matches.
 */
async function handleVerification(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!expectedToken) {
    console.warn("[whatsapp] WHATSAPP_VERIFY_TOKEN not set — cannot verify webhook.");
    return new Response("Webhook verification token not configured.", { status: 500 });
  }

  if (mode === "subscribe" && token === expectedToken && challenge) {
    console.log("[whatsapp] Webhook verified successfully.");
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  console.warn("[whatsapp] Webhook verification failed — token mismatch or missing params.");
  return new Response("Verification failed.", { status: 403 });
}

// ===========================================================================
// POST — INCOMING WHATSAPP MESSAGES
// ===========================================================================

/**
 * Parses the Meta webhook payload, generates an AI reply, sends it back,
 * and stores the conversation.
 */
async function handleIncoming(req: Request): Promise<Response> {
  // Check that WhatsApp credentials are configured
  if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
    console.warn("[whatsapp] WhatsApp credentials not configured.");
    return new Response(
      JSON.stringify({
        error: "WhatsApp not configured. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON payload." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const payload = body as Record<string, unknown>;

  // Validate the webhook payload structure
  if (payload.object !== "whatsapp_business_account") {
    return new Response(
      JSON.stringify({ error: "Not a WhatsApp webhook payload." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  // Extract messages from the payload
  const entries = payload.entry as Array<Record<string, unknown>> | undefined;
  if (!entries || entries.length === 0) {
    return new Response(
      JSON.stringify({ status: "no entries" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  const messages: WhatsAppMessage[] = [];
  for (const entry of entries) {
    const changes = entry.changes as WhatsAppChange[] | undefined;
    if (!changes) continue;
    for (const change of changes) {
      const msgs = change.value?.messages;
      if (msgs && msgs.length > 0) {
        messages.push(...msgs);
      }
    }
  }

  if (messages.length === 0) {
    // No messages to process (e.g. status updates, delivery receipts)
    return new Response(
      JSON.stringify({ status: "no messages" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  // Try to find the business for DB storage
  const businessId = await tryFindBusiness();

  // Process each incoming message
  const results: Array<{ from: string; success: boolean; error?: string }> = [];

  for (const msg of messages) {
    const fromNumber = msg.from;
    const messageText = msg.text?.body?.trim();

    if (!messageText || messageText.length === 0) {
      // Skip empty messages (e.g. media, stickers, etc.)
      results.push({ from: fromNumber, success: true });
      continue;
    }

    // 1. Store the inbound message
    if (businessId) {
      await tryStoreMessage({
        businessId,
        fromNumber,
        direction: "inbound",
        content: messageText,
      });
    }

    // 2. Generate AI reply (use "barber" as default vertical for now —
    //    in Phase 2 this will be looked up per-business from the DB)
    const systemPrompt = getSystemPrompt("barber");
    const aiReply = await generateReply(
      [{ role: "user", content: messageText }],
      systemPrompt,
    );

    // 3. Send the reply via WhatsApp
    const sendResult = await sendMessage(fromNumber, aiReply);

    // 4. Store the outbound message
    if (businessId) {
      await tryStoreMessage({
        businessId,
        fromNumber,
        direction: "outbound",
        content: aiReply,
        aiResponse: aiReply,
      });
    }

    results.push({
      from: fromNumber,
      success: sendResult.success,
      error: sendResult.error,
    });
  }

  return new Response(
    JSON.stringify({ status: "processed", results }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}
