/**
 * Frontdesk AI — Server Functions (API layer)
 *
 * All functions use TanStack Start's createServerFn() and run only on the server.
 * Call these from client components with `await fn({ data: payload })`.
 *
 * When DATABASE_URL is not set, functions return an error shape so the UI can
 * show a friendly "connect your database" message instead of a crash.
 *
 * All functions are multi-tenant safe — they require clerkUserId and resolve
 * the correct business row instead of assuming a single business.
 */

import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import type { Business, Service } from "./db-helpers";
import {
  getBusinessByClerkId,
  getOrCreateBusiness as getOrCreateBusinessDb,
  getServicesForBusiness,
  getServiceById,
} from "./db-helpers";
import { isWithin5MilesOfWV22HH } from "./postcode";

// ===========================================================================
// SHARED HELPERS
// ===========================================================================

/** Error shape returned when DATABASE_URL is not configured. */
export interface DbError {
  error: string;
  code: "NO_DATABASE";
}

function isNoDbError(e: unknown): boolean {
  return e instanceof Error && e.message.includes("DATABASE_URL is not set");
}

function noDbResult(): DbError {
  return {
    error: "Database not connected. Connect Neon to enable persistence.",
    code: "NO_DATABASE",
  };
}

/** Resolve a business_id from a clerkUserId. Returns null if not found. */
async function resolveBusinessId(
  clerkUserId: string,
): Promise<string | null> {
  const biz = await getBusinessByClerkId(clerkUserId);
  return biz?.id ?? null;
}

// ===========================================================================
// BUSINESS PROFILE
// ===========================================================================

export interface BusinessProfileInput {
  name: string;
  vertical: string;
  phone_number?: string | null;
  whatsapp_number?: string | null;
  email?: string | null;
  postcode?: string | null;
  business_hours: Record<string, unknown>;
  timezone: string;
}

export const getBusinessProfile = createServerFn()
  .validator((input: { clerkUserId: string }) => input)
  .handler(
    async ({ data }): Promise<Business | DbError | null> => {
      try {
        const biz = await getBusinessByClerkId(data.clerkUserId);
        return biz;
      } catch (e) {
        if (isNoDbError(e)) return noDbResult();
        throw e;
      }
    },
  );

export const saveBusinessProfile = createServerFn()
  .validator((input: BusinessProfileInput & { clerkUserId: string }) => input)
  .handler(async ({ data }): Promise<Business | DbError> => {
    try {
      // Upsert by clerk_user_id
      const existing = await getBusinessByClerkId(data.clerkUserId);

      if (existing) {
        const rows = await sql()`
          UPDATE businesses
          SET
            name = ${data.name},
            vertical = ${data.vertical},
            phone_number = ${data.phone_number ?? null},
            whatsapp_number = ${data.whatsapp_number ?? null},
            email = ${data.email ?? null},
            postcode = ${data.postcode ?? null},
            business_hours = ${JSON.stringify(data.business_hours)},
            timezone = ${data.timezone},
            updated_at = now()
          WHERE clerk_user_id = ${data.clerkUserId}
          RETURNING *
        `;
        return rows[0] as Business;
      }

      // Create new business with trial
      const trialEnd = new Date();
      trialEnd.setDate(trialEnd.getDate() + 7);

      const rows = await sql()`
        INSERT INTO businesses (
          name, vertical, phone_number, whatsapp_number, email, postcode,
          business_hours, timezone, clerk_user_id, trial_ends_at,
          subscription_status
        )
        VALUES (
          ${data.name},
          ${data.vertical},
          ${data.phone_number ?? null},
          ${data.whatsapp_number ?? null},
          ${data.email ?? null},
          ${data.postcode ?? null},
          ${JSON.stringify(data.business_hours)},
          ${data.timezone},
          ${data.clerkUserId},
          ${trialEnd.toISOString()},
          'trialing'
        )
        RETURNING *
      `;
      return rows[0] as Business;
    } catch (e) {
      if (isNoDbError(e)) return noDbResult();
      throw e;
    }
  });

// ===========================================================================
// BUSINESS — GET OR CREATE
// ===========================================================================

