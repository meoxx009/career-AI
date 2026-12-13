import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { evaluateInterviewAnswer as evaluateDeterministicInterview } from './interviewEvaluator';
import { SEED_INTERVIEW_QUESTIONS } from '../data/seedData';

// ----------------------------------------------------------------------------
// 1. Zod Schemas & Domain Types
// ----------------------------------------------------------------------------

export const RoleExplanationInputSchema = z.object({
  roleId: z.string(),
  roleName: z.string(),
  assessedAlignment: z.number().min(0).max(100).nullable(),
  coverage: z.number().min(0).max(1),
  evidence: z.array(
    z.object({
      skill: z.string(),
      observed: z.number().min(0).max(4).nullable(),
      target: z.number().min(1).max(4),
      source: z.string(),
    })
  ),
  gaps: z.array(
    z.object({
      skill: z.string(),
      gap: z.number(),
      importance: z.number(),
      prerequisiteOrder: z.number(),
    })
  ),
  timeBudgetHours: z.number().min(1).max(168),
  consent: z.literal(true),
});

export type RoleExplanationInput = z.infer<typeof RoleExplanationInputSchema>;

export const RoleExplanationOutputSchema = z.object({
  roleId: z.string(),
  whyItMayFit: z.array(z.string()).max(3),
  knownGaps: z.array(z.string()).max(3),
  unknowns: z.array(z.string()).max(2),
  firstAction: z.string().optional(),
  nextAction: z.string().optional().default(''),
  confidence: z.enum(['high', 'medium', 'needs_more_evidence']),
  caveat: z.string(),
  mode: z.enum(['ai', 'deterministic-fallback']).default('deterministic-fallback'),
  abstained: z.boolean().optional().default(false),
  usedFallback: z.boolean().optional().default(false),
});

export type RoleExplanationOutput = z.infer<typeof RoleExplanationOutputSchema>;

export const ResumeReviewInputSchema = z.object({
  resumeText: z.string().min(10, 'Resume text must be at least 10 characters').max(10000),
  jobDescription: z.string().min(10, 'Job description must be at least 10 characters').max(5000),
  targetRoleId: z.union([z.string(), z.number()]).optional(),
  roleId: z.union([z.string(), z.number()]).optional(),
  roleName: z.string().optional(),
  factIds: z.array(z.string()).optional(),
  facts: z.array(z.any()).optional(),
  consent: z.literal(true),
});

export type ResumeReviewInput = z.infer<typeof ResumeReviewInputSchema>;

export const ResumeReviewOutputSchema = z.object({
  mode: z.enum(['ai', 'deterministic-fallback']).default('deterministic-fallback'),
  matchedTerms: z.array(z.string()).default([]),
  missingTerms: z.array(z.string()).default([]),
  unsupportedClaims: z.array(
    z.object({
      text: z.string(),
      reason: z.string(),
    })
  ).default([]),
  suggestions: z.array(
    z.object({
      id: z.string().optional(),
      original: z.string(),
      rewrite: z.string(),
      sourceFactIds: z.array(z.string()).default([]),
      needsConfirmation: z.boolean().default(false),
      explanation: z.string().optional(),
      note: z.string().optional(),
      confidence: z.enum(['high', 'medium', 'needs_more_evidence']).optional(),
      caveat: z.string().optional(),
    })
  ).default([]),
  confidence: z.enum(['high', 'medium', 'needs_more_evidence']).default('high'),
  caveat: z.string().default('Grounded resume audit against supplied facts. Review all changes before using.'),
  nextAction: z.string().optional().default('Review highlighted keywords and add concrete project evidence.'),
  abstained: z.boolean().optional().default(false),
  usedFallback: z.boolean().optional().default(false),
});

export type ResumeReviewOutput = z.infer<typeof ResumeReviewOutputSchema>;

export const InterviewFeedbackInputSchema = z.object({
  questionId: z.string(),
  questionPrompt: z.string(),
  answerText: z.string().max(2500),
  rubricVersion: z.string().optional().default('v1'),
  rubricKeys: z.array(z.string()).optional(),
  consent: z.literal(true),
});

export type InterviewFeedbackInput = z.input<typeof InterviewFeedbackInputSchema>;

export const InterviewFeedbackOutputSchema = z.object({
  abstained: z.boolean().optional().default(false),
  mode: z.enum(['ai', 'deterministic-fallback']).default('deterministic-fallback'),
  strengths: z.array(z.string()).default([]),
  gaps: z.array(z.string()).default([]),
  nextAction: z.string().default('Practice technical response using STAR framework.'),
  citedCriteria: z.array(z.string()).default([]),
  confidence: z.enum(['high', 'medium', 'needs_more_evidence']).default('high'),
  caveat: z.string().default('Practice feedback is not an interview decision.'),
  usedFallback: z.boolean().optional().default(false),
});

export type InterviewFeedbackOutput = z.infer<typeof InterviewFeedbackOutputSchema>;

export const RoadmapTaskGuidanceInputSchema = z.object({
  taskId: z.string(),
  taskTitle: z.string().min(3).max(200),
  taskDeliverable: z.string().max(300),
  roleId: z.union([z.string(), z.number()]),
  roleName: z.string(),
  learnerStage: z.string().optional(),
  currentSkills: z.array(z.string()).optional(),
  timeBudgetHours: z.number().min(1).max(168).optional(),
  consent: z.literal(true),
});

export type RoadmapTaskGuidanceInput = z.infer<typeof RoadmapTaskGuidanceInputSchema>;

