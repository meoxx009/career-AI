import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  DeterministicFallbackAdapter,
  ServerFunctionAIProvider,
  FakeTestAIProvider,
  getAIProvider,
  setAIProviderForTesting,
  resetAIProvider,
  RoleExplanationInputSchema,
  RoleExplanationOutputSchema,
  ResumeReviewInputSchema,
  ResumeReviewOutputSchema,
  InterviewFeedbackInputSchema,
  InterviewFeedbackOutputSchema,
  RoadmapTaskGuidanceInputSchema,
  RoadmapTaskGuidanceOutputSchema,
  type RoadmapTaskGuidanceInput,
  type ResumeReviewInput,
  type InterviewFeedbackInput,
  type RoleExplanationInput,
  askCareerAIAssistant,
} from '../lib/ai-adapter';

describe('Prompt 8 — Gemini Server Integration & Shared Task Contract', () => {
  beforeEach(() => {
    resetAIProvider();
    vi.clearAllMocks();
  });

  afterEach(() => {
    resetAIProvider();
  });

  // ==========================================================================
  // 1. Shared Task Contract & Zod Validation (All 4 Tasks)
  // ==========================================================================
  describe('1. Shared Task Contract & Zod Validation', () => {
    it('validates RoadmapTaskGuidance input and output schemas', () => {
      const validPayload: RoadmapTaskGuidanceInput = {
        taskId: 't-backend-db-1',
        taskTitle: 'Database Indexing and Migration',
        taskDeliverable: 'Working migration script and index performance benchmark report',
        roleId: 1,
        roleName: 'Backend Developer',
        timeBudgetHours: 6,
        currentSkills: ['Python', 'SQL'],
        consent: true,
      };

      const parsedInput = RoadmapTaskGuidanceInputSchema.safeParse(validPayload);
      expect(parsedInput.success).toBe(true);

      const validOutput = {
        taskId: 't-backend-db-1',
        mode: 'ai' as const,
        recommendedApproach: 'Design schema migrations iteratively and measure query latency.',
        practicalChecklist: [
          'Set up local Postgres container',
          'Write DDL migration script',
          'Benchmark query plans before and after B-tree index',
        ],
        pitfallsToAvoid: [
          'Claiming 10x throughput without measurable benchmark data',
          'Running untracked migrations in shared environments',
        ],
        nextAction: 'Create the migration script in your local environment.',
        confidence: 'high' as const,
        caveat: 'Guidance estimate, not a guaranteed work outcome.',
        abstained: false,
        usedFallback: false,
      };

      const parsedOutput = RoadmapTaskGuidanceOutputSchema.safeParse(validOutput);
      expect(parsedOutput.success).toBe(true);
    });

    it('rejects RoadmapTaskGuidance when consent is not explicitly true', () => {
      const invalid = {
        taskId: 't-1',
        taskTitle: 'Database Task',
        taskDeliverable: 'Script',
        roleId: 1,
        roleName: 'Backend Developer',
        consent: false, // Must be literal true
      };
      const res = RoadmapTaskGuidanceInputSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('validates role-explanation schemas with mode and usedFallback normalized', () => {
      const input: RoleExplanationInput = {
        roleId: '1',
        roleName: 'Backend Developer',
        assessedAlignment: 80,
        coverage: 0.8,
        evidence: [{ skill: 'Python', observed: 3, target: 4, source: 'test' }],
        gaps: [{ skill: 'Docker', gap: 1, importance: 3, prerequisiteOrder: 1 }],
        timeBudgetHours: 10,
        consent: true,
      };
      expect(RoleExplanationInputSchema.safeParse(input).success).toBe(true);

      const output = {
        roleId: '1',
        whyItMayFit: ['Experience with SQL transactions'],
        knownGaps: ['Distributed caching with Redis'],
        unknowns: ['Message queues'],
        firstAction: 'Complete the caching module deliverable.',
        nextAction: 'Complete the caching module deliverable.',
        confidence: 'high' as const,
        caveat: 'Exploratory role analysis.',
        mode: 'ai' as const,
        abstained: false,
        usedFallback: false,
      };
      const parsed = RoleExplanationOutputSchema.safeParse(output);
      expect(parsed.success).toBe(true);
      expect(parsed.data?.mode).toBe('ai');
      expect(parsed.data?.nextAction).toBe('Complete the caching module deliverable.');
    });

    it('validates resume-review schemas and normalizes nextAction and mode', () => {
      const input: ResumeReviewInput = {
        resumeText: 'Experienced developer building REST APIs with Python and SQL.',
        jobDescription: 'Seeking backend developer with solid experience in Python and SQL.',
        consent: true,
      };
      expect(ResumeReviewInputSchema.safeParse(input).success).toBe(true);

      const output = {
        mode: 'deterministic-fallback' as const,
        matchedTerms: ['python', 'postgresql'],
        missingTerms: ['docker'],
        unsupportedClaims: [],
        suggestions: [
          {
            original: 'Worked on database',
            rewrite: 'Engineered database schema with 3NF normalization',
            sourceFactIds: ['fact-1'],
            needsConfirmation: true,
            explanation: 'Grounded in profile project fact.',
          },
        ],
        confidence: 'high' as const,
        caveat: 'Deterministic review caveat.',
        nextAction: 'Review missing Docker keywords.',
        abstained: false,
        usedFallback: false,
      };
      const parsed = ResumeReviewOutputSchema.safeParse(output);
      expect(parsed.success).toBe(true);
      expect(parsed.data?.mode).toBe('deterministic-fallback');
    });

    it('validates interview-feedback schemas with mode, strengths, gaps, and criteria', () => {
      const input: InterviewFeedbackInput = {
        questionId: 'q-test-1',
        questionPrompt: 'Explain how you handled a bug in production.',
        answerText: 'I verified the logs and pushed an automated regression test.',
        consent: true,
      };
      expect(InterviewFeedbackInputSchema.safeParse(input).success).toBe(true);

      const output = {
        abstained: false,
        mode: 'ai' as const,
        strengths: ['Identified trade-offs clearly'],
        gaps: ['Could mention observability metrics'],
        nextAction: 'Practice quantifying test coverage',
        citedCriteria: ['Technical depth', 'Trade-off analysis'],
        confidence: 'high' as const,
        caveat: 'Practice feedback only.',
        usedFallback: false,
      };
      const parsed = InterviewFeedbackOutputSchema.safeParse(output);
      expect(parsed.success).toBe(true);
      expect(parsed.data?.strengths).toHaveLength(1);
    });
  });

  // ==========================================================================
  // 2. Deterministic Fallback Adapter
  // ==========================================================================
  describe('2. Deterministic Fallback Adapter Implementation', () => {
    const adapter = new DeterministicFallbackAdapter();

    it('generates roadmap task guidance deterministically without hallucination', async () => {
      const input: RoadmapTaskGuidanceInput = {
        taskId: 'task-auth-01',
        taskTitle: 'JWT Authentication Flow',
        taskDeliverable: 'Protected route middleware and refresh token rotation',
        roleId: 1,
        roleName: 'Backend Developer',
        timeBudgetHours: 4,
        consent: true,
      };

      const result = await adapter.suggestRoadmapTaskGuidance(input);

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data.mode).toBe('deterministic-fallback');
      expect(result.data.usedFallback).toBe(false);
      expect(result.data.taskId).toBe('task-auth-01');
      expect(result.data.practicalChecklist.length).toBeGreaterThanOrEqual(3);
      expect(result.data.pitfallsToAvoid.length).toBeGreaterThanOrEqual(2);
      expect(result.data.caveat).toContain('Curriculum guidance estimate');
      expect(result.providerMeta.provider).toBe('deterministic-fallback');
      expect(result.providerMeta.model).toBe('local-rules-engine');
    });

    it('abstains cleanly on very short interview answers (<15 words)', async () => {
      const input: InterviewFeedbackInput = {
        questionId: 'q-test-1',
        questionPrompt: 'Describe a challenging bug you fixed.',
        answerText: 'I just fixed it quickly.', // 5 words
        consent: true,
      };

      const result = await adapter.evaluateInterviewAnswer(input);
      expect(result.data.abstained).toBe(true);
      expect(result.data.mode).toBe('deterministic-fallback');
      expect(result.data.gaps[0]).toContain('insufficient detail');
    });

    it('flags unsupported metrics in resume review when no verified facts support them', async () => {
      const input: ResumeReviewInput = {
        resumeText: 'Optimized API endpoint achieving 300% throughput increase.',
        jobDescription: 'Looking for a backend engineer familiar with Python and SQL.',
        factIds: [], // Zero facts supporting this 300% metric!
        consent: true,
      };

      const result = await adapter.suggestResumeReview(input);
      expect(result.data.unsupportedClaims.length).toBeGreaterThan(0);
      expect(result.data.unsupportedClaims[0].text).toBe('300%');
      expect(result.data.unsupportedClaims[0].reason).toContain('without verified source fact');
    });
  });

  // ==========================================================================
  // 3. Server Function Provider — Auth & Session Verification
  // ==========================================================================
  describe('3. Server Function Provider Auth & Resilience', () => {
    it('allows invocation without an active user session (no login requirement for AI assistant)', async () => {
      const mockClient = {
        auth: {
          getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        },
        functions: {
          invoke: vi.fn().mockResolvedValue({
            data: {
              data: {
                roleId: '1',
                mode: 'ai',
                whyItMayFit: ['Python foundational fit'],
                knownGaps: ['Docker containerization'],
                unknowns: ['Deployment pipeline experience'],
                nextAction: 'Learn containerization basics',
                confidence: 'high',
                caveat: 'Guidance only.',
                abstained: false,
                usedFallback: false,
              },
              meta: {
                provider: 'google-gemini',
                model: 'gemini-2.0-flash',
                promptVersion: '2026-10-08.1',
                latencyMs: 100,
              },
            },
            error: null,
          }),
        },
      };

      const serverProvider = new ServerFunctionAIProvider({
        timeoutMs: 2000,
        supabaseClient: mockClient,
      });

      const input: RoleExplanationInput = {
        roleId: '1',
        roleName: 'Backend Developer',
        assessedAlignment: 80,
        coverage: 0.9,
        evidence: [{ skill: 'Python', observed: 3, target: 4, source: 'assessment' }],
        gaps: [{ skill: 'Docker', gap: 1, importance: 3, prerequisiteOrder: 1 }],
        timeBudgetHours: 8,
        consent: true,
      };

      const result = await serverProvider.explainRoleAlignment(input);

      // Must have invoked the server function without requiring login
      expect(mockClient.functions.invoke).toHaveBeenCalledWith('ai-assistant', expect.objectContaining({
        body: expect.objectContaining({
          task: 'role-explanation',
          consent: true,
        }),
      }));
      expect(result.error).toBeNull();
      expect(result.usedFallback).toBe(false);
      expect(result.data.mode).toBe('ai');
    });

    it('attaches Bearer token in headers when session exists', async () => {
      const fakeToken = 'valid.jwt.token';
      const mockClient = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: {
              session: {
                access_token: fakeToken,
                token_type: 'bearer',
                user: { id: 'usr-123' },
              },
            },
            error: null,
          }),
        },
        functions: {
          invoke: vi.fn().mockResolvedValue({
            data: {
              data: {
                taskId: 'task-1',
                mode: 'ai',
                recommendedApproach: 'Write unit tests before refactoring.',
                practicalChecklist: ['Step 1', 'Step 2'],
                pitfallsToAvoid: ['Pitfall 1'],
                nextAction: 'Get started with Step 1',
                confidence: 'high',
                caveat: 'AI curriculum guidance.',
                abstained: false,
                usedFallback: false,
              },
              meta: {
                provider: 'google-gemini',
                model: 'gemini-1.5-flash',
                promptVersion: '2026-10-08.1',
                latencyMs: 120,
              },
            },
            error: null,
          }),
        },
      };

      const serverProvider = new ServerFunctionAIProvider({ supabaseClient: mockClient });
      const input: RoadmapTaskGuidanceInput = {
        taskId: 'task-1',
        taskTitle: 'Refactor Auth Service',
        taskDeliverable: 'Decoupled auth middleware',
        roleId: 1,
        roleName: 'Backend Developer',
        consent: true,
      };

      const result = await serverProvider.suggestRoadmapTaskGuidance(input);

      expect(mockClient.functions.invoke).toHaveBeenCalledWith('ai-assistant', expect.objectContaining({
        headers: {
          Authorization: `Bearer ${fakeToken}`,
        },
        body: expect.objectContaining({
          task: 'roadmap-task-guidance',
          consent: true,
        }),
      }));

      expect(result.error).toBeNull();
      expect(result.data.mode).toBe('ai');
      expect(result.usedFallback).toBe(false);
      expect(result.providerMeta.provider).toBe('supabase-edge');
      expect(result.providerMeta.model).toBe('gemini-1.5-flash');
    });

    it('falls back gracefully on 429 quota exhaustion from edge function', async () => {
      const mockClient = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { access_token: 'fake-token' } },
            error: null,
          }),
        },
        functions: {
          invoke: vi.fn().mockResolvedValue({
            data: null,
            error: new Error('Edge function returned 429 quota limit reached'),
          }),
        },
      };

      const serverProvider = new ServerFunctionAIProvider({ supabaseClient: mockClient });
      const input: ResumeReviewInput = {
        resumeText: 'Full Stack engineer with React and Node building scalable REST services.',
        jobDescription: 'Looking for React developer with Node background.',
        consent: true,
      };

      const result = await serverProvider.suggestResumeReview(input);

      expect(result.usedFallback).toBe(true);
      expect(result.error?.code).toBe('rate_limit_or_quota');
      expect(result.error?.userNotice).toContain('temporarily over quota');
      expect(result.data.mode).toBe('deterministic-fallback');
    });

    it('falls back gracefully on 503 disabled switch from edge function', async () => {
      const mockClient = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { access_token: 'fake-token' } },
            error: null,
          }),
        },
        functions: {
          invoke: vi.fn().mockResolvedValue({
            data: null,
            error: new Error('AI provider is currently disabled (503)'),
          }),
        },
      };

      const serverProvider = new ServerFunctionAIProvider({ supabaseClient: mockClient });
      const input: InterviewFeedbackInput = {
        questionId: 'q-1',
        questionPrompt: 'Explain how you handled a production bug.',
        answerText: 'When our payment webhook started failing due to network drops, I implemented idempotency keys with exponential backoff retries.',
        consent: true,
      };

      const result = await serverProvider.evaluateInterviewAnswer(input);

      expect(result.usedFallback).toBe(true);
      expect(result.error?.code).toBe('disabled');
      expect(result.data.mode).toBe('deterministic-fallback');
    });

    it('falls back gracefully on timeout and invalid schema without crashing', async () => {
      const mockClient = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { access_token: 'fake-token' } },
            error: null,
          }),
        },
        functions: {
          invoke: vi.fn().mockResolvedValue({
            data: {
              taskId: 'task-1',
              // missing recommendedApproach and checklists
            },
            error: null,
          }),
        },
      };

      const serverProvider = new ServerFunctionAIProvider({ supabaseClient: mockClient });
      const input: RoadmapTaskGuidanceInput = {
        taskId: 'task-1',
        taskTitle: 'Test Task',
        taskDeliverable: 'Deliverable',
        roleId: 1,
        roleName: 'Backend Developer',
        consent: true,
      };

      const result = await serverProvider.suggestRoadmapTaskGuidance(input);
      expect(result.usedFallback).toBe(true);
      expect(result.error?.code).toBe('invalid_response_schema');
      expect(result.data.mode).toBe('deterministic-fallback');
    });
  });

  // ==========================================================================
  // 4. FakeTestAIProvider for Deterministic Component Testing
  // ==========================================================================
  describe('4. FakeTestAIProvider Invariant Testing', () => {
    it('simulates unauthenticated guest fallback', async () => {
      const fakeProvider = new FakeTestAIProvider({ simulateUnauthenticated: true });
      setAIProviderForTesting(fakeProvider);

      const active = getAIProvider();
      const res = await active.suggestRoadmapTaskGuidance({
        taskId: 't-1',
        taskTitle: 'Testing Auth',
        taskDeliverable: 'Deliverable',
        roleId: 1,
        roleName: 'Backend Developer',
        consent: true,
      });

      expect(res.usedFallback).toBe(true);
      expect(res.error?.code).toBe('unauthenticated');
      expect(res.data.mode).toBe('deterministic-fallback');
    });

    it('simulates quota exhaustion with deterministic fallback', async () => {
      const fakeProvider = new FakeTestAIProvider({ simulateQuota: true });
      setAIProviderForTesting(fakeProvider);

      const active = getAIProvider();
      const res = await active.explainRoleAlignment({
        roleId: '1',
        roleName: 'Backend Developer',
        assessedAlignment: 70,
        coverage: 0.8,
        evidence: [{ skill: 'TypeScript', observed: 3, target: 4, source: 'test' }],
        gaps: [{ skill: 'Docker', gap: 1, importance: 3, prerequisiteOrder: 1 }],
        timeBudgetHours: 5,
        consent: true,
      });

      expect(res.usedFallback).toBe(true);
      expect(res.error?.code).toBe('rate_limit_or_quota');
      expect(res.data.mode).toBe('deterministic-fallback');
    });

    it('returns custom AI output with mode=ai and usedFallback=false when configured', async () => {
      const customGuidance = {
        taskId: 't-custom',
        mode: 'ai' as const,
        recommendedApproach: 'Custom AI tailored approach',
        practicalChecklist: ['Custom item 1'],
        pitfallsToAvoid: ['Custom pitfall 1'],
        nextAction: 'Take action now',
        confidence: 'high' as const,
        caveat: 'Tailored guidance',
        abstained: false,
        usedFallback: false,
      };

      const fakeProvider = new FakeTestAIProvider({
        customRoadmapTaskGuidance: customGuidance,
      });
      setAIProviderForTesting(fakeProvider);

      const active = getAIProvider();
      const res = await active.suggestRoadmapTaskGuidance({
        taskId: 't-custom',
        taskTitle: 'Custom Task',
        taskDeliverable: 'Custom Deliverable',
        roleId: 1,
        roleName: 'Backend Developer',
        consent: true,
      });

      expect(res.error).toBeNull();
      expect(res.usedFallback).toBe(false);
      expect(res.data.mode).toBe('ai');
      expect(res.data.recommendedApproach).toBe('Custom AI tailored approach');
    });
  });

  // ==========================================================================
  // 6. Direct askCareerAIAssistant Function (No Login Required)
  // ==========================================================================
  describe('6. askCareerAIAssistant direct caller', () => {
    it('invokes ai-assistant with canonical question without needing user session', async () => {
      const mockInvoke = vi.fn().mockResolvedValue({
        data: {
          success: true,
          answer: 'Start by mastering Python and linear algebra, then proceed to supervised learning.',
          model: 'gemini-2.0-flash',
        },
        error: null,
      });

      const mockClient = {
        functions: {
          invoke: mockInvoke,
        },
      } as unknown as NonNullable<Parameters<typeof askCareerAIAssistant>[1]>;

      const response = await askCareerAIAssistant(
        {
          question: 'I am a 2nd year engineering student. What skills should I learn for an AI/ML career?',
          language: 'en',
        },
        mockClient
      );

      expect(mockInvoke).toHaveBeenCalledWith('ai-assistant', {
        body: {
          question: 'I am a 2nd year engineering student. What skills should I learn for an AI/ML career?',
          language: 'en',
          context: undefined,
        },
      });
      expect(response.error).toBeNull();
      expect(response.data?.success).toBe(true);
      expect(response.data?.answer).toContain('mastering Python');
    });
  });
});

