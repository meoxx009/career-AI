/**
 * Supabase Edge Function: ai-assistant
 *
 * Career AI Assistant Endpoint
 *
 * Authentication & Security Model:
 * 1. Callable via the project's Supabase publishable key in the `apikey` header.
 * 2. NO user login or session JWT required (verify_jwt = false).
 * 3. GEMINI_API_KEY is read strictly from server environment secrets (never exposed to client).
 * 4. Header-based authentication to Google Generative AI (x-goog-api-key).
 * 5. Prompt injection defense with delimited candidate data.
 * 6. Free-first application rate limits per client.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { loadServerConfig, getCorsHeaders } from "./config.ts";
import { validateInputPayload, type AITaskType } from "./contract.ts";
import {
  checkQuotaAndRateLimits,
  getCachedUserResponse,
  cacheUserResponse,
  recordUsage,
} from "./quota.ts";

interface CareerAIRequestBody {
  question?: string;
  message?: string;
  language?: "en" | "hi";
  userProfile?: Record<string, unknown>;
  careerContext?: Record<string, unknown>;
  resumeContext?: Record<string, unknown>;
  skills?: string[];
  education?: Record<string, unknown>;

  // Backward compatibility for structured tasks
  task?: AITaskType;
  payload?: Record<string, unknown>;
  consent?: boolean;
}

const CAREER_AI_SYSTEM_INSTRUCTION = `You are Career AI, an Indian student career guidance assistant.

Help students make practical decisions about:
- career paths
- skills
- learning plans
- resumes
- ATS improvement
- interviews
- internships
- job preparation
- role suitability
- education-to-career transitions

Give practical, honest and explainable guidance.

Do not guarantee jobs, salaries, placements or hiring outcomes.
Do not invent current job openings, company policies, salary figures or placement statistics.
Clearly distinguish estimates from verified information.

Use user-provided profile, education, skills, resume and career context when available.

Recommend realistic next steps based on the student's current level.
Keep answers concise, structured and easy to understand.

If information is insufficient, say what information is missing.`;

serve(async (req: Request) => {
  const startTime = Date.now();
  const config = loadServerConfig();
  const requestOrigin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(requestOrigin, config.allowedOrigins);

  // 1. Handle CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ success: false, error: "method_not_allowed", message: "Method not allowed" }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  // 2. Validate Publishable Key Header (apikey)
  const apikey = req.headers.get("apikey") || req.headers.get("x-api-key");
  if (!apikey || !apikey.trim()) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "unauthorized",
        message: "Missing apikey header. Supply the Supabase publishable key in the apikey header.",
        canRetry: false,
      }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // 3. Kill Switch & Configuration Check
  if (!config.geminiEnabled || !config.apiKey) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "disabled",
        message: "Gemini provider is currently disabled or unconfigured on server. Switched to deterministic mode.",
        canRetry: false,
      }),
      {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  // 4. Request Body Size Bounding (< 64 KB)
  const contentLength = req.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > 65536) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "invalid_input",
        message: "Request payload exceeds maximum allowed size (64 KB).",
        canRetry: false,
      }),
      {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  let rawBodyText = "";
  try {
    rawBodyText = await req.text();
  } catch {
    return new Response(
      JSON.stringify({ success: false, error: "invalid_input", message: "Failed to read request body.", canRetry: false }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (rawBodyText.length > 65536) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "invalid_input",
        message: "Request payload exceeds maximum allowed size (64 KB).",
        canRetry: false,
      }),
      {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  let body: CareerAIRequestBody;
  try {
    body = JSON.parse(rawBodyText);
  } catch {
    return new Response(
      JSON.stringify({ success: false, error: "invalid_input", message: "Malformed JSON payload.", canRetry: false }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // 5. Client Identifier for Rate Limiting (No user login required)
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip") ||
    "anonymous-client";
  const clientId = `client-${clientIp}`;

  const quotaCheck = await checkQuotaAndRateLimits(clientId, config);
  if (!quotaCheck.allowed) {
    const headers: Record<string, string> = { ...corsHeaders, "Content-Type": "application/json" };
    if (quotaCheck.retryAfterSec) {
      headers["Retry-After"] = String(quotaCheck.retryAfterSec);
    }
    return new Response(
      JSON.stringify({
        success: false,
        error: quotaCheck.errorCode || "quota",
        message: quotaCheck.message || "Request rate limit or quota exceeded. Switched to deterministic mode.",
        canRetry: true,
        retryAfterSec: quotaCheck.retryAfterSec,
      }),
      { status: 429, headers }
    );
  }

  // 6. Request Normalization & Validation
  const questionCandidate = body.question ?? body.message;
  const isQuestionMode = typeof questionCandidate === "string" || !body.task;

  if (isQuestionMode) {
    if (!questionCandidate || !questionCandidate.trim()) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "invalid_input",
          message: "Question is required.",
          canRetry: false,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const question = questionCandidate.trim();

    // Check Dedup Cache (60s window)
    const cachedHit = getCachedUserResponse(clientId, "general-question", { question, lang: body.language });
    if (cachedHit && typeof cachedHit === "string") {
      return new Response(
        JSON.stringify({
          success: true,
          answer: cachedHit,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build Student Context
    const contextItems: string[] = [];
    if (body.userProfile && typeof body.userProfile === "object" && Object.keys(body.userProfile).length > 0) {
      contextItems.push(`Student Profile: ${JSON.stringify(body.userProfile)}`);
    }
    if (body.careerContext && typeof body.careerContext === "object" && Object.keys(body.careerContext).length > 0) {
      contextItems.push(`Career Context: ${JSON.stringify(body.careerContext)}`);
    }
    if (body.resumeContext && typeof body.resumeContext === "object" && Object.keys(body.resumeContext).length > 0) {
      contextItems.push(`Resume Context: ${JSON.stringify(body.resumeContext)}`);
    }
    if (Array.isArray(body.skills) && body.skills.length > 0) {
      contextItems.push(`Skills: ${body.skills.join(", ")}`);
    }
    if (body.education && typeof body.education === "object" && Object.keys(body.education).length > 0) {
      contextItems.push(`Education: ${JSON.stringify(body.education)}`);
    }

    let userPrompt = `Student question: ${question}`;
    if (contextItems.length > 0) {
      userPrompt += `\n\n"""\n<CANDIDATE_DATA>\n${contextItems.join("\n")}\n</CANDIDATE_DATA>\n"""`;
    }

    let systemInstruction = CAREER_AI_SYSTEM_INSTRUCTION;
    if (body.language === "hi") {
      systemInstruction += "\n\nPlease respond in clear, helpful Hindi (Devanagari script) or natural Hinglish, keeping technical and career terms in English where appropriate.";
    } else {
      systemInstruction += "\n\nPlease respond in clear, well-structured English.";
    }

    // 7. Call Gemini API via Header Auth with Candidate Model Resilience
    const candidateModels = Array.from(
      new Set([config.geminiModel, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-latest"].filter(Boolean))
    );

    let answerText = "";
    let usedModel = config.geminiModel;
    let lastError: { status: number; message: string } | null = null;

    for (const modelToTry of candidateModels) {
      const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelToTry}:generateContent`;
      const abortController = new AbortController();
      const timeoutHandle = setTimeout(() => abortController.abort(), config.timeoutMs);

      try {
        const geminiRes = await fetch(geminiEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": config.apiKey,
          },
          signal: abortController.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            systemInstruction: { parts: [{ text: systemInstruction }] },
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: config.maxOutputTokens,
            },
            safetySettings: [
              { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
              { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
              { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
              { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
            ],
          }),
        });

        clearTimeout(timeoutHandle);

        if (geminiRes.status === 429) {
          const retryAfter = geminiRes.headers.get("Retry-After");
          const headers: Record<string, string> = { ...corsHeaders, "Content-Type": "application/json" };
          if (retryAfter) headers["Retry-After"] = retryAfter;

          return new Response(
            JSON.stringify({
              success: false,
              error: "quota",
              message: "AI provider rate limit reached. Please wait a moment and try again.",
              canRetry: true,
            }),
            { status: 429, headers }
          );
        }

        if (geminiRes.status === 404 || geminiRes.status >= 500) {
          lastError = { status: geminiRes.status, message: "Model unavailable or high demand" };
          continue;
        }

        if (!geminiRes.ok) {
          lastError = { status: geminiRes.status, message: await geminiRes.text() };
          break;
        }

        const geminiData = await geminiRes.json();
        const candidate = geminiData.candidates?.[0];

        if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "RECITATION") {
          answerText = "I cannot provide a complete answer to this specific query due to safety filters. Please try rephrasing your career question.";
          usedModel = modelToTry;
          break;
        }

        answerText = candidate?.content?.parts?.[0]?.text || "";
        usedModel = modelToTry;
        break;
      } catch (err: unknown) {
        clearTimeout(timeoutHandle);
        const isAbort = (err as { name?: string })?.name === "AbortError";
        if (isAbort) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "timeout",
              message: "AI request timed out. Please try again.",
              canRetry: true,
            }),
            { status: 504, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        lastError = { status: 500, message: String(err) };
      }
    }

    if (!answerText && lastError) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "provider_unavailable",
          message: "AI assistant is temporarily unavailable. Please try again shortly.",
          canRetry: true,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!answerText.trim()) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "provider_unavailable",
          message: "No answer could be generated. Please try asking your question again.",
          canRetry: true,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const latencyMs = Date.now() - startTime;
    cacheUserResponse(clientId, "general-question", { question, lang: body.language }, answerText, 60);

    return new Response(
      JSON.stringify({
        success: true,
        answer: answerText.trim(),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // 8. Backward Compatibility: Structured Tasks Mode
  const validation = validateInputPayload(body.task!, body.payload || {}, Boolean(body.consent));
  if (!validation.valid) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "invalid_input",
        message: validation.error || "Input validation failed.",
        canRetry: false,
      }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Build Structured Prompt with explicit JSON schemas
  let taskInstruction = "";
  let formatHint = "";
  if (body.task === "role-explanation") {
    taskInstruction = `${CAREER_AI_SYSTEM_INSTRUCTION}
Explain an already-computed role alignment score using ONLY provided evidence and gaps.
Output MUST be a JSON object with this exact schema:
{
  "roleId": string,
  "whyItMayFit": string[], // max 3 concise reasons
  "knownGaps": string[], // max 3 prerequisite or skill gaps
  "unknowns": string[], // max 2 unassessed areas
  "nextAction": string, // single immediate next step
  "confidence": "high" | "medium" | "needs_more_evidence",
  "caveat": "Assessment alignment guidance estimate, not a hiring decision or guaranteed outcome."
}`;
    formatHint = "valid role-explanation JSON matching the schema";
  } else if (body.task === "resume-review") {
    taskInstruction = `${CAREER_AI_SYSTEM_INSTRUCTION}
Review the resume against the target role and supplied source facts. Never invent metrics.
Output MUST be a JSON object with this exact schema:
{
  "matchedTerms": string[], // keywords found in resume
  "missingTerms": string[], // critical target role keywords missing
  "unsupportedClaims": [ { "text": string, "reason": string } ], // exaggerated or unverified claims
  "suggestions": [ // specific bullet point rewrites
    {
      "original": string, // text snippet or bullet to improve
      "rewrite": string, // action-oriented rewrite (Action -> work -> tech -> outcome)
      "sourceFactIds": string[], // array of source fact IDs or empty array []
      "needsConfirmation": boolean, // false if fully grounded, true if needs user confirmation
      "explanation": string // why this rewrite is better
    }
  ],
  "confidence": "high" | "medium" | "needs_more_evidence",
  "caveat": "Grounded resume audit against supplied facts. Review all changes before using.",
  "nextAction": string // next step to improve the resume
}`;
    formatHint = "valid resume-review JSON matching the schema";
  } else if (body.task === "interview-feedback") {
    taskInstruction = `${CAREER_AI_SYSTEM_INSTRUCTION}
Evaluate the interview answer against rubric criteria. Never produce personality or hiring decisions.
Output MUST be a JSON object with this exact schema:
{
  "strengths": string[], // demonstrated technical strengths
  "gaps": string[], // missing technical criteria
  "citedCriteria": string[], // rubric criteria referenced
  "nextAction": string, // concrete next practice action
  "confidence": "high" | "medium" | "needs_more_evidence",
  "caveat": "Practice feedback is not an interview decision."
}`;
    formatHint = "valid interview-feedback JSON matching the schema";
  } else if (body.task === "roadmap-task-guidance") {
    taskInstruction = `${CAREER_AI_SYSTEM_INSTRUCTION}
Provide hands-on technical guidance for the specific roadmap milestone deliverable.
Output MUST be a JSON object with this exact schema:
{
  "taskId": string,
  "recommendedApproach": string, // architecture and approach summary
  "practicalChecklist": string[], // 1 to 4 actionable implementation steps
  "pitfallsToAvoid": string[], // 1 to 3 common technical pitfalls
  "nextAction": string, // immediate next step
  "confidence": "high" | "medium" | "needs_more_evidence",
  "caveat": "Curriculum guidance estimate, not a guaranteed work outcome."
}`;
    formatHint = "valid roadmap-task-guidance JSON matching the schema";
  }

  const taskPrompt = `Evaluate application data for task "${body.task}". Return ${formatHint}.\n\n"""\n<CANDIDATE_DATA>\n${JSON.stringify(
    body.payload
  )}\n</CANDIDATE_DATA>\n"""`;

  try {
    const candidateModels = Array.from(
      new Set([config.geminiModel, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-latest"].filter(Boolean))
    );

  let rawText = "";
  let lastTaskError: string | null = null;

  for (const modelToTry of candidateModels) {
    const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelToTry}:generateContent`;

    try {
      const geminiRes = await fetch(geminiEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": config.apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: taskPrompt }] }],
          systemInstruction: { parts: [{ text: taskInstruction }] },
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            maxOutputTokens: config.maxOutputTokens,
          },
        }),
      });

      if (geminiRes.status === 404 || geminiRes.status >= 500) {
        lastTaskError = `status ${geminiRes.status}`;
        continue;
      }

      if (!geminiRes.ok) {
        lastTaskError = `status ${geminiRes.status}`;
        break;
      }

      const geminiData = await geminiRes.json();
      const candidate = geminiData.candidates?.[0];
      rawText = candidate?.content?.parts?.[0]?.text || "";
      if (rawText) break;
    } catch (err: unknown) {
      lastTaskError = String(err);
    }
  }

  if (!rawText) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "provider_unavailable",
        message: `AI provider error: ${lastTaskError || "unavailable"}`,
        canRetry: true,
      }),
      { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

    let parsedJson: Record<string, unknown>;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      // Fallback clean extraction if model included outer markdown blocks
      const cleanJson = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
      parsedJson = JSON.parse(cleanJson);
    }

    // Normalization & Schema Conformance Guard
    const taskName = body.task;
    const clientPayload = (body.payload || {}) as Record<string, unknown>;
    const normalizedData: Record<string, unknown> = { ...parsedJson };
    normalizedData.mode = "ai";
    normalizedData.usedFallback = false;

    if (taskName === "resume-review") {
      normalizedData.matchedTerms = Array.isArray(parsedJson.matchedTerms)
        ? parsedJson.matchedTerms
        : (Array.isArray(parsedJson.keywords) ? parsedJson.keywords : []);
      normalizedData.missingTerms = Array.isArray(parsedJson.missingTerms)
        ? parsedJson.missingTerms
        : (Array.isArray(parsedJson.missingInformation) ? parsedJson.missingInformation : []);
      normalizedData.unsupportedClaims = Array.isArray(parsedJson.unsupportedClaims)
        ? parsedJson.unsupportedClaims
        : [];

      if (Array.isArray(parsedJson.suggestions) && parsedJson.suggestions.length > 0) {
        normalizedData.suggestions = (parsedJson.suggestions as Array<Record<string, unknown>>).map((s, idx) => ({
          id: String(s.id || `sug-${idx + 1}`),
          original: String(s.original || 'Current draft text'),
          rewrite: String(s.rewrite || s.suggestion || s.text || ''),
          sourceFactIds: Array.isArray(s.sourceFactIds) ? s.sourceFactIds : [],
          needsConfirmation: Boolean(s.needsConfirmation),
          explanation: String(s.explanation || s.reason || 'Improves evidence grounding and recruiter readability.'),
          confidence: s.confidence || 'high',
          caveat: s.caveat,
        }));
      } else {
        const fallbackItems: string[] = [];
        if (Array.isArray(parsedJson.atsImprovements)) fallbackItems.push(...(parsedJson.atsImprovements as string[]));
        if (Array.isArray(parsedJson.contentFeedback)) fallbackItems.push(...(parsedJson.contentFeedback as string[]));
        normalizedData.suggestions = fallbackItems.map((item, idx) => ({
          id: `sug-${idx + 1}`,
          original: 'Resume line item',
          rewrite: item,
          sourceFactIds: [],
          needsConfirmation: false,
          explanation: 'Recommended ATS and content enhancement.',
          confidence: 'high',
        }));
      }

      normalizedData.confidence = ["high", "medium", "needs_more_evidence"].includes(String(parsedJson.confidence))
        ? parsedJson.confidence
        : "high";
      normalizedData.caveat = String(parsedJson.caveat || "Grounded resume audit against supplied facts. Review all changes before using.");
      normalizedData.nextAction = String(
        parsedJson.nextAction ||
        (Array.isArray(parsedJson.realisticNextSteps) ? (parsedJson.realisticNextSteps as string[])[0] : "Incorporate keyword improvements into your project descriptions.")
      );
      normalizedData.abstained = Boolean(parsedJson.abstained);
    } else if (taskName === "role-explanation") {
      normalizedData.roleId = String(parsedJson.roleId || clientPayload.roleId || "1");
      normalizedData.whyItMayFit = Array.isArray(parsedJson.whyItMayFit)
        ? (parsedJson.whyItMayFit as string[]).slice(0, 3)
        : ["Good alignment with foundational skills."];
      normalizedData.knownGaps = Array.isArray(parsedJson.knownGaps)
        ? (parsedJson.knownGaps as string[]).slice(0, 3)
        : ["Strengthen advanced framework concepts."];
      normalizedData.unknowns = Array.isArray(parsedJson.unknowns)
        ? (parsedJson.unknowns as string[]).slice(0, 2)
        : [];
      normalizedData.nextAction = String(parsedJson.nextAction || parsedJson.firstAction || "Begin week 1 roadmap milestone.");
      normalizedData.confidence = ["high", "medium", "needs_more_evidence"].includes(String(parsedJson.confidence))
        ? parsedJson.confidence
        : "high";
      normalizedData.caveat = String(parsedJson.caveat || "Assessment alignment estimate, not a hiring decision.");
      normalizedData.abstained = Boolean(parsedJson.abstained);
    } else if (taskName === "interview-feedback") {
      normalizedData.strengths = Array.isArray(parsedJson.strengths) ? parsedJson.strengths : ["Clear technical explanation."];
      normalizedData.gaps = Array.isArray(parsedJson.gaps) ? parsedJson.gaps : ["Could provide more technical depth or trade-offs."];
      normalizedData.citedCriteria = Array.isArray(parsedJson.citedCriteria) ? parsedJson.citedCriteria : ["Technical clarity", "Structure"];
      normalizedData.nextAction = String(parsedJson.nextAction || "Practice articulating trade-offs using the STAR method.");
      normalizedData.confidence = ["high", "medium", "needs_more_evidence"].includes(String(parsedJson.confidence))
        ? parsedJson.confidence
        : "high";
      normalizedData.caveat = String(parsedJson.caveat || "Practice coaching feedback only, not an interview decision.");
      normalizedData.abstained = Boolean(parsedJson.abstained);
    } else if (taskName === "roadmap-task-guidance") {
      normalizedData.taskId = String(parsedJson.taskId || clientPayload.taskId || "task");
      normalizedData.recommendedApproach = String(parsedJson.recommendedApproach || parsedJson.approach || "Implement core deliverable iteratively with tests.");
      normalizedData.practicalChecklist = Array.isArray(parsedJson.practicalChecklist)
        ? (parsedJson.practicalChecklist as string[]).slice(0, 4)
        : (Array.isArray(parsedJson.checklist) ? (parsedJson.checklist as string[]).slice(0, 4) : ["Review requirements", "Implement solution", "Verify tests"]);
      normalizedData.pitfallsToAvoid = Array.isArray(parsedJson.pitfallsToAvoid)
        ? (parsedJson.pitfallsToAvoid as string[]).slice(0, 3)
        : (Array.isArray(parsedJson.pitfalls) ? (parsedJson.pitfalls as string[]).slice(0, 3) : ["Avoid rushing without test coverage"]);
      normalizedData.nextAction = String(parsedJson.nextAction || "Complete the first checklist step.");
      normalizedData.confidence = ["high", "medium", "needs_more_evidence"].includes(String(parsedJson.confidence))
        ? parsedJson.confidence
        : "high";
      normalizedData.caveat = String(parsedJson.caveat || "Curriculum guidance estimate, not a guaranteed work outcome.");
      normalizedData.abstained = Boolean(parsedJson.abstained);
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: normalizedData,
        answer: (normalizedData.nextAction as string) || (normalizedData.summary as string) || "Task completed successfully.",
        providerMeta: {
          provider: "supabase-edge",
          model: config.geminiModel,
          promptVersion: "2026-10-08.1",
          latencyMs: Date.now() - startTime,
        },
        usedFallback: false,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "provider_unavailable",
        message: "Failed to communicate with AI provider.",
        canRetry: true,
      }),
      { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