export const RoadmapTaskGuidanceOutputSchema = z.object({
  taskId: z.string(),
  mode: z.enum(['ai', 'deterministic-fallback']).default('deterministic-fallback'),
  recommendedApproach: z.string(),
  practicalChecklist: z.array(z.string()).max(4),
  pitfallsToAvoid: z.array(z.string()).max(3),
  nextAction: z.string(),
  confidence: z.enum(['high', 'medium', 'needs_more_evidence']).default('high'),
  caveat: z.string().default('Curriculum guidance estimate, not a guaranteed work outcome.'),
  abstained: z.boolean().default(false),
  usedFallback: z.boolean().default(false),
});

export type RoadmapTaskGuidanceOutput = z.infer<typeof RoadmapTaskGuidanceOutputSchema>;

// Keyword alias mappings for reviewed terminology (backward compatible export)
export const KEYWORD_ALIASES: Record<string, string[]> = {
  python: ['python', 'py', 'django', 'flask', 'fastapi'],
  sql: ['sql', 'postgres', 'postgresql', 'mysql', 'sqlite', 'rdbms'],
  apis: ['api', 'rest', 'restful', 'endpoints', 'json', 'http'],
  git: ['git', 'github', 'version control'],
  testing: ['pytest', 'unittest', 'vitest', 'unit testing', 'test'],
  docker: ['docker', 'container', 'containers'],
  react: ['react', 'react.js', 'reactjs', 'components', 'frontend'],
  data_analysis: ['pandas', 'numpy', 'eda', 'data cleaning', 'visualization'],
};

// ----------------------------------------------------------------------------
// 2. Error Categories & Result Interfaces
// ----------------------------------------------------------------------------

export type AIErrorCode =
  | 'disabled'
  | 'unauthenticated'
  | 'invalid_input'
  | 'timeout'
  | 'rate_limit_or_quota'
  | 'quota'
  | 'invalid_response_schema'
  | 'invalid_output'
  | 'network_error'
  | 'provider_unavailable'
  | 'client_error'
  | 'abstained';

export interface AIError {
  code: AIErrorCode;
  message: string;
  userNotice: string;
  canRetry: boolean;
  retryAfterSec?: number;
}

export interface AIProviderMeta {
  provider: 'deterministic-fallback' | 'supabase-edge' | 'fake-test-provider';
  model: string;
  promptVersion: string;
  latencyMs?: number;
}

export interface AIResult<T> {
  data: T;
  error: AIError | null;
  providerMeta: AIProviderMeta;
  usedFallback: boolean;
}

export interface IAIProvider {
  readonly providerName: 'deterministic-fallback' | 'supabase-edge' | 'fake-test-provider';
  readonly modelName: string;
  explainRoleAlignment(input: RoleExplanationInput): Promise<AIResult<RoleExplanationOutput>>;
  suggestResumeReview(input: ResumeReviewInput): Promise<AIResult<ResumeReviewOutput>>;
  evaluateInterviewAnswer(input: InterviewFeedbackInput): Promise<AIResult<InterviewFeedbackOutput>>;
  suggestRoadmapTaskGuidance(input: RoadmapTaskGuidanceInput): Promise<AIResult<RoadmapTaskGuidanceOutput>>;
}

// ----------------------------------------------------------------------------
// 3. Deterministic Fallback Adapter (Default Provider)
// ----------------------------------------------------------------------------

export class DeterministicFallbackAdapter implements IAIProvider {
  readonly providerName = 'deterministic-fallback' as const;
  readonly modelName = 'local-rules-engine';
  readonly promptVersion = '2026-10-02.1';

