/**
 * Shared Deno-safe AI Task Contract for CareerAI.
 *
 * Pure TypeScript module with ZERO browser or React dependencies.
 * Safe for Deno Edge Functions, Node test runners, and browser Vite bundles.
 */

export type AITaskType =
  | 'role-explanation'
  | 'resume-review'
  | 'interview-feedback'
  | 'roadmap-task-guidance';

export type AIConfidenceLevel = 'high' | 'medium' | 'needs_more_evidence';

export type AIMode = 'ai' | 'deterministic-fallback';

export type AIErrorCode =
  | 'disabled'
  | 'unauthenticated'
  | 'invalid_input'
  | 'timeout'
  | 'quota'
  | 'provider_unavailable'
  | 'invalid_output'
  | 'abstained';

export interface AIError {
  code: AIErrorCode;
  message: string;
  userNotice: string;
  canRetry: boolean;
  retryAfterSec?: number;
}

export interface AIProviderMeta {
  provider: 'deterministic-fallback' | 'supabase-edge' | 'gemini-direct' | 'fake-test-provider';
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

// ----------------------------------------------------------------------------
// 1. Task: role-explanation
// ----------------------------------------------------------------------------

export interface RoleExplanationEvidence {
  skill: string;
  observed: number | null;
  target: number;
  source: string;
}

export interface RoleExplanationGap {
  skill: string;
  gap: number;
  importance: number;
  prerequisiteOrder: number;
}

export interface RoleExplanationInput {
  roleId: string;
  roleName: string;
  assessedAlignment: number | null;
  coverage: number;
  evidence: RoleExplanationEvidence[];
  gaps: RoleExplanationGap[];
  timeBudgetHours: number;
  consent: true;
}

export interface RoleExplanationOutput {
  roleId: string;
  whyItMayFit: string[];
  knownGaps: string[];
  unknowns: string[];
  firstAction?: string;
  nextAction: string;
  confidence: AIConfidenceLevel;
  caveat: string;
  mode: AIMode;
  abstained: boolean;
  usedFallback: boolean;
}

// ----------------------------------------------------------------------------
// 2. Task: resume-review
// ----------------------------------------------------------------------------

export interface ResumeReviewSuggestion {
  id?: string;
  original: string;
  rewrite: string;
  sourceFactIds: string[];
  needsConfirmation: boolean;
  explanation?: string;
  note?: string;
  confidence?: AIConfidenceLevel;
  caveat?: string;
}

export interface ResumeReviewInput {
  resumeText: string;
  jobDescription: string;
  targetRoleId?: string | number;
  roleId?: string | number;
  roleName?: string;
  factIds?: string[];
  facts?: Array<{ id: string; text?: string; claim?: string; source?: string; verified?: boolean }>;
  consent: true;
}

export interface ResumeReviewOutput {
  mode: AIMode;
  matchedTerms: string[];
  missingTerms: string[];
  unsupportedClaims: Array<{ text: string; reason: string }>;
  suggestions: ResumeReviewSuggestion[];
  confidence: AIConfidenceLevel;
  caveat: string;
  nextAction?: string;
  abstained: boolean;
  usedFallback: boolean;
}

// ----------------------------------------------------------------------------
// 3. Task: interview-feedback
// ----------------------------------------------------------------------------

export interface InterviewFeedbackInput {
  questionId: string;
  questionPrompt: string;
  answerText: string;
  rubricVersion?: string;
  rubricKeys?: string[];
  consent: true;
}

export interface InterviewFeedbackOutput {
  abstained: boolean;
  mode: AIMode;
  strengths: string[];
  gaps: string[];
  citedCriteria: string[];
  nextAction: string;
  confidence: AIConfidenceLevel;
  caveat: string;
  usedFallback: boolean;
}

// ----------------------------------------------------------------------------
// 4. Task: roadmap-task-guidance (New in Prompt 8)
// ----------------------------------------------------------------------------

export interface RoadmapTaskGuidanceInput {
  taskId: string;
  taskTitle: string;
  taskDeliverable: string;
  roleId: string | number;
  roleName: string;
  learnerStage?: string;
  currentSkills?: string[];
  timeBudgetHours?: number;
  consent: true;
}

export interface RoadmapTaskGuidanceOutput {
  taskId: string;
  mode: AIMode;
  recommendedApproach: string;
  practicalChecklist: string[];
  pitfallsToAvoid: string[];
  nextAction: string;
  confidence: AIConfidenceLevel;
  caveat: string;
  abstained: boolean;
  usedFallback: boolean;
}

// ----------------------------------------------------------------------------
// Validation Helpers (Deno, Node & Browser Safe)
// ----------------------------------------------------------------------------

export function validateInputPayload(
  task: string,
  payload: unknown,
  consent: unknown
): { valid: boolean; error?: string } {
  if (consent !== true) {
    return { valid: false, error: 'User consent is required before processing with external AI.' };
  }

  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Request payload must be a non-null object.' };
  }

  const p = payload as Record<string, unknown>;

  switch (task) {
    case 'role-explanation': {
      if (!p.roleId || typeof p.roleId !== 'string') {
        return { valid: false, error: 'roleId is required and must be a string.' };
      }
      if (!p.roleName || typeof p.roleName !== 'string') {
        return { valid: false, error: 'roleName is required and must be a string.' };
      }
      if (Array.isArray(p.evidence) && p.evidence.length > 25) {
        return { valid: false, error: 'evidence array cannot exceed 25 items.' };
      }
      if (Array.isArray(p.gaps) && p.gaps.length > 25) {
        return { valid: false, error: 'gaps array cannot exceed 25 items.' };
      }
      return { valid: true };
    }

    case 'resume-review': {
      if (typeof p.resumeText !== 'string' || p.resumeText.trim().length < 10) {
        return { valid: false, error: 'resumeText must be at least 10 characters.' };
      }
      if (p.resumeText.length > 10000) {
        return { valid: false, error: 'resumeText exceeds 10,000 character limit.' };
      }
      if (typeof p.jobDescription !== 'string' || p.jobDescription.trim().length < 10) {
        return { valid: false, error: 'jobDescription must be at least 10 characters.' };
      }
      if (p.jobDescription.length > 5000) {
        return { valid: false, error: 'jobDescription exceeds 5,000 character limit.' };
      }
      return { valid: true };
    }

    case 'interview-feedback': {
      if (typeof p.questionPrompt !== 'string' || p.questionPrompt.trim().length < 5) {
        return { valid: false, error: 'questionPrompt is required.' };
      }
      if (typeof p.answerText !== 'string') {
        return { valid: false, error: 'answerText must be a string.' };
      }
      if (p.answerText.length > 2500) {
        return { valid: false, error: 'answerText exceeds 2,500 character limit.' };
      }
      return { valid: true };
    }

    case 'roadmap-task-guidance': {
      if (!p.taskId || typeof p.taskId !== 'string') {
        return { valid: false, error: 'taskId is required and must be a string.' };
      }
      if (!p.taskTitle || typeof p.taskTitle !== 'string') {
        return { valid: false, error: 'taskTitle is required and must be a string.' };
      }
      return { valid: true };
    }

    default:
      return { valid: false, error: `Unsupported task: ${task}` };
  }
}
