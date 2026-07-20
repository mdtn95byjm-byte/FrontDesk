/**
 * Frontdesk AI — WhatsApp Cloud API Client
 *
 * Sends WhatsApp messages via the Meta Cloud API (v22.0).
 * Uses WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID env vars.
 */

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

function getConfig(): { accessToken: string; phoneNumberId: string } | null {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!accessToken) {
    console.warn("[whatsapp] WHATSAPP_ACCESS_TOKEN not set — cannot send messages.");
  }
  if (!phoneNumberId) {
    console.warn("[whatsapp] WHATSAPP_PHONE_NUMBER_ID not set — cannot send messages.");
  }

  if (!accessToken || !phoneNumberId) {
    return null;
  }

  return { accessToken, phoneNumberId };
}

// ===========================================================================
// SEND MESSAGE
// ===========================================================================

/**
 * Send a WhatsApp text message via the Meta Cloud API.
 *
 * @param toPhoneNumber - Recipient's phone number in international format (e.g. "447700900123")
 * @param text - The message text to send
 * @returns A result object with success status and the WhatsApp message ID or error
 */
export async function sendMessage(
  toPhoneNumber: string,
  text: string,
): Promise<SendMessageResult> {
  const config = getConfig();

  if (!config) {
    return {
      success: false,
      error:
        "WhatsApp credentials not configured. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID.",
    };
  }

  // Clean the phone number: remove spaces, dashes, plus signs, and leading zeros
  const cleanNumber = toPhoneNumber.replace(/[\s\-+()]/g, "").replace(/^0+/, "");

  const url = `https://graph.facebook.com/v22.0/${config.phoneNumberId}/messages`;

  const body = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanNumber,
    type: "text" as const,
    text: { preview_url: false, body: text },
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok) {
      const errorMsg =
        (data.error as { message?: string } | undefined)?.message ??
        `HTTP ${response.status}`;
      console.warn(`[whatsapp] Failed to send message to ${cleanNumber}: ${errorMsg}`);
      return { success: false, error: errorMsg };
    }

    const messageId = data.messages
      ? (Array.isArray(data.messages) && data.messages.length > 0
          ? (data.messages[0] as { id?: string }).id
          : undefined)
      : undefined;

    console.log(`[whatsapp] Message sent to ${cleanNumber}, id: ${messageId ?? "unknown"}`);
    return { success: true, messageId };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown network error";
    console.warn(`[whatsapp] Network error sending to ${cleanNumber}: ${message}`);
    return { success: false, error: message };
  }
}