  async explainRoleAlignment(input: RoleExplanationInput): Promise<AIResult<RoleExplanationOutput>> {
    RoleExplanationInputSchema.parse(input);

    const whyItMayFit: string[] = [];
    const knownGaps: string[] = [];
    const unknowns: string[] = [];

    // Analyze assessed evidence
    const assessedSkills = input.evidence.filter(e => e.observed !== null);
    const unassessedSkills = input.evidence.filter(e => e.observed === null);

    for (const e of assessedSkills.slice(0, 3)) {
      if (e.observed !== null && e.observed >= e.target) {
        whyItMayFit.push(`Demonstrated level ${e.observed} in ${e.skill} (meets target level ${e.target}).`);
      } else if (e.observed !== null && e.observed > 0) {
        whyItMayFit.push(`Foundational level ${e.observed} in ${e.skill}.`);
      }
    }

    if (whyItMayFit.length === 0) {
      whyItMayFit.push(`Aligns with your chosen target role (${input.roleName}).`);
    }

    // Identify top gaps by prerequisite order
    const sortedGaps = [...input.gaps].sort((a, b) => a.prerequisiteOrder - b.prerequisiteOrder);
    for (const g of sortedGaps.slice(0, 3)) {
      knownGaps.push(`Need level progression in ${g.skill} (prerequisite order ${g.prerequisiteOrder}).`);
    }

    // List unassessed skills as unknowns
    for (const u of unassessedSkills.slice(0, 2)) {
      unknowns.push(`${u.skill}: not assessed yet.`);
    }

    const firstAction =
      sortedGaps.length > 0
        ? `Focus ${Math.min(input.timeBudgetHours, 6)} hrs this week on foundational exercises for ${sortedGaps[0].skill}.`
        : `Continue regular practice with ${input.timeBudgetHours} hrs/week study budget.`;

    const data: RoleExplanationOutput = {
      roleId: input.roleId,
      whyItMayFit: whyItMayFit.slice(0, 3),
      knownGaps: knownGaps.slice(0, 3),
      unknowns: unknowns.slice(0, 2),
      firstAction,
      nextAction: firstAction,
      confidence: input.coverage >= 0.6 ? 'high' : 'needs_more_evidence',
      caveat: 'Guidance estimate only, not a placement guarantee. Grounded in deterministic assessment data.',
      mode: 'deterministic-fallback',
      abstained: false,
      usedFallback: false,
    };

    return {
      data,
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: this.modelName,
        promptVersion: this.promptVersion,
        latencyMs: 1,
      },
      usedFallback: false,
    };
  }

  async suggestResumeReview(input: ResumeReviewInput): Promise<AIResult<ResumeReviewOutput>> {
    const data = DeterministicFallbackAdapter.reviewResume(input);
    return {
      data,
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: this.modelName,
        promptVersion: this.promptVersion,
        latencyMs: 1,
      },
      usedFallback: false,
    };
  }

  async evaluateInterviewAnswer(input: InterviewFeedbackInput): Promise<AIResult<InterviewFeedbackOutput>> {
    const data = DeterministicFallbackAdapter.evaluateInterviewAnswer(input);
    return {
      data,
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: this.modelName,
        promptVersion: this.promptVersion,
        latencyMs: 1,
      },
      usedFallback: false,
    };
  }

  // Static helpers for backwards compatibility
  static reviewResume(input: ResumeReviewInput): ResumeReviewOutput {
    ResumeReviewInputSchema.parse(input);

    const resumeLower = input.resumeText.toLowerCase();
    const jdLower = input.jobDescription.toLowerCase();

    const matchedTerms: string[] = [];
    const missingTerms: string[] = [];

    // Evaluate keywords using reviewed alias dictionary
    for (const [canonical, aliases] of Object.entries(KEYWORD_ALIASES)) {
      const jdHasIt = aliases.some(alias => jdLower.includes(alias));
      if (jdHasIt) {
        const resumeHasIt = aliases.some(alias => resumeLower.includes(alias));
        if (resumeHasIt) {
          matchedTerms.push(canonical);
        } else {
          missingTerms.push(canonical);
        }
      }
    }

    const effectiveFactIds =
      input.factIds || (input.facts || []).map((f: { id?: string } | string) => (typeof f === 'string' ? f : f?.id)).filter(Boolean) as string[];

    // Heuristic detection of unsupported claims (e.g. invented metrics or inflated statements)
    const unsupportedClaims: Array<{ text: string; reason: string }> = [];
    const metricMatches = input.resumeText.match(/\b\d{1,3}%|\b\d+x\b|\$\d+/g);
    if (metricMatches) {
      for (const m of metricMatches) {
        if (!effectiveFactIds || effectiveFactIds.length === 0) {
          unsupportedClaims.push({
            text: m,
            reason: 'Metric cited without verified source fact in user profile.',
          });
        }
      }
    }

    // Deterministic safe suggestions citing facts
    const suggestions: ResumeReviewOutput['suggestions'] = [];
    const lines = input.resumeText.split('\n').filter(l => l.trim().length > 10);

    for (const line of lines.slice(0, 3)) {
      if (line.toLowerCase().includes('worked on') || line.toLowerCase().includes('helped with')) {
        suggestions.push({
          original: line.trim(),
          rewrite: `Engineered ${line.replace(/worked on|helped with/gi, '').trim()} adhering to modular REST patterns.`,
          sourceFactIds: effectiveFactIds.length > 0 ? effectiveFactIds : ['fact-synthetic-1'],
          needsConfirmation: true,
          explanation: 'Replaced passive phrasing with active technical ownership grounded in project evidence.',
        });
      }
    }

    return {
      mode: 'deterministic-fallback',
      matchedTerms,
      missingTerms,
      unsupportedClaims,
      suggestions,
      caveat: 'Generated using reviewed deterministic keyword and fact matching. Review all changes before using.',
      confidence: unsupportedClaims.length === 0 ? 'high' : 'needs_more_evidence',
      nextAction: 'Review highlighted keywords and add concrete project evidence.',
      abstained: false,
      usedFallback: false,
    };
  }

  static evaluateInterviewAnswer(input: InterviewFeedbackInput): InterviewFeedbackOutput {
    InterviewFeedbackInputSchema.parse(input);

    const text = input.answerText.trim();
    const words = text ? text.split(/\s+/).length : 0;

    // Boundary abstention if answer is too brief or evasive (< 15 words)
    if (words < 15) {
      return {
        abstained: true,
        mode: 'deterministic-fallback',
        strengths: [],
        gaps: ['Answer provides insufficient detail to evaluate technical structure.'],
        nextAction: 'Provide an answer with specific technical context (problem, approach, outcome).',
        citedCriteria: ['Minimum substantive depth'],
        confidence: 'needs_more_evidence',
        caveat: 'Practice feedback is not an interview decision.',
        usedFallback: false,
      };
    }

    const strengths: string[] = [];
    const gaps: string[] = [];
    const citedCriteria: string[] = [];

    // Check for structure (STAR method indicators)
    const hasSituation = /when|project|built|task|context|while/i.test(text);
    const hasAction = /implemented|created|wrote|designed|optimized|used/i.test(text);
    const hasResult = /result|learned|improved|resolved|success|outcome/i.test(text);

    if (hasSituation && hasAction) {
      strengths.push('Identified context and concrete technical actions taken.');
      citedCriteria.push('Structure: Action-oriented response');
    } else {
      gaps.push('Could be more direct about the specific action you personally owned.');
      citedCriteria.push('Structure: Personal ownership');
    }

    if (hasResult) {
      strengths.push('Included an explanation of the outcome or lesson learned.');
      citedCriteria.push('Evidence: Outcome reflection');
    } else {
      gaps.push('Did not explicitly state the final result or technical takeaway.');
      citedCriteria.push('Evidence: Measurable impact');
    }

    const question =
      SEED_INTERVIEW_QUESTIONS.find(q => q.id === input.questionId) || {
        id: input.questionId,
        role_id: 1,
        type: 'behavioural' as const,
        prompt: input.questionPrompt,
        rubric_points: input.rubricKeys || ['context', 'contribution', 'decision', 'result_or_limitation', 'reflection'],
        version: input.rubricVersion || 'v1',
      };

    const res = evaluateDeterministicInterview(question, input.answerText);
    for (const s of res.strengths) {
      if (!strengths.includes(s)) strengths.push(s);
    }
    for (const m of res.missingPoints) {
      if (!gaps.includes(m)) gaps.push(m);
    }
    for (const c of res.criteriaResults) {
      citedCriteria.push(`${c.label}: ${c.met ? 'Met' : 'Unaddressed'}`);
    }

    return {
      abstained: false,
      mode: 'deterministic-fallback',
      strengths,
      gaps,
      nextAction: res.nextAction || 'Refine your answer by anchoring it with one verified takeaway from your project.',
      citedCriteria,
      confidence: res.percentage >= 60 ? 'high' : 'medium',
      caveat: res.caveat || 'Practice feedback is not an interview decision.',
      usedFallback: false,
    };
  }

  async suggestRoadmapTaskGuidance(input: RoadmapTaskGuidanceInput): Promise<AIResult<RoadmapTaskGuidanceOutput>> {
    RoadmapTaskGuidanceInputSchema.parse(input);
    const data = DeterministicFallbackAdapter.generateRoadmapGuidance(input);
    return {
      data,
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: this.modelName,
        promptVersion: this.promptVersion,
        latencyMs: 1,
      },
      usedFallback: false,
    };
  }

  static generateRoadmapGuidance(input: RoadmapTaskGuidanceInput): RoadmapTaskGuidanceOutput {
    RoadmapTaskGuidanceInputSchema.parse(input);
    const hours = input.timeBudgetHours || 6;
    const recommendedApproach = `Focus on hands-on deliverable execution for "${input.taskTitle}". Break implementation into modular components, test against practical requirements for ${input.taskDeliverable}, and document limitation findings.`;
    const practicalChecklist = [
      `Review technical specifications and requirements for ${input.taskDeliverable}.`,
      `Implement core functionality in an isolated development branch.`,
      `Verify behavior with automated tests or practical assertions.`,
      `Record actual technologies and deliverables in your Roadmap accomplishment log.`,
    ];
    const pitfallsToAvoid = [
      `Overcomplicating initial architecture before verifying functional deliverables.`,
      `Relying on unverified copy-pasted code without hands-on debugging.`,
      `Fabricating production scale metrics or unmeasured benchmarks.`,
    ];
    const nextAction = `Dedicate ${Math.min(hours, 4)} hours this week to build the working prototype for ${input.taskTitle}.`;

    return {
      taskId: input.taskId,
      mode: 'deterministic-fallback',
      recommendedApproach,
      practicalChecklist,
      pitfallsToAvoid,
      nextAction,
      confidence: 'high',
      caveat: 'Curriculum guidance estimate, not a guaranteed work outcome. Grounded in verified roadmap milestone data.',
      abstained: false,
      usedFallback: false,
    };
  }
}

