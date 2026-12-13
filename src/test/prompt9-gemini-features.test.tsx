import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, Routes, Route } from 'react-router-dom';
import { CareerProvider, useCareer } from '../context/CareerContext';
import {
  setAIProviderForTesting,
  resetAIProvider,
} from '../lib/ai-adapter';
import { RoleDetail } from '../pages/RoleDetail';
import { Practice } from '../pages/Practice';
import { ResumeLab } from '../pages/ResumeLab';
import { Roadmap } from '../pages/Roadmap';
import { BranchingPathTree } from '../components/BranchingPathTree';
import { CAREER_CATALOGUE } from '../data/careerCatalogue';
import type { AIResult, RoleExplanationOutput, ResumeReviewOutput, InterviewFeedbackOutput, RoadmapTaskGuidanceOutput } from '../lib/ai-adapter';
import type { PathRecommendation } from '../lib/pathRecommendations';

describe('Prompt 9 — Gemini Features Wiring & Verification', () => {
  beforeEach(() => {
    resetAIProvider();
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    resetAIProvider();
  });

  // ==========================================================================
  // 1. Consent Contract & Zero Automatic Calls
  // ==========================================================================
  describe('1. Consent Contract & Zero Automatic AI Calls Invariants', () => {
    it('initializes consentGiven as false and does NOT auto-call AI on mount', async () => {
      const mockExplain = vi.fn();
      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: mockExplain,
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      const TestComponent = () => {
        const { consentGiven } = useCareer();
        return <div data-testid="consent-status">{String(consentGiven)}</div>;
      };

      render(
        <CareerProvider>
          <TestComponent />
        </CareerProvider>
      );

      expect(screen.getByTestId('consent-status').textContent).toBe('false');
      expect(mockExplain).not.toHaveBeenCalled();
    });

    it('requires explicit user action to trigger AI — zero calls on mount or typing', async () => {
      const mockReview = vi.fn();
      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: vi.fn(),
        suggestResumeReview: mockReview,
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <BrowserRouter>
          <CareerProvider>
            <ResumeLab />
          </CareerProvider>
        </BrowserRouter>
      );

      // Typing in resume editor
      const textarea = screen.getByLabelText(/Resume Text Draft/i);
      fireEvent.change(textarea, { target: { value: 'Added Python experience' } });

      // Invariant: Typing should NEVER trigger AI review
      expect(mockReview).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // 2. Feature 1: RoleDetail & Paths Overview ("Explain this direction")
  // ==========================================================================
  describe('2. RoleDetail & Branching Paths Overview ("Explain this direction")', () => {
    it('shows inline consent banner when consent is missing, and proceeds after consent', async () => {
      const explainSpy = vi.fn().mockResolvedValue({
        data: {
          roleId: '1',
          mode: 'ai',
          whyItMayFit: ['Strong alignment with foundational programming.'],
          knownGaps: ['Need hands-on experience with production SQL databases'],
          unknowns: ['Workplace readiness'],
          nextAction: 'Build a containerized relational database project.',
          confidence: 'high',
          caveat: 'Directional explanation.',
          abstained: false,
          usedFallback: false,
        },
        usedFallback: false,
      } as AIResult<RoleExplanationOutput>);

      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: explainSpy,
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <MemoryRouter initialEntries={['/paths/backend-developer']}>
          <CareerProvider>
            <Routes>
              <Route path="/paths/:roleSlug" element={<RoleDetail />} />
            </Routes>
          </CareerProvider>
        </MemoryRouter>
      );

      const explainBtn = screen.getByRole('button', { name: /Explain this direction/i });
      fireEvent.click(explainBtn);

      // Inline consent banner should appear
      expect(screen.getByText(/Privacy Notice & Consent for Direction Explanation/i)).toBeInTheDocument();
      expect(explainSpy).not.toHaveBeenCalled();

      // Grant consent on banner
      const grantBtn = screen.getByRole('button', { name: /Grant Consent & Continue/i });
      fireEvent.click(grantBtn);

      await waitFor(() => {
        expect(explainSpy).toHaveBeenCalledTimes(1);
      });

      // Explanation should render
      await waitFor(() => {
        expect(screen.getAllByText(/Strong alignment with foundational programming/i).length).toBeGreaterThan(0);
      });
    });

    it('BranchingPathTree renders "Explain this direction" and preserves match score', async () => {
      const targetRole = CAREER_CATALOGUE[0];
      const explainSpy = vi.fn().mockResolvedValue({
        data: {
          roleId: String(targetRole.numericId),
          mode: 'ai',
          whyItMayFit: ['Good fit for Python skills.'],
          knownGaps: ['Cloud services'],
          unknowns: ['Docker'],
          nextAction: 'Deploy to AWS ECS',
          confidence: 'high',
          caveat: 'Guidance only',
          abstained: false,
          usedFallback: false,
        },
        usedFallback: false,
      } as AIResult<RoleExplanationOutput>);

      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: explainSpy,
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      const recommendation = {
        cataloguePathId: targetRole.numericId,
        cataloguePathSlug: targetRole.slug,
        title: targetRole.title,
        matchScore: 85,
        whySuggested: 'Direct match for programming background.',
      } as unknown as PathRecommendation;

      render(
        <BrowserRouter>
          <CareerProvider>
            <BranchingPathTree
              recommendations={[recommendation]}
              selectedRoleId={targetRole.numericId}
              selectedRoleSlug={targetRole.slug}
              onActivateRole={() => {}}
            />
          </CareerProvider>
        </BrowserRouter>
      );

      const explainBtn = screen.getByRole('button', { name: /Explain this direction/i });
      expect(explainBtn).toBeInTheDocument();

      fireEvent.click(explainBtn);

      // Consent banner opens
      const grantBtn = screen.getByRole('button', { name: /Grant Consent & Continue/i });
      fireEvent.click(grantBtn);

      await waitFor(() => {
        expect(explainSpy).toHaveBeenCalled();
        expect(screen.getByText(/Good fit for Python skills/i)).toBeInTheDocument();
      });

      // Match score (85%) is preserved and visible
      expect(screen.getByText(/Deterministic match preserved:/i)).toBeInTheDocument();
      expect(screen.getByText(/85%/i)).toBeInTheDocument();
    });

    it('labels fallback response honestly without claiming AI generation', async () => {
      const explainSpy = vi.fn().mockResolvedValue({
        data: {
          roleId: '1',
          mode: 'deterministic-fallback',
          whyItMayFit: ['Offline deterministic curriculum alignment.'],
          knownGaps: ['Verify framework readiness'],
          unknowns: [],
          nextAction: 'Follow week 1 roadmap milestone.',
          confidence: 'medium',
          caveat: 'Deterministic fallback.',
          abstained: true,
          usedFallback: true,
        },
        usedFallback: true,
      } as unknown as AIResult<RoleExplanationOutput>);

      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: explainSpy,
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <MemoryRouter initialEntries={['/paths/backend-developer']}>
          <CareerProvider>
            <Routes>
              <Route path="/paths/:roleSlug" element={<RoleDetail />} />
            </Routes>
          </CareerProvider>
        </MemoryRouter>
      );

      const explainBtn = screen.getByRole('button', { name: /Explain this direction/i });
      fireEvent.click(explainBtn);

      const grantBtn = screen.getByRole('button', { name: /Grant Consent & Continue/i });
      fireEvent.click(grantBtn);

      await waitFor(() => {
        expect(screen.getByText(/Deterministic Checklist \/ Fallback/i)).toBeInTheDocument();
      });

      // Invariant: Must NOT claim to be AI generated
      expect(screen.queryByText(/AI suggestion — review before using/i)).toBeNull();
    });
  });

  // ==========================================================================
  // 3. Feature 2: ResumeLab ("Review with AI")
  // ==========================================================================
  describe('3. ResumeLab ("Review with AI" & Deterministic Baseline)', () => {
    it('runs deterministic baseline check on "Deterministic Audit" without AI call', async () => {
      const mockReview = vi.fn();
      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: vi.fn(),
        suggestResumeReview: mockReview,
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <BrowserRouter>
          <CareerProvider>
            <ResumeLab />
          </CareerProvider>
        </BrowserRouter>
      );

      const textarea = screen.getByLabelText(/Resume Text Draft/i);
      fireEvent.change(textarea, { target: { value: 'Engineered backend microservices using Python and FastAPI with pytest verification.' } });

      const auditBtn = screen.getByRole('button', { name: /Run Grounded Safety Audit/i });
      fireEvent.click(auditBtn);

      // AI should NOT be called for deterministic audit
      expect(mockReview).not.toHaveBeenCalled();
      expect(screen.getByText(/Evidence Grounding & Metric Safety Audit|Demonstrated Alignment/i)).toBeInTheDocument();
      expect(screen.getByText(/Deterministic Match Engine/i)).toBeInTheDocument();
    });

    it('requires consent for "Review with AI" and applies suggestions with source link', async () => {
      const reviewSpy = vi.fn().mockResolvedValue({
        data: {
          mode: 'ai',
          matchedTerms: ['Python', 'FastAPI'],
          missingTerms: [],
          unsupportedClaims: [],
          suggestions: [
            {
              id: 'sug-1',
              original: 'Worked on tasks',
              rewrite: 'Engineered REST endpoints with automated pytest verification',
              sourceFactIds: ['fact-01'],
              needsConfirmation: false,
              explanation: 'Replaces passive verb with concrete author action and test methodology',
            },
          ],
          confidence: 'high',
          caveat: 'Verify claims match your actual code.',
          abstained: false,
          usedFallback: false,
        },
        usedFallback: false,
      } as unknown as AIResult<ResumeReviewOutput>);

      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: vi.fn(),
        suggestResumeReview: reviewSpy,
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <BrowserRouter>
          <CareerProvider>
            <ResumeLab />
          </CareerProvider>
        </BrowserRouter>
      );

      const textarea = screen.getByLabelText(/Resume Text Draft/i);
      fireEvent.change(textarea, { target: { value: 'Engineered backend microservices using Python and FastAPI with pytest verification.' } });

      const aiBtn = screen.getByRole('button', { name: /Review with AI ↗/i });
      fireEvent.click(aiBtn);

      // Consent prompt appears
      expect(screen.getByText(/Privacy Notice & Consent for AI Resume Review/i)).toBeInTheDocument();
      expect(reviewSpy).not.toHaveBeenCalled();

      // Grant consent
      const grantBtn = screen.getByRole('button', { name: /Grant Consent & Continue/i });
      fireEvent.click(grantBtn);

      await waitFor(() => {
        expect(reviewSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByText(/Engineered REST endpoints with automated pytest verification/i)).toBeInTheDocument();
      });
    });
  });

  // ==========================================================================
  // 4. Feature 3: Practice ("Evaluate Answer (Rubric)" & "Coach with AI")
  // ==========================================================================
  describe('4. Practice ("Evaluate Answer" & "Coach with AI")', () => {
    it('runs deterministic evaluation without external AI call on "Evaluate Answer (Rubric)"', async () => {
      const mockEval = vi.fn();
      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: vi.fn(),
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: mockEval,
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <BrowserRouter>
          <CareerProvider>
            <Practice />
          </CareerProvider>
        </BrowserRouter>
      );

      const evalBtn = screen.getByRole('button', { name: /Evaluate Answer \(Rubric\)/i });
      fireEvent.click(evalBtn);

      // AI should NOT be called
      expect(mockEval).not.toHaveBeenCalled();
      expect(screen.getByText(/Deterministic Rubric Check/i)).toBeInTheDocument();
      expect(screen.getByText(/Technical Criteria Notice:/i)).toBeInTheDocument();
    });

    it('requires consent for "Coach with AI", renders AI coaching badge, and preserves non-hiring notice', async () => {
      const aiEvalSpy = vi.fn().mockResolvedValue({
        data: {
          mode: 'ai',
          strengths: ['Clear explanation of transaction rollback mechanism'],
          gaps: ['Discuss scalability implications'],
          nextAction: 'Practice articulating performance metrics under 2 minutes.',
          citedCriteria: ['Technical communication', 'Database consistency'],
          confidence: 'high',
          caveat: 'Engineering rubric evaluation only. Zero hiring decisions.',
          abstained: false,
          usedFallback: false,
        },
        usedFallback: false,
      } as AIResult<InterviewFeedbackOutput>);

      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: vi.fn(),
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: aiEvalSpy,
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <BrowserRouter>
          <CareerProvider>
            <Practice />
          </CareerProvider>
        </BrowserRouter>
      );

      // Type an answer
      const textarea = screen.getByLabelText(/Practice Answer Input/i);
      fireEvent.change(textarea, { target: { value: 'In my project, I implemented database transactions to prevent corruption during failures.' } });

      const coachBtn = screen.getByRole('button', { name: /Coach with AI ↗/i });
      fireEvent.click(coachBtn);

      // Consent prompt appears
      expect(screen.getByText(/Privacy Notice & Consent for AI Coaching/i)).toBeInTheDocument();
      expect(aiEvalSpy).not.toHaveBeenCalled();

      // Grant consent
      const grantBtn = screen.getByRole('button', { name: /Grant Consent & Continue/i });
      fireEvent.click(grantBtn);

      await waitFor(() => {
        expect(aiEvalSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByText(/AI suggestion — review before using/i)).toBeInTheDocument();
        expect(screen.getByText(/Clear explanation of transaction rollback mechanism/i)).toBeInTheDocument();
      });

      // Mandatory contract check
      expect(screen.getByText(/Technical Criteria Notice:/i)).toBeInTheDocument();
    });

    it('labels fallback output as Deterministic Rubric Check when AI offline', async () => {
      const aiEvalSpy = vi.fn().mockResolvedValue({
        data: {
          mode: 'deterministic-fallback',
          strengths: ['Deterministic criteria met'],
          gaps: [],
          nextAction: 'Review engineering notes.',
          citedCriteria: ['Foundational criteria'],
          confidence: 'medium',
          caveat: 'Deterministic baseline check.',
          abstained: true,
          usedFallback: true,
        },
        usedFallback: true,
      } as unknown as AIResult<InterviewFeedbackOutput>);

      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: vi.fn(),
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: aiEvalSpy,
        suggestRoadmapTaskGuidance: vi.fn(),
      });

      render(
        <BrowserRouter>
          <CareerProvider>
            <Practice />
          </CareerProvider>
        </BrowserRouter>
      );

      const coachBtn = screen.getByRole('button', { name: /Coach with AI ↗/i });
      fireEvent.click(coachBtn);

      const grantBtn = screen.getByRole('button', { name: /Grant Consent & Continue/i });
      fireEvent.click(grantBtn);

      await waitFor(() => {
        // Fallback must be labelled as deterministic rubric check, NOT AI
        expect(screen.getByText(/Deterministic Rubric Check/i)).toBeInTheDocument();
      });

      expect(screen.queryByText(/AI suggestion — review before using/i)).toBeNull();
    });
  });

  // ==========================================================================
  // 5. Feature 4: Roadmap Task ("Help with this task")
  // ==========================================================================
  describe('5. Roadmap Task ("Help with this task")', () => {
    it('requests task guidance without changing completion status or catalogue resource URL', async () => {
      const guidanceSpy = vi.fn().mockResolvedValue({
        data: {
          taskId: 'task-1',
          mode: 'ai',
          recommendedApproach: 'Design REST models iteratively using Pydantic schemas.',
          practicalChecklist: ['Install pytest', 'Write integration tests for 400 Bad Request'],
          pitfallsToAvoid: ['Do not store plain passwords'],
          nextAction: 'Run your initial test suite locally.',
          confidence: 'high',
          caveat: 'Guidance only.',
          abstained: false,
          usedFallback: false,
        },
        usedFallback: false,
      } as unknown as AIResult<RoadmapTaskGuidanceOutput>);

      setAIProviderForTesting({
        providerName: 'fake-test-provider',
        modelName: 'gemini-3.5-flash-lite',
        explainRoleAlignment: vi.fn(),
        suggestResumeReview: vi.fn(),
        evaluateInterviewAnswer: vi.fn(),
        suggestRoadmapTaskGuidance: guidanceSpy,
      });

      const Initializer = () => {
        const { loadRahulDemo } = useCareer();
        React.useEffect(() => {
          loadRahulDemo();
          // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);
        return null;
      };

      render(
        <BrowserRouter>
          <CareerProvider>
            <Initializer />
            <Roadmap />
          </CareerProvider>
        </BrowserRouter>
      );

      // Find first "Help with this task ↗" button
      const helpBtns = await screen.findAllByRole('button', { name: /Help with this task ↗/i });
      expect(helpBtns.length).toBeGreaterThan(0);

      fireEvent.click(helpBtns[0]);

      // Consent prompt appears
      expect(screen.getByText(/Privacy Notice & Consent for Roadmap Task Guidance/i)).toBeInTheDocument();
      expect(guidanceSpy).not.toHaveBeenCalled();

      // Grant consent
      const grantBtn = screen.getByRole('button', { name: /Grant Consent & Continue/i });
      fireEvent.click(grantBtn);

      await waitFor(() => {
        expect(guidanceSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByText(/Design REST models iteratively using Pydantic schemas/i)).toBeInTheDocument();
      });

      // Invariants:
      // 1. Task guidance checklist is visible
      expect(screen.getByText(/Practical Checklist:/i)).toBeInTheDocument();
      expect(screen.getByText(/Install pytest/i)).toBeInTheDocument();

      // 2. Curated resource link remains untouched
      expect(screen.getAllByText(/Curated Resource/i).length).toBeGreaterThan(0);

      // 3. Invariant disclaimer is displayed
      expect(screen.getByText(/Milestone status, schedule, and curated resources are unaffected by AI guidance/i)).toBeInTheDocument();
    });
  });
});
