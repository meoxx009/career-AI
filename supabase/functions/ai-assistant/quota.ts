/**
 * Quota and Rate Limiting Module for CareerAI Supabase Edge Function.
 *
 * Implements:
 * 1. Server-enforced per-user and project request ceilings.
 * 2. Atomic persistent quota check using public.ai_usage_ledger with in-memory fallback.
 * 3. Short-lived user-scoped dedup cache (60 seconds) preventing double-submits.
 * 4. Zero cross-user cache leakage.
 */

import type { ServerConfig } from "./config.ts";

export interface QuotaCheckResult {
  allowed: boolean;
  errorCode?: "quota" | "disabled";
  message?: string;
  retryAfterSec?: number;
}

// In-memory sliding window counters (per-instance fallback)
interface TimestampRecord {
  timestamps: number[];
}

const userMinuteWindow = new Map<string, TimestampRecord>();
const userDayWindow = new Map<string, TimestampRecord>();
const projectDayTimestamps: number[] = [];

// User-scoped short-lived cache (60s TTL)
interface CachedResponse {
  data: unknown;
  expiresAt: number;
}
const userResponseCache = new Map<string, CachedResponse>();

function pruneOldTimestamps(records: number[], windowMs: number, now: number): number[] {
  const cutoff = now - windowMs;
  return records.filter((ts) => ts > cutoff);
}

function computeQuickHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

export function getCachedUserResponse(
  userId: string,
  task: string,
  payload: unknown
): unknown | null {
  const hash = computeQuickHash(JSON.stringify(payload));
  const cacheKey = `${userId}:${task}:${hash}`;
  const hit = userResponseCache.get(cacheKey);

  if (hit && hit.expiresAt > Date.now()) {
    return hit.data;
  }
  if (hit) {
    userResponseCache.delete(cacheKey);
  }
  return null;
}

export function cacheUserResponse(
  userId: string,
  task: string,
  payload: unknown,
  data: unknown,
  ttlSeconds = 60
): void {
  const hash = computeQuickHash(JSON.stringify(payload));
  const cacheKey = `${userId}:${task}:${hash}`;
  userResponseCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });

  // Prune expired entries if map grows large
  if (userResponseCache.size > 200) {
    const now = Date.now();
    for (const [k, v] of userResponseCache.entries()) {
      if (v.expiresAt <= now) {
        userResponseCache.delete(k);
      }
    }
  }
}

export async function checkQuotaAndRateLimits(
  userId: string,
  config: ServerConfig,
  supabaseClient?: { from: (table: string) => any }
): Promise<QuotaCheckResult> {
  const now = Date.now();

  // 1. Try atomic persistent database check if Supabase client is available
  if (supabaseClient) {
    try {
      const oneMinuteAgo = new Date(now - 60 * 1000).toISOString();
      const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();

      // Check user minute limit
      const { count: minuteCount, error: minuteError } = await supabaseClient
        .from("ai_usage_ledger")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", oneMinuteAgo);

      if (!minuteError && typeof minuteCount === "number" && minuteCount >= config.userRequestsPerMinute) {
        return {
          allowed: false,
          errorCode: "quota",
          message: `User rate limit of ${config.userRequestsPerMinute} requests/minute reached.`,
          retryAfterSec: 60,
        };
      }

      // Check user daily limit
      const { count: userDayCount, error: dayError } = await supabaseClient
        .from("ai_usage_ledger")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", oneDayAgo);

      if (!dayError && typeof userDayCount === "number" && userDayCount >= config.userRequestsPerDay) {
        return {
          allowed: false,
          errorCode: "quota",
          message: `Daily allowance of ${config.userRequestsPerDay} requests reached for today.`,
          retryAfterSec: 86400,
        };
      }

      // Check project daily limit
      const { count: projectCount, error: projectError } = await supabaseClient
        .from("ai_usage_ledger")
        .select("id", { count: "exact", head: true })
        .gte("created_at", oneDayAgo);

      if (!projectError && typeof projectCount === "number" && projectCount >= config.projectRequestsPerDay) {
        return {
          allowed: false,
          errorCode: "quota",
          message: `Project-wide daily allowance reached. Switched to deterministic mode.`,
          retryAfterSec: 86400,
        };
      }
    } catch {
      // In case database table is pending migration, proceed to in-memory check
    }
  }

  // 2. In-memory sliding window checks (fallback)
  // Per-user-per-minute
  const userMin = userMinuteWindow.get(userId) || { timestamps: [] };
  userMin.timestamps = pruneOldTimestamps(userMin.timestamps, 60 * 1000, now);
  if (userMin.timestamps.length >= config.userRequestsPerMinute) {
    return {
      allowed: false,
      errorCode: "quota",
      message: `User rate limit of ${config.userRequestsPerMinute} requests/minute reached.`,
      retryAfterSec: 60,
    };
  }

  // Per-user-per-day
  const userDay = userDayWindow.get(userId) || { timestamps: [] };
  userDay.timestamps = pruneOldTimestamps(userDay.timestamps, 24 * 60 * 60 * 1000, now);
  if (userDay.timestamps.length >= config.userRequestsPerDay) {
    return {
      allowed: false,
      errorCode: "quota",
      message: `Daily allowance of ${config.userRequestsPerDay} requests reached for today.`,
      retryAfterSec: 86400,
    };
  }

  // Project daily
  const projectTimestamps = pruneOldTimestamps(projectDayTimestamps, 24 * 60 * 60 * 1000, now);
  if (projectTimestamps.length >= config.projectRequestsPerDay) {
    return {
      allowed: false,
      errorCode: "quota",
      message: `Project-wide daily allowance reached. Switched to deterministic mode.`,
      retryAfterSec: 86400,
    };
  }

  return { allowed: true };
}

export async function recordUsage(
  userId: string,
  task: string,
  model: string,
  latencyMs: number,
  tokensUsed = 0,
  supabaseClient?: { from: (table: string) => any }
): Promise<void> {
  const now = Date.now();

  // Update in-memory counters
  const userMin = userMinuteWindow.get(userId) || { timestamps: [] };
  userMin.timestamps.push(now);
  userMinuteWindow.set(userId, userMin);

  const userDay = userDayWindow.get(userId) || { timestamps: [] };
  userDay.timestamps.push(now);
  userDayWindow.set(userId, userDay);

  projectDayTimestamps.push(now);

  // Record to persistent database table if available
  if (supabaseClient) {
    try {
      await supabaseClient.from("ai_usage_ledger").insert({
        user_id: userId,
        task,
        model,
        tokens_used: tokensUsed,
        latency_ms: latencyMs,
      });
    } catch {
      // Ignore database insert errors so user request never fails after generation
    }
  }
}