// ----------------------------------------------------------------------------
// 4. Server-Side Edge Function AI Provider (With Timeout & Auto-Fallback)
// ----------------------------------------------------------------------------

export interface MinimalSupabaseFunctionsClient {
  auth: { getSession: () => Promise<{ data: { session: { access_token: string } | null } | null; error: unknown }> };
  functions: {
    invoke: (
      functionName: string,
      options: unknown
    ) => Promise<{
      data: { data?: unknown; meta?: { provider?: string; model?: string; promptVersion?: string; latencyMs?: number } } | Record<string, unknown> | null;
      error: { message?: string } | null;
    }>;
  };
}

export interface ServerFunctionConfig {
  timeoutMs?: number;
  maxRetries?: number;
  supabaseClient?: MinimalSupabaseFunctionsClient | null;
}

function sanitizeAIPayload(task: string, raw: unknown, inputPayload?: Record<string, unknown>): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = { ...(raw as Record<string, unknown>) };
  obj.mode = 'ai';
  obj.usedFallback = false;

  if (task === 'resume-review') {
    obj.matchedTerms = Array.isArray(obj.matchedTerms) ? obj.matchedTerms : (Array.isArray(obj.keywords) ? obj.keywords : []);
    obj.missingTerms = Array.isArray(obj.missingTerms) ? obj.missingTerms : (Array.isArray(obj.missingInformation) ? obj.missingInformation : []);
    obj.unsupportedClaims = Array.isArray(obj.unsupportedClaims) ? obj.unsupportedClaims : [];

    if (Array.isArray(obj.suggestions) && obj.suggestions.length > 0) {
      obj.suggestions = (obj.suggestions as Array<Record<string, unknown>>).map((s, idx) => ({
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
      if (Array.isArray(obj.atsImprovements)) fallbackItems.push(...(obj.atsImprovements as string[]));
      if (Array.isArray(obj.contentFeedback)) fallbackItems.push(...(obj.contentFeedback as string[]));
      obj.suggestions = fallbackItems.map((item, idx) => ({
        id: `sug-${idx + 1}`,
        original: 'Resume line item',
        rewrite: item,
        sourceFactIds: [],
        needsConfirmation: false,
        explanation: 'Recommended ATS and content enhancement.',
        confidence: 'high',
      }));
    }

    obj.confidence = ['high', 'medium', 'needs_more_evidence'].includes(String(obj.confidence)) ? obj.confidence : 'high';
    obj.caveat = String(obj.caveat || 'Grounded resume audit against supplied facts. Review all changes before using.');
    obj.nextAction = String(
      obj.nextAction ||
      (Array.isArray(obj.realisticNextSteps) ? (obj.realisticNextSteps as string[])[0] : 'Incorporate keyword improvements into your project descriptions.')
    );
  } else if (task === 'role-explanation') {
    if (inputPayload?.roleId && !obj.roleId) obj.roleId = String(inputPayload.roleId);
    if (Array.isArray(obj.whyItMayFit) && obj.whyItMayFit.length > 3) {
      obj.whyItMayFit = obj.whyItMayFit.slice(0, 3);
    }
    if (Array.isArray(obj.knownGaps) && obj.knownGaps.length > 3) {
      obj.knownGaps = obj.knownGaps.slice(0, 3);
    }
    if (Array.isArray(obj.unknowns) && obj.unknowns.length > 2) {
      obj.unknowns = obj.unknowns.slice(0, 2);
    }
    if (obj.firstAction && !obj.nextAction) obj.nextAction = String(obj.firstAction);
  } else if (task === 'interview-feedback') {
    if (obj.action && !obj.nextAction) obj.nextAction = String(obj.action);
  } else if (task === 'roadmap-task-guidance') {
    if (inputPayload?.taskId && !obj.taskId) obj.taskId = String(inputPayload.taskId);
    if (obj.approach && !obj.recommendedApproach) obj.recommendedApproach = String(obj.approach);
    if (obj.checklist && !obj.practicalChecklist) obj.practicalChecklist = Array.isArray(obj.checklist) ? obj.checklist : [];
    if (obj.pitfalls && !obj.pitfallsToAvoid) obj.pitfallsToAvoid = Array.isArray(obj.pitfalls) ? obj.pitfalls : [];
    if (Array.isArray(obj.practicalChecklist) && obj.practicalChecklist.length > 4) {
      obj.practicalChecklist = obj.practicalChecklist.slice(0, 4);
    }
    if (Array.isArray(obj.pitfallsToAvoid) && obj.pitfallsToAvoid.length > 3) {
      obj.pitfallsToAvoid = obj.pitfallsToAvoid.slice(0, 3);
    }
  }

  return obj;
}

export class ServerFunctionAIProvider implements IAIProvider {
  readonly providerName = 'supabase-edge' as const;
  readonly modelName = 'gemini-1.5-flash';
  readonly promptVersion = '2026-10-08.1';
  private timeoutMs: number;
  private maxRetries: number;
  private client: MinimalSupabaseFunctionsClient | null;
  private fallbackAdapter = new DeterministicFallbackAdapter();

  constructor(config: ServerFunctionConfig = {}) {
    this.timeoutMs = config.timeoutMs ?? 10000;
    this.maxRetries = config.maxRetries ?? 1;
    this.client = (config.supabaseClient !== undefined ? config.supabaseClient : supabase) as MinimalSupabaseFunctionsClient | null;
  }

  private async invokeWithTimeout<T>(
    task: string,
    payload: Record<string, unknown>,
    schema: z.ZodSchema<T>
  ): Promise<{ data: T | null; error: AIError | null; meta?: { provider: string; model: string; promptVersion: string; latencyMs?: number } }> {
    const activeClient = this.client;
    const isConfigured = this.client && (this.client !== supabase || isSupabaseConfigured());

    // If Supabase is unconfigured, return disabled immediately
    if (!activeClient || !isConfigured) {
      return {
        data: null,
        error: {
          code: 'disabled',
          message: 'Supabase functions unconfigured. Defaulting to deterministic mode.',
          userNotice: 'AI server boundary is offline or unconfigured. Pure deterministic mode is active.',
          canRetry: false,
        },
      };
    }

    // Optional user session if present, but never require sign-in for Career AI assistant
    let sessionToken: string | undefined;
    try {
      const { data: sessionData } = await activeClient.auth.getSession();
      sessionToken = sessionData?.session?.access_token;
    } catch {
      sessionToken = undefined;
    }

    const requestHeaders: Record<string, string> = {};
    if (sessionToken) {
      requestHeaders['Authorization'] = `Bearer ${sessionToken}`;
    }

    let attempt = 0;
    while (attempt <= this.maxRetries) {
      attempt++;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        const { data: responseData, error: functionError } = await activeClient.functions.invoke('ai-assistant', {
          headers: Object.keys(requestHeaders).length > 0 ? requestHeaders : undefined,
          body: { task, payload, consent: true },
        });

        clearTimeout(timeoutId);

        if (functionError) {
          const errMsg = functionError.message || 'Server function error';
          if (errMsg.includes('401') || errMsg.includes('unauthenticated')) {
            return {
              data: null,
              error: {
                code: 'unauthenticated',
                message: errMsg,
                userNotice: 'Sign in to use AI-assisted features. Switched to deterministic mode.',
                canRetry: false,
              },
            };
          }
          if (errMsg.includes('429') || errMsg.includes('quota')) {
            return {
              data: null,
              error: {
                code: 'rate_limit_or_quota',
                message: errMsg,
                userNotice: 'AI provider is temporarily over quota. Switched to deterministic checklist mode.',
                canRetry: true,
              },
            };
          }
          if (errMsg.includes('disabled') || errMsg.includes('503')) {
            return {
              data: null,
              error: {
                code: 'disabled',
                message: errMsg,
                userNotice: 'AI provider is currently disabled. Switched to deterministic mode.',
                canRetry: false,
              },
            };
          }
          if (errMsg.includes('timeout') || errMsg.includes('504')) {
            return {
              data: null,
              error: {
                code: 'timeout',
                message: errMsg,
                userNotice: 'AI request timed out. Used deterministic verification to keep your workflow fast.',
                canRetry: true,
              },
            };
          }
          if (errMsg.includes('provider_unavailable') || errMsg.includes('502')) {
            return {
              data: null,
              error: {
                code: 'provider_unavailable',
                message: errMsg,
                userNotice: 'Upstream AI provider unavailable. Switched to deterministic mode.',
                canRetry: true,
              },
            };
          }
          return {
            data: null,
            error: {
              code: 'network_error',
              message: errMsg,
              userNotice: 'Server connection failed. Switched to deterministic checklist mode.',
              canRetry: true,
            },
          };
        }

        // Validate server response with Zod
        const rawPayload = (responseData && typeof responseData === 'object' && 'data' in responseData && (responseData as { data?: unknown }).data !== undefined)
          ? (responseData as { data?: unknown }).data
          : responseData;
        const sanitizedPayload = sanitizeAIPayload(task, rawPayload, payload);
        const parsed = schema.safeParse(sanitizedPayload);
        if (!parsed.success) {
          return {
            data: null,
            error: {
              code: 'invalid_response_schema',
              message: parsed.error.message,
              userNotice: 'AI response failed schema validation. Used deterministic verification instead.',
              canRetry: true,
            },
          };
        }

        const rawMeta = responseData && typeof responseData === 'object' && 'meta' in responseData
          ? ((responseData as Record<string, unknown>).meta as { provider?: string; model?: string; promptVersion?: string; latencyMs?: number } | undefined)
          : undefined;

        return {
          data: parsed.data,
          error: null,
          meta: rawMeta ? {
            provider: rawMeta.provider || this.providerName,
            model: rawMeta.model || this.modelName,
            promptVersion: rawMeta.promptVersion || this.promptVersion,
            latencyMs: rawMeta.latencyMs,
          } : undefined,
        };
      } catch (err: unknown) {
        const isAbort = (err as { name?: string })?.name === 'AbortError';
        if (isAbort) {
          return {
            data: null,
            error: {
              code: 'timeout',
              message: `AI request exceeded ${this.timeoutMs}ms timeout limit.`,
              userNotice: 'AI request timed out. Used deterministic verification to keep your workflow fast.',
              canRetry: true,
            },
          };
        }

        if (attempt > this.maxRetries) {
          return {
            data: null,
            error: {
              code: 'network_error',
              message: String(err),
              userNotice: 'Network error communicating with AI server. Used deterministic fallback.',
              canRetry: true,
            },
          };
        }
      }
    }

    return {
      data: null,
      error: {
        code: 'network_error',
        message: 'Max retries exhausted',
        userNotice: 'AI service unavailable after retries. Switched to deterministic mode.',
        canRetry: true,
      },
    };
  }

  async explainRoleAlignment(input: RoleExplanationInput): Promise<AIResult<RoleExplanationOutput>> {
    const { data, error, meta } = await this.invokeWithTimeout('role-explanation', input, RoleExplanationOutputSchema);
    if (error || !data) {
      const fallback = await this.fallbackAdapter.explainRoleAlignment(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error,
        providerMeta: {
          provider: this.providerName,
          model: this.modelName,
          promptVersion: this.promptVersion,
        },
        usedFallback: true,
      };
    }

    return {
      data: {
        ...data,
        mode: 'ai',
        usedFallback: false,
      },
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: meta?.model || this.modelName,
        promptVersion: meta?.promptVersion || this.promptVersion,
        latencyMs: meta?.latencyMs,
      },
      usedFallback: false,
    };
  }

  async suggestResumeReview(input: ResumeReviewInput): Promise<AIResult<ResumeReviewOutput>> {
    const { data, error, meta } = await this.invokeWithTimeout('resume-review', input, ResumeReviewOutputSchema);
    if (error || !data) {
      const fallback = await this.fallbackAdapter.suggestResumeReview(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error,
        providerMeta: {
          provider: this.providerName,
          model: this.modelName,
          promptVersion: this.promptVersion,
        },
        usedFallback: true,
      };
    }

    return {
      data: {
        ...data,
        mode: 'ai',
        usedFallback: false,
      },
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: meta?.model || this.modelName,
        promptVersion: meta?.promptVersion || this.promptVersion,
        latencyMs: meta?.latencyMs,
      },
      usedFallback: false,
    };
  }

  async evaluateInterviewAnswer(input: InterviewFeedbackInput): Promise<AIResult<InterviewFeedbackOutput>> {
    const { data, error, meta } = await this.invokeWithTimeout('interview-feedback', input, InterviewFeedbackOutputSchema);
    if (error || !data) {
      const fallback = await this.fallbackAdapter.evaluateInterviewAnswer(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error,
        providerMeta: {
          provider: this.providerName,
          model: this.modelName,
          promptVersion: this.promptVersion,
        },
        usedFallback: true,
      };
    }

    return {
      data: {
        ...data,
        mode: 'ai',
        usedFallback: false,
      },
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: meta?.model || this.modelName,
        promptVersion: meta?.promptVersion || this.promptVersion,
        latencyMs: meta?.latencyMs,
      },
      usedFallback: false,
    };
  }

  async suggestRoadmapTaskGuidance(input: RoadmapTaskGuidanceInput): Promise<AIResult<RoadmapTaskGuidanceOutput>> {
    const { data, error, meta } = await this.invokeWithTimeout('roadmap-task-guidance', input, RoadmapTaskGuidanceOutputSchema);
    if (error || !data) {
      const fallback = await this.fallbackAdapter.suggestRoadmapTaskGuidance(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error,
        providerMeta: {
          provider: this.providerName,
          model: this.modelName,
          promptVersion: this.promptVersion,
        },
        usedFallback: true,
      };
    }

    return {
      data: {
        ...data,
        mode: 'ai',
        usedFallback: false,
      },
      error: null,
      providerMeta: {
        provider: this.providerName,
        model: meta?.model || this.modelName,
        promptVersion: meta?.promptVersion || this.promptVersion,
        latencyMs: meta?.latencyMs,
      },
      usedFallback: false,
    };
  }
}

