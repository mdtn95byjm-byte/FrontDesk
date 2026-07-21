/**
 * Frontdesk AI — Twilio Messaging Client
 *
 * Sends SMS and WhatsApp messages via the Twilio API.
 * Uses TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER env vars.
 *
 * Twilio auto-routes based on the `to` number:
 *   - E.164 numbers (e.g. "+447700900123") → SMS
 *   - WhatsApp-prefixed numbers (e.g. "whatsapp:+447700900123") → WhatsApp
 */

import Twilio from "twilio";

// ===========================================================================
// TYPES
// ===========================================================================

export interface SendMessageResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

// ===========================================================================
// CONFIGURATION
// ===========================================================================

function getClient(): Twilio.Twilio | null {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid) {
    console.warn("[twilio] TWILIO_ACCOUNT_SID not set — cannot send messages.");
  }
  if (!authToken) {
    console.warn("[twilio] TWILIO_AUTH_TOKEN not set — cannot send messages.");
  }

  if (!accountSid || !authToken) {
    return null;
  }

  return new Twilio.Twilio(accountSid, authToken);
}

// ===========================================================================
// SEND MESSAGE
// ===========================================================================

/**
 * Send a message via Twilio (SMS or WhatsApp).
 *
 * @param to - Recipient number. For SMS use E.164 format (e.g. "+447700900123").
 *   For WhatsApp, prefix with "whatsapp:" (e.g. "whatsapp:+447700900123").
 * @param body - The message text to send.
 * @returns A result object with success status and the Twilio message SID or error.
 */
export async function sendMessage(
  to: string,
  body: string,
): Promise<SendMessageResult> {
  const client = getClient();
  const phoneNumber = process.env.TWILIO_PHONE_NUMBER;

  if (!client) {
    return {
      success: false,
      error:
        "Twilio credentials not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.",
    };
  }

  if (!phoneNumber) {
    return {
      success: false,
      error: "TWILIO_PHONE_NUMBER not set.",
    };
  }

  // For outbound WhatsApp messages, prepend "whatsapp:" to the from number
  // if the destination is a WhatsApp number
  const from =
    to.startsWith("whatsapp:") ? `whatsapp:${phoneNumber}` : phoneNumber;

  try {
    const message = await client.messages.create({
      body,
      from,
      to,
    });

    console.log(
      `[twilio] Message sent to ${to}, sid: ${message.sid ?? "unknown"}`,
    );
    return { success: true, messageId: message.sid };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown Twilio error";
    console.warn(`[twilio] Failed to send message to ${to}: ${message}`);
    return { success: false, error: message };
  }
}
