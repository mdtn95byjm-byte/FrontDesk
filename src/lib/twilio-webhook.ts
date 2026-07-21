/**
 * Frontdesk AI — Twilio Webhook Handler
 *
 * Standalone fetch-compatible handler for the Twilio webhook.
 * Handles POST (incoming messages) with Twilio signature validation.
 *
 * Twilio sends messages as POST with application/x-www-form-urlencoded body.
 * Key fields: Body (message text), From (sender number), To (your Twilio number).
 *
 * Imported directly by serve.ts to bypass TanStack Start's file-based routing.
 */

import Twilio from "twilio";
import { generateReply } from "./ai";
import { getSystemPrompt } from "./prompts";
import { sendMessage } from "./twilio";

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
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes("DATABASE_URL is not set")) {
      console.log("[twilio] Database not connected — skipping message storage.");
    } else {
      console.warn("[twilio] Failed to store message:", msg);
    }
  }
}

/**
 * Try to look up a business for message storage.
 * Returns the business ID or null if not found / DB not connected.
 */
async function tryFindBusiness(): Promise<string | null> {
  try {
    const { sql } = await import("../db.ts");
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
// SIGNATURE VALIDATION
// ===========================================================================

/**
 * Validate that the incoming webhook request is genuinely from Twilio.
 *
 * Uses Twilio's request validation which checks the X-Twilio-Signature header
 * against the auth token, the full request URL, and the form body parameters.
 *
 * @returns true if the signature is valid or if auth token is not configured
 *   (allowing development without validation)
 */
function validateTwilioSignature(
  req: Request,
  bodyParams: Record<string, string>,
): boolean {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) {
    // In development without auth token, skip validation
    return true;
  }

  const signature = req.headers.get("X-Twilio-Signature");
  if (!signature) {
    console.warn("[twilio] Missing X-Twilio-Signature header.");
    return false;
  }

  return Twilio.validateRequest(authToken, signature, req.url, bodyParams);
}

// ===========================================================================
// HANDLER
// ===========================================================================

/**
 * Fetch-compatible handler for the Twilio messaging webhook.
 *
 * GET  — Health check (returns 200 OK, Twilio doesn't use GET verification)
 * POST — Incoming messages from Twilio (SMS or WhatsApp)
 */
export async function twilioWebhookHandler(req: Request): Promise<Response> {
  if (req.method === "GET") {
    return new Response("OK", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }
  if (req.method === "POST") {
    return handleIncoming(req);
  }
  return new Response("Method not allowed.", { status: 405 });
}

// ===========================================================================
// POST — INCOMING MESSAGES
// ===========================================================================

/**
 * Parses the Twilio webhook payload, generates an AI reply, sends it back,
 * and stores the conversation.
 */
async function handleIncoming(req: Request): Promise<Response> {
  // Check that Twilio credentials are configured
  if (
    !process.env.TWILIO_ACCOUNT_SID ||
    !process.env.TWILIO_AUTH_TOKEN ||
    !process.env.TWILIO_PHONE_NUMBER
  ) {
    console.warn("[twilio] Twilio credentials not configured.");
    return new Response(
      JSON.stringify({
        error:
          "Twilio not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  // Twilio sends application/x-www-form-urlencoded
  let bodyText: string;
  try {
    bodyText = await req.text();
  } catch {
    return new Response(
      JSON.stringify({ error: "Failed to read request body." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  // Parse the form-encoded body
  const params = new URLSearchParams(bodyText);
  const bodyParams: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    bodyParams[key] = value;
  }

  // Validate the Twilio signature
  if (!validateTwilioSignature(req, bodyParams)) {
    console.warn("[twilio] Signature validation failed.");
    return new Response(
      JSON.stringify({ error: "Invalid Twilio signature." }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }

  const messageBody = bodyParams.Body;
  const fromNumber = bodyParams.From;
  const toNumber = bodyParams.To;

  if (!messageBody || !fromNumber) {
    // No message body (e.g. media messages, status callbacks)
    const twiml = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
    return new Response(twiml, {
      status: 200,
      headers: { "Content-Type": "text/xml" },
    });
  }

  const messageText = messageBody.trim();
  if (messageText.length === 0) {
    const twiml = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
    return new Response(twiml, {
      status: 200,
      headers: { "Content-Type": "text/xml" },
    });
  }

  // Try to find the business for DB storage
  const businessId = await tryFindBusiness();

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

  // 3. Send the reply via Twilio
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

  // 5. Return TwiML response — optionally include the reply as a <Message>
  //    but we already sent it above, so empty Response is fine
  const twiml = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

  return new Response(twiml, {
    status: 200,
    headers: { "Content-Type": "text/xml" },
  });
}