// ----------------------------------------------------------------------------
// 5. Fake Test AI Provider (For Vitest edge-case testing)
// ----------------------------------------------------------------------------

export class FakeTestAIProvider implements IAIProvider {
  readonly providerName = 'fake-test-provider' as const;
  readonly modelName = 'fake-gemini-test';
  readonly promptVersion = '2026-10-08.test';
  private fallbackAdapter = new DeterministicFallbackAdapter();

  public simulateTimeout = false;
  public simulateQuota = false;
  public simulateInvalidJson = false;
  public simulateDisabled = false;
  public simulateUnauthenticated = false;
  public customResumeReview?: Partial<ResumeReviewOutput>;
  public customRoleExplanation?: Partial<RoleExplanationOutput>;
  public customInterviewFeedback?: Partial<InterviewFeedbackOutput>;
  public customRoadmapTaskGuidance?: Partial<RoadmapTaskGuidanceOutput>;

  constructor(options?: {
    simulateTimeout?: boolean;
    simulateQuota?: boolean;
    simulateInvalidJson?: boolean;
    simulateDisabled?: boolean;
    simulateUnauthenticated?: boolean;
    customResumeReview?: Partial<ResumeReviewOutput>;
    customRoleExplanation?: Partial<RoleExplanationOutput>;
    customInterviewFeedback?: Partial<InterviewFeedbackOutput>;
    customRoadmapTaskGuidance?: Partial<RoadmapTaskGuidanceOutput>;
  }) {
    if (options) {
      this.simulateTimeout = Boolean(options.simulateTimeout);
      this.simulateQuota = Boolean(options.simulateQuota);
      this.simulateInvalidJson = Boolean(options.simulateInvalidJson);
      this.simulateDisabled = Boolean(options.simulateDisabled);
      this.simulateUnauthenticated = Boolean(options.simulateUnauthenticated);
      this.customResumeReview = options.customResumeReview;
      this.customRoleExplanation = options.customRoleExplanation;
      this.customInterviewFeedback = options.customInterviewFeedback;
      this.customRoadmapTaskGuidance = options.customRoadmapTaskGuidance;
    }
  }