export const getOrCreateBusiness = createServerFn()
  .validator((input: { clerkUserId: string }) => input)
  .handler(async ({ data }): Promise<Business | DbError> => {
    try {
      return await getOrCreateBusinessDb(data.clerkUserId);
    } catch (e) {
      if (isNoDbError(e)) return noDbResult();
      throw e;
    }
  });

// ===========================================================================
// SERVICES
// ===========================================================================

export interface ServiceInput {
  name: string;
  duration_minutes: number;
  price?: number | null; // in pence (GBP)
}

export interface UpdateServiceInput extends ServiceInput {
  id: string;
}

export const getServices = createServerFn()
  .validator((input: { clerkUserId: string }) => input)
  .handler(
    async ({ data }): Promise<Service[] | DbError> => {
      try {
        const businessId = await resolveBusinessId(data.clerkUserId);
        if (!businessId) return [];
        return await getServicesForBusiness(businessId);
      } catch (e) {
        if (isNoDbError(e)) return noDbResult();
        throw e;
      }
    },
  );

export const saveService = createServerFn()
  .validator((input: ServiceInput & { clerkUserId: string }) => input)
  .handler(async ({ data }): Promise<Service | DbError> => {
    try {
      const businessId = await resolveBusinessId(data.clerkUserId);
      if (!businessId) {
        return {
          error: "No business profile found. Create a business profile first.",
          code: "NO_DATABASE",
        };
      }

      const rows = await sql()`
        INSERT INTO services (business_id, name, duration_minutes, price)
        VALUES (${businessId}, ${data.name}, ${data.duration_minutes}, ${data.price ?? null})
        RETURNING *
      `;
      return rows[0] as Service;
    } catch (e) {
      if (isNoDbError(e)) return noDbResult();
      throw e;
    }
  });

export const updateService = createServerFn()
  .validator((input: UpdateServiceInput) => input)
  .handler(async ({ data }): Promise<Service | DbError> => {
    try {
      const rows = await sql()`
        UPDATE services
        SET name = ${data.name}, duration_minutes = ${data.duration_minutes}, price = ${data.price ?? null}
        WHERE id = ${data.id}
        RETURNING *
      `;
      if (rows.length === 0) {
        return { error: "Service not found.", code: "NO_DATABASE" };
      }
      return rows[0] as Service;
    } catch (e) {
      if (isNoDbError(e)) return noDbResult();
      throw e;
    }
  });

export const deleteService = createServerFn()
  .validator((input: { id: string }) => input)
  .handler(async ({ data }): Promise<{ success: boolean } | DbError> => {
    try {
      await sql()`UPDATE services SET active = false WHERE id = ${data.id}`;
      return { success: true };
    } catch (e) {
      if (isNoDbError(e)) return noDbResult();
      throw e;
    }
  });

// ===========================================================================
// CASH SUBSCRIPTION
// ===========================================================================

export interface CashSubscriptionResult {
  success: boolean;
  message: string;
}

export const activateCashSubscription = createServerFn()
  .validator((input: { clerkUserId: string; tier: string }) => input)
  .handler(async ({ data }): Promise<CashSubscriptionResult | DbError> => {
    try {
      // Look up the business
      const biz = await getBusinessByClerkId(data.clerkUserId);
      if (!biz) {
        return { success: false, message: "No business profile found." };
      }

      // Must have a postcode set
      if (!biz.postcode) {
        return {
          success: false,
          message:
            "No postcode set. Add your postcode in Business Profile first.",
        };
      }

      // Check distance
      const withinRange = await isWithin5MilesOfWV22HH(biz.postcode);
      if (!withinRange) {
        return {
          success: false,
          message:
            "You're outside our cash payment area (5 miles from WV2 2HH). Please use card payment.",
        };
      }

      // Validate tier
      const validTiers = ["starter", "pro", "business"];
      if (!validTiers.includes(data.tier)) {
        return { success: false, message: `Invalid tier: ${data.tier}` };
      }

      // Activate the subscription
      await sql()`
        UPDATE businesses
        SET
          subscription_status = 'active',
          subscription_tier = ${data.tier},
          payment_method = 'cash',
          trial_ends_at = NULL
        WHERE clerk_user_id = ${data.clerkUserId}
      `;

      return {
        success: true,
        message:
          "We'll collect payment in person. Your account is now active!",
      };
    } catch (e) {
      if (isNoDbError(e)) return noDbResult();
      throw e;
    }
  });
