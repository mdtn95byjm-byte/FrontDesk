/**
 * Frontdesk AI — OpenAI Integration
 *
 * Generates AI replies for WhatsApp messages using GPT-4o-mini.
 * Handles errors gracefully with fallback responses.
 */

import OpenAI from "openai";

// ===========================================================================
// TYPES
// ===========================================================================

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

// ===========================================================================
// CLIENT
// ===========================================================================

/** Lazily initialised OpenAI client — created only when API key is available. */
let _client: OpenAI | null = null;

function getClient(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("[ai] OPENAI_API_KEY not set — AI replies will use fallback messages.");
    return null;
  }
  if (!_client) {
    _client = new OpenAI({ apiKey });
  }
  return _client;
}

// ===========================================================================
// FALLBACK
// ===========================================================================

const FALLBACK_MESSAGES = [
  "Thanks for your message! We've received it and our team will get back to you shortly.",
  "Hi there! Thanks for reaching out. Someone will be in touch soon to help you.",
  "Thanks for contacting us! We'll get back to you as soon as possible.",
  "We've received your enquiry — a member of our team will respond shortly.",
];

function getFallbackMessage(): string {
  return FALLBACK_MESSAGES[Math.floor(Math.random() * FALLBACK_MESSAGES.length)];
}

// ===========================================================================
// GENERATE REPLY
// ===========================================================================

/**
 * Generate an AI reply given a conversation history and a system prompt.
 *
 * @param messages - Array of chat messages (role + content). Must include
 *   at least a system prompt and the latest user message.
 * @param systemPrompt - The system prompt that defines the AI's persona and
 *   behaviour. This is prepended as a system message.
 * @returns The AI's text response, or a fallback message if the API fails.
 */
export async function generateReply(
  messages: ChatMessage[],
  systemPrompt: string,
): Promise<string> {
  const client = getClient();

  // No API key configured — return fallback immediately
  if (!client) {
    return getFallbackMessage();
  }

  // Build the full message array with system prompt
  const fullMessages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...messages,
  ];

  try {
    const response = await client.chat.completions.create(
      {
        model: "gpt-4o-mini",
        messages: fullMessages,
        max_tokens: 300,
        temperature: 0.7,
      },
      {
        // Abort after 15 seconds to avoid hanging webhook handlers
        timeout: 15_000,
      },
    );

    const content = response.choices[0]?.message?.content;
    if (content && content.trim().length > 0) {
      return content.trim();
    }

    console.warn("[ai] OpenAI returned empty response, using fallback.");
    return getFallbackMessage();
  } catch (error: unknown) {
    // Handle specific error types
    if (error instanceof OpenAI.APIError) {
      if (error.status === 429) {
        console.warn("[ai] OpenAI rate limit hit, using fallback.");
      } else if (error.status === 401) {
        console.warn("[ai] OpenAI authentication failed — check OPENAI_API_KEY.");
      } else {
        console.warn(`[ai] OpenAI API error (${error.status}): ${error.message}`);
      }
    } else if (error instanceof OpenAI.APIConnectionTimeoutError) {
      console.warn("[ai] OpenAI request timed out, using fallback.");
    } else if (error instanceof Error && error.name === "AbortError") {
      console.warn("[ai] OpenAI request aborted (timeout), using fallback.");
    } else {
      console.warn("[ai] Unexpected error generating reply:", error);
    }

    return getFallbackMessage();
  }
}