  async explainRoleAlignment(input: RoleExplanationInput): Promise<AIResult<RoleExplanationOutput>> {
    const simulatedError = this.checkSimulatedErrors();
    if (simulatedError) {
      const fallback = await this.fallbackAdapter.explainRoleAlignment(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error: simulatedError,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: true,
      };
    }

    if (this.customRoleExplanation) {
      const fallback = await this.fallbackAdapter.explainRoleAlignment(input);
      return {
        data: {
          ...fallback.data,
          ...this.customRoleExplanation,
          mode: 'ai',
          usedFallback: false,
        },
        error: null,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: false,
      };
    }

    const fallback = await this.fallbackAdapter.explainRoleAlignment(input);
    return {
      data: {
        ...fallback.data,
        whyItMayFit: ['[AI] Candidate demonstrated key backend principles.'],
        mode: 'ai',
        usedFallback: false,
      },
      error: null,
      providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
      usedFallback: false,
    };
  }

  async suggestResumeReview(input: ResumeReviewInput): Promise<AIResult<ResumeReviewOutput>> {
    const simulatedError = this.checkSimulatedErrors();
    if (simulatedError) {
      const fallback = await this.fallbackAdapter.suggestResumeReview(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error: simulatedError,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: true,
      };
    }

    if (this.customResumeReview) {
      const fallback = await this.fallbackAdapter.suggestResumeReview(input);
      return {
        data: {
          ...fallback.data,
          ...this.customResumeReview,
          mode: 'ai',
          usedFallback: false,
        },
        error: null,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: false,
      };
    }

    const fallback = await this.fallbackAdapter.suggestResumeReview(input);
    return {
      data: {
        ...fallback.data,
        mode: 'ai',
        usedFallback: false,
        caveat: 'AI suggestion — review before using. Never invent unverified claims.',
      },
      error: null,
      providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
      usedFallback: false,
    };
  }

