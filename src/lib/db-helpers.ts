/**
 * Frontdesk AI — Typed Database Helpers
 *
 * Thin typed wrappers around the sql() helper from ~/db.ts.
 * Use only inside createServerFn() handlers or API routes — never client code.
 *
 * All functions return typed rows matching the schema in db/schema.sql.
 */

import { sql } from "~/db.ts";

// ===========================================================================
// ROW TYPES
// ===========================================================================

export type BusinessVertical =
  | "barber"
  | "dentist"
  | "garage"
  | "estate_agent"
  | "gym"
  | (string & {});

export type AppointmentStatus =
  | "booked"
  | "confirmed"
  | "cancelled"
  | "no_show"
  | "completed";

export type CallStatus = "answered" | "missed" | "voicemail";

export type MessageDirection = "inbound" | "outbound";

/** Shape for a single day's hours in the business_hours JSONB. */
export interface DayHours {
  open: string;
  close: string;
  enabled?: boolean;
}

/** JSON shape for business_hours column. */
export interface BusinessHours {
  monday?: DayHours | null;
  tuesday?: DayHours | null;
  wednesday?: DayHours | null;
  thursday?: DayHours | null;
  friday?: DayHours | null;
  saturday?: DayHours | null;
  sunday?: DayHours | null;
}

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "cancelled";

export type SubscriptionTier = "starter" | "pro" | "business";

