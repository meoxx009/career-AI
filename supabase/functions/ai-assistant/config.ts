/**
 * Server Configuration Module for CareerAI Supabase Edge Functions.
 *
 * Contract:
 * - GEMINI_API_KEY: Secret key from Google AI Studio. Never expose to client bundles.
 * - GEMINI_MODEL: Model identifier. Default: 'gemini-2.0-flash'.
 * - GEMINI_ENABLED: Feature flag boolean. Default: false.
 * - AI_ALLOWED_ORIGINS: Comma-separated list of allowed origins.
 * - AI_TIMEOUT_MS: Server timeout in milliseconds. Default: 8000 ms.
 * - AI_MAX_OUTPUT_TOKENS: Max tokens generated. Default: 1024 tokens.
 * - AI_USER_REQUESTS_PER_MINUTE: Application rate limit per user per minute. Default: 10.
 * - AI_USER_REQUESTS_PER_DAY: Application rate limit per user per day. Default: 50.
 * - AI_PROJECT_REQUESTS_PER_DAY: Project-wide daily ceiling. Default: 1000.
 *
 * NOTE: Quota settings are application-level limits to protect user budgets,
 * not claims about Google upstream API quotas.
 */

export interface ServerConfig {
  apiKey: string | null;
  geminiModel: string;
  geminiEnabled: boolean;
  allowedOrigins: string[];
  timeoutMs: number;
  maxOutputTokens: number;
  userRequestsPerMinute: number;
  userRequestsPerDay: number;
  projectRequestsPerDay: number;
}

export function loadServerConfig(): ServerConfig {
  const apiKey = Deno.env.get("GEMINI_API_KEY") || null;
  const geminiModel = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";
  const geminiEnabled = Deno.env.get("GEMINI_ENABLED") === "true";

  const rawOrigins = Deno.env.get("AI_ALLOWED_ORIGINS") || "http://localhost:5173,https://career-ai-trevors.vercel.app";
  const allowedOrigins = rawOrigins.split(",").map((o) => o.trim()).filter(Boolean);

  const timeoutMs = parseInt(Deno.env.get("AI_TIMEOUT_MS") || "20000", 10) || 20000;
  const maxOutputTokens = parseInt(Deno.env.get("AI_MAX_OUTPUT_TOKENS") || "1024", 10) || 1024;
  const userRequestsPerMinute = parseInt(Deno.env.get("AI_USER_REQUESTS_PER_MINUTE") || "10", 10) || 10;
  const userRequestsPerDay = parseInt(Deno.env.get("AI_USER_REQUESTS_PER_DAY") || "50", 10) || 50;
  const projectRequestsPerDay = parseInt(Deno.env.get("AI_PROJECT_REQUESTS_PER_DAY") || "1000", 10) || 1000;

  return {
    apiKey,
    geminiModel,
    geminiEnabled,
    allowedOrigins,
    timeoutMs,
    maxOutputTokens,
    userRequestsPerMinute,
    userRequestsPerDay,
    projectRequestsPerDay,
  };
}

export function getCorsHeaders(origin: string | null, allowedOrigins: string[]): Record<string, string> {
  const effectiveOrigin = origin && allowedOrigins.includes(origin) ? origin : (allowedOrigins[0] || "*");
  return {
    "Access-Control-Allow-Origin": effectiveOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}