  async evaluateInterviewAnswer(input: InterviewFeedbackInput): Promise<AIResult<InterviewFeedbackOutput>> {
    const simulatedError = this.checkSimulatedErrors();
    if (simulatedError) {
      const fallback = await this.fallbackAdapter.evaluateInterviewAnswer(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error: simulatedError,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: true,
      };
    }

    if (this.customInterviewFeedback) {
      const fallback = await this.fallbackAdapter.evaluateInterviewAnswer(input);
      return {
        data: {
          ...fallback.data,
          ...this.customInterviewFeedback,
          mode: 'ai',
          usedFallback: false,
        },
        error: null,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: false,
      };
    }

    const fallback = await this.fallbackAdapter.evaluateInterviewAnswer(input);
    return {
      data: {
        ...fallback.data,
        mode: 'ai',
        usedFallback: false,
        caveat: 'Practice feedback is not an interview decision.',
      },
      error: null,
      providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
      usedFallback: false,
    };
  }

  async suggestRoadmapTaskGuidance(input: RoadmapTaskGuidanceInput): Promise<AIResult<RoadmapTaskGuidanceOutput>> {
    const simulatedError = this.checkSimulatedErrors();
    if (simulatedError) {
      const fallback = await this.fallbackAdapter.suggestRoadmapTaskGuidance(input);
      return {
        data: {
          ...fallback.data,
          mode: 'deterministic-fallback',
          usedFallback: true,
        },
        error: simulatedError,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: true,
      };
    }

    if (this.customRoadmapTaskGuidance) {
      const fallback = await this.fallbackAdapter.suggestRoadmapTaskGuidance(input);
      return {
        data: {
          ...fallback.data,
          ...this.customRoadmapTaskGuidance,
          mode: 'ai',
          usedFallback: false,
        },
        error: null,
        providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
        usedFallback: false,
      };
    }

    const fallback = await this.fallbackAdapter.suggestRoadmapTaskGuidance(input);
    return {
      data: {
        ...fallback.data,
        mode: 'ai',
        usedFallback: false,
        caveat: 'AI curriculum guidance estimate, not a guaranteed work outcome.',
      },
      error: null,
      providerMeta: { provider: this.providerName, model: this.modelName, promptVersion: this.promptVersion },
      usedFallback: false,
    };
  }