export interface Business {
  id: string;
  name: string;
  vertical: string;
  phone_number: string | null;
  whatsapp_number: string | null;
  email: string | null;
  business_hours: BusinessHours;
  timezone: string;
  clerk_user_id: string | null;
  trial_ends_at: Date | string | null;
  subscription_status: SubscriptionStatus;
  subscription_tier: SubscriptionTier | null;
  postcode: string | null;
  payment_method: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface Service {
  id: string;
  business_id: string;
  name: string;
  duration_minutes: number;
  price: number | null; // in pence (GBP)
  active: boolean;
  created_at: Date;
}

export interface Appointment {
  id: string;
  business_id: string;
  service_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  start_time: Date;
  end_time: Date;
  status: AppointmentStatus;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface Call {
  id: string;
  business_id: string;
  caller_number: string;
  caller_name: string | null;
  duration_seconds: number | null;
  recording_url: string | null;
  transcript: string | null;
  summary: string | null;
  status: CallStatus;
  appointment_id: string | null;
  created_at: Date;
}

export interface Message {
  id: string;
  business_id: string;
  from_number: string;
  direction: MessageDirection;
  content: string;
  ai_response: string | null;
  appointment_id: string | null;
  created_at: Date;
}

export interface SystemPrompt {
  id: string;
  business_id: string | null;
  vertical: string;
  prompt_text: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

// ===========================================================================
// BUSINESS HELPERS
// ===========================================================================

/** Get a single business by its UUID. */
export async function getBusinessById(id: string): Promise<Business | null> {
  const rows = await sql()`
    SELECT * FROM businesses WHERE id = ${id}
  `;
  return (rows[0] as Business) ?? null;
}

/** List all businesses (for admin use). */
export async function listBusinesses(): Promise<Business[]> {
  return (await sql()`SELECT * FROM businesses ORDER BY name`) as Business[];
}

/** Get a business by its Clerk user ID. */
export async function getBusinessByClerkId(
  clerkUserId: string,
): Promise<Business | null> {
  const rows = await sql()`
    SELECT * FROM businesses WHERE clerk_user_id = ${clerkUserId} LIMIT 1
  `;
  return (rows[0] as Business) ?? null;
}

/** Create a new business with a 7-day trial for a Clerk user. */
export async function createBusinessWithTrial(
  clerkUserId: string,
): Promise<Business> {
  const trialEnd = new Date();
  trialEnd.setDate(trialEnd.getDate() + 7);

  const rows = await sql()`
    INSERT INTO businesses (
      name, vertical, clerk_user_id, trial_ends_at,
      subscription_status, subscription_tier
    )
    VALUES (
      'My Business', 'barber', ${clerkUserId}, ${trialEnd.toISOString()},
      'trialing', NULL
    )
    RETURNING *
  `;
  return rows[0] as Business;
}

/** Get or create a business for a Clerk user. Creates with 7-day trial if new. */
export async function getOrCreateBusiness(
  clerkUserId: string,
): Promise<Business> {
  const existing = await getBusinessByClerkId(clerkUserId);
  if (existing) return existing;
  return createBusinessWithTrial(clerkUserId);
}

// ===========================================================================
// SERVICE HELPERS
// ===========================================================================

/** Get all active services for a business. */
export async function getServicesForBusiness(
  businessId: string,
): Promise<Service[]> {
  return (await sql()`
    SELECT * FROM services
    WHERE business_id = ${businessId} AND active = true
    ORDER BY name
  `) as Service[];
}

/** Get a single service by ID. */
export async function getServiceById(id: string): Promise<Service | null> {
  const rows = await sql()`SELECT * FROM services WHERE id = ${id}`;
  return (rows[0] as Service) ?? null;
}

// ===========================================================================
// APPOINTMENT HELPERS
// ===========================================================================

/** Get all appointments for a business on a given date. */
export async function getAppointmentsForBusiness(
  businessId: string,
  date: Date,
): Promise<Appointment[]> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  return (await sql()`
    SELECT * FROM appointments
    WHERE business_id = ${businessId}
      AND start_time >= ${startOfDay.toISOString()}
      AND start_time <= ${endOfDay.toISOString()}
      AND status NOT IN ('cancelled', 'no_show')
    ORDER BY start_time
  `) as Appointment[];
}

/** Get upcoming appointments for a business (from now onwards). */
export async function getUpcomingAppointments(
  businessId: string,
  limit = 50,
): Promise<Appointment[]> {
  return (await sql()`
    SELECT * FROM appointments
    WHERE business_id = ${businessId}
      AND start_time >= now()
      AND status NOT IN ('cancelled', 'no_show')
    ORDER BY start_time
    LIMIT ${limit}
  `) as Appointment[];
}

/** Get a single appointment by ID. */
export async function getAppointmentById(
  id: string,
): Promise<Appointment | null> {
  const rows = await sql()`SELECT * FROM appointments WHERE id = ${id}`;
  return (rows[0] as Appointment) ?? null;
}

/** Look up an appointment by customer phone within a date window. */
export async function getAppointmentByPhoneAndDate(
  businessId: string,
  customerPhone: string,
  date: Date,
): Promise<Appointment | null> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const rows = await sql()`
    SELECT * FROM appointments
    WHERE business_id = ${businessId}
      AND customer_phone = ${customerPhone}
      AND start_time >= ${startOfDay.toISOString()}
      AND start_time <= ${endOfDay.toISOString()}
      AND status NOT IN ('cancelled', 'no_show')
    ORDER BY start_time
    LIMIT 1
  `;
  return (rows[0] as Appointment) ?? null;
}

// ===========================================================================
// CALL HELPERS
// ===========================================================================

/** Get recent calls for a business. */
export async function getRecentCalls(
  businessId: string,
  limit = 20,
): Promise<Call[]> {
  return (await sql()`
    SELECT * FROM calls
    WHERE business_id = ${businessId}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `) as Call[];
}

/** Look up past calls by caller number. */
export async function getCallsByCallerNumber(
  businessId: string,
  callerNumber: string,
  limit = 10,
): Promise<Call[]> {
  return (await sql()`
    SELECT * FROM calls
    WHERE business_id = ${businessId}
      AND caller_number = ${callerNumber}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `) as Call[];
}

// ===========================================================================
// MESSAGE HELPERS
// ===========================================================================

/** Get recent messages for a business. */
export async function getRecentMessages(
  businessId: string,
  limit = 50,
): Promise<Message[]> {
  return (await sql()`
    SELECT * FROM messages
    WHERE business_id = ${businessId}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `) as Message[];
}

/** Get conversation history with a specific number. */
export async function getMessagesByNumber(
  businessId: string,
  fromNumber: string,
  limit = 20,
): Promise<Message[]> {
  return (await sql()`
    SELECT * FROM messages
    WHERE business_id = ${businessId}
      AND from_number = ${fromNumber}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `) as Message[];
}

// ===========================================================================
// SYSTEM PROMPT HELPERS
// ===========================================================================

/** Get the active system prompt for a business and vertical. */
export async function getActiveSystemPrompt(
  businessId: string,
  vertical: BusinessVertical,
): Promise<SystemPrompt | null> {
  const rows = await sql()`
    SELECT * FROM system_prompts
    WHERE business_id = ${businessId}
      AND vertical = ${vertical}
      AND active = true
    ORDER BY updated_at DESC
    LIMIT 1
  `;
  return (rows[0] as SystemPrompt) ?? null;
}

/** Get the default system prompt for a vertical (business_id IS NULL). */
export async function getDefaultSystemPrompt(
  vertical: BusinessVertical,
): Promise<SystemPrompt | null> {
  const rows = await sql()`
    SELECT * FROM system_prompts
    WHERE business_id IS NULL
      AND vertical = ${vertical}
      AND active = true
    ORDER BY updated_at DESC
    LIMIT 1
  `;
  return (rows[0] as SystemPrompt) ?? null;
}