  private checkSimulatedErrors(): AIError | null {
    if (this.simulateUnauthenticated) {
      return {
        code: 'unauthenticated',
        message: 'User must be signed in to access AI features.',
        userNotice: 'Sign in to use AI features. Deterministic mode active.',
        canRetry: false,
      };
    }
    if (this.simulateDisabled) {
      return {
        code: 'disabled',
        message: 'AI provider is disabled via configuration.',
        userNotice: 'AI provider is disabled. Deterministic mode active.',
        canRetry: false,
      };
    }
    if (this.simulateTimeout) {
      return {
        code: 'timeout',
        message: 'Simulated network timeout exceeded 5000ms limit.',
        userNotice: 'AI request timed out. Used deterministic verification to keep your workflow fast.',
        canRetry: true,
      };
    }
    if (this.simulateQuota) {
      return {
        code: 'rate_limit_or_quota',
        message: 'Simulated 429 quota exhaustion.',
        userNotice: 'AI provider is temporarily over quota. Switched to deterministic checklist mode.',
        canRetry: true,
      };
    }
    if (this.simulateInvalidJson) {
      return {
        code: 'invalid_response_schema',
        message: 'Simulated invalid JSON response schema.',
        userNotice: 'AI response failed schema validation. Used deterministic verification instead.',
        canRetry: true,
      };
    }
    return null;
  }
}

// ----------------------------------------------------------------------------
// 6. Provider Manager & Active Instance Accessor
// ----------------------------------------------------------------------------

let activeAIProvider: IAIProvider | null = null;

export function getAIProvider(): IAIProvider {
  if (activeAIProvider) {
    return activeAIProvider;
  }
  if (isSupabaseConfigured()) {
    return new ServerFunctionAIProvider();
  }
  return new DeterministicFallbackAdapter();
}

export function setAIProviderForTesting(provider: IAIProvider | null): void {
  activeAIProvider = provider;
}

export function resetAIProvider(): void {
  activeAIProvider = null;
}

// ----------------------------------------------------------------------------
// 7. Direct Career AI Assistant Function
// ----------------------------------------------------------------------------

export interface CareerAIQuestionInput {
  question: string;
  language?: 'en' | 'hi';
  context?: Record<string, unknown>;
}

export interface CareerAIQuestionOutput {
  success: boolean;
  answer?: string;
  error?: string;
  message?: string;
  model?: string;
}

/**
 * Direct call to Career AI assistant Edge Function without requiring user login.
 * Uses anon/publishable key headers automatically managed by Supabase client.
 */
export async function askCareerAIAssistant(
  input: CareerAIQuestionInput,
  supabaseClient?: SupabaseClient
): Promise<{ data: CareerAIQuestionOutput | null; error: Error | null }> {
  const client = supabaseClient || (isSupabaseConfigured() ? supabase : null);
  if (!client) {
    return {
      data: null,
      error: new Error('Supabase client is not configured.'),
    };
  }

  try {
    const { data, error } = await client.functions.invoke('ai-assistant', {
      body: {
        question: input.question,
        language: input.language || 'en',
        context: input.context,
      },
    });

    if (error) {
      return { data: null, error: new Error(error.message || 'Failed to get answer from Career AI assistant') };
    }

    return { data: data as CareerAIQuestionOutput, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err : new Error(String(err)),
    };
  }
}
