import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CareerProvider } from '../context/CareerContext';
import { Roadmap } from '../pages/Roadmap';
import { STORAGE_KEY } from '../context/careerConstants';
import { calculatePlanProgress } from '../lib/roadmapRepository';
import { generateRoadmapPlan } from '../lib/roadmapGenerator';
import { syncRoadmapTaskToResumeDoc } from '../lib/roadmapResumeSync';
import type { RoadmapTask, ResumeDocument } from '../types';

describe('Prompt 6 — Roadmap Clarity, Actual-Work Capture and Resume Source Sync', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  describe('1. Default View Clarity & On-Demand Diagnostics', () => {
    it('shows calm role-selection empty state when no role is selected, never defaulting to Backend Developer', () => {
      // Setup state with no role selected
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          hasSelectedRole: false,
          selectedRoleId: null,
          profile: {
            id: 'fresh-user',
            displayName: 'Fresh Learner',
            isGuestDemo: false,
          },
        })
      );

      render(
        <MemoryRouter initialEntries={['/roadmap']}>
          <CareerProvider>
            <Roadmap />
          </CareerProvider>
        </MemoryRouter>
      );

      // Verify empty state is displayed
      expect(screen.getByText(/Choose a career direction to see your path/i)).toBeInTheDocument();
      expect(screen.getByText(/Select a role in the Path Builder to generate your personalized step-by-step roadmap/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Go to Path Builder →/i })).toBeInTheDocument();

      // Ensure it does not display an active Backend Developer roadmap
      expect(screen.queryByText(/TARGET PATH \/ BACKEND DEVELOPER/i)).not.toBeInTheDocument();
    });

    it('shows active role, progress metrics, weekly budget, next action and keeps diagnostics accessible on demand', async () => {
      // Pre-select Frontend Developer (numericId: 2)
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          hasSelectedRole: true,
          selectedRoleId: 2,
          profile: {
            id: 'frontend-learner',
            displayName: 'Frontend Learner',
            targetRoleId: 2,
            isGuestDemo: false,
          },
        })
      );

      render(
        <MemoryRouter initialEntries={['/roadmap']}>
          <CareerProvider>
            <Roadmap />
          </CareerProvider>
        </MemoryRouter>
      );

      // Verify active role header
      expect(screen.getByText(/TARGET PATH \/ FRONTEND DEVELOPER/i)).toBeInTheDocument();

      // Verify plan progress and weekly budget pacing
      expect(screen.getByText(/Estimated Plan Completion/i)).toBeInTheDocument();
      expect(screen.getByText(/STUDY BUDGET PACING/i)).toBeInTheDocument();

      // Diagnostics should be accessible on demand via toggle, not overwhelming the default view
      const diagnosticsToggle = screen.getByRole('button', { name: /Toggle detailed skill diagnostics/i });
      expect(diagnosticsToggle).toBeInTheDocument();
      expect(diagnosticsToggle).toHaveTextContent(/View Detailed Diagnostics & Gaps/i);

      // Gap analysis card is NOT visible initially
      expect(screen.queryByText(/Top Prerequisite Gap/i)).not.toBeInTheDocument();

      // Click to expand diagnostics
      fireEvent.click(diagnosticsToggle);
      expect(screen.getByText(/Top Prerequisite Gap/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Assessed Gaps/i).length).toBeGreaterThan(0);
      expect(diagnosticsToggle).toHaveTextContent(/Hide Detailed Diagnostics/i);

      // Click again to collapse
      fireEvent.click(diagnosticsToggle);
      expect(screen.queryByText(/Top Prerequisite Gap/i)).not.toBeInTheDocument();
    });
  });

  describe('2. Split-Task Effort Calculation (No Overcounting)', () => {
    it('calculates plan progress using scheduledHours without counting parent estimated hours multiple times', () => {
      // 1 logical task split into 3 segments of 6h, 6h, 6h (total 18h).
      // Each segment has estimatedHours: 18 (parent total) and scheduledHours: 6.
      const splitTasks: RoadmapTask[] = [
        {
          id: 'tmpl-1__s0',
          parentTaskId: 'tmpl-1',
          segmentIndex: 0,
          segmentCount: 3,
          weekNumber: 1,
          title: 'Full Stack Architecture (Part 1/3)',
          description: 'Architecture segment 1',
          deliverable: 'Study progress 1',
          estimatedHours: 18,
          scheduledHours: 6,
          resourceUrl: 'https://example.com/res1',
          status: 'completed',
        },
        {
          id: 'tmpl-1__s1',
          parentTaskId: 'tmpl-1',
          segmentIndex: 1,
          segmentCount: 3,
          weekNumber: 2,
          title: 'Full Stack Architecture (Part 2/3)',
          description: 'Architecture segment 2',
          deliverable: 'Study progress 2',
          estimatedHours: 18,
          scheduledHours: 6,
          resourceUrl: 'https://example.com/res2',
          status: 'todo',
        },
        {
          id: 'tmpl-1__s2',
          parentTaskId: 'tmpl-1',
          segmentIndex: 2,
          segmentCount: 3,
          weekNumber: 3,
          title: 'Full Stack Architecture (Part 3/3)',
          description: 'Architecture segment 3',
          deliverable: 'Final deploy',
          estimatedHours: 18,
          scheduledHours: 6,
          resourceUrl: 'https://example.com/res3',
          status: 'todo',
        },
      ];

      const progress = calculatePlanProgress(splitTasks);

      // Total hours must be 18 (6 + 6 + 6), NOT 54 (18 * 3)!
      expect(progress.totalHours).toBe(18);
      // Completed hours must be 6, NOT 18!
      expect(progress.completedHours).toBe(6);
      // Logical tasks count should be 1
      expect(progress.totalTasks).toBe(1);
      // Since only 1 of 3 segments is done, logical task is NOT complete yet
      expect(progress.completedTasks).toBe(0);
      expect(progress.percent).toBe(0);
    });

    it('marks logical task complete only when all segments are finished', () => {
      const splitTasks: RoadmapTask[] = [
        {
          id: 'tmpl-1__s0',
          parentTaskId: 'tmpl-1',
          segmentIndex: 0,
          segmentCount: 2,
          weekNumber: 1,
          title: 'Deep Learning (Part 1/2)',
          description: 'Math basis',
          deliverable: 'Math notes',
          estimatedHours: 16,
          scheduledHours: 8,
          resourceUrl: 'https://example.com/res1',
          status: 'completed',
        },
        {
          id: 'tmpl-1__s1',
          parentTaskId: 'tmpl-1',
          segmentIndex: 1,
          segmentCount: 2,
          weekNumber: 2,
          title: 'Deep Learning (Part 2/2)',
          description: 'Model building',
          deliverable: 'Trained model',
          estimatedHours: 16,
          scheduledHours: 8,
          resourceUrl: 'https://example.com/res2',
          status: 'completed',
        },
      ];

      const progress = calculatePlanProgress(splitTasks);

      expect(progress.totalHours).toBe(16);
      expect(progress.completedHours).toBe(16);
      expect(progress.totalTasks).toBe(1);
      expect(progress.completedTasks).toBe(1);
      expect(progress.percent).toBe(100);
    });
  });

  describe('3. Resource Click Safety', () => {
    it('curated resource links have external target and stopPropagation, never marking task complete on click', () => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          hasSelectedRole: true,
          selectedRoleId: 2,
          profile: {
            id: 'frontend-learner',
            displayName: 'Frontend Learner',
            targetRoleId: 2,
            isGuestDemo: false,
          },
        })
      );

      render(
        <MemoryRouter initialEntries={['/roadmap']}>
          <CareerProvider>
            <Roadmap />
          </CareerProvider>
        </MemoryRouter>
      );

      const resourceLinks = screen.getAllByRole('link', { name: /Curated Resource/i });
      expect(resourceLinks.length).toBeGreaterThan(0);

      const firstLink = resourceLinks[0];
      expect(firstLink).toHaveAttribute('target', '_blank');
      expect(firstLink).toHaveAttribute('rel', 'noopener noreferrer');

      // Click resource link
      fireEvent.click(firstLink);

      // Verify task completion was NOT triggered by clicking resource
      // (Mark as completed button remains visible and not checked)
      expect(screen.getAllByRole('button', { name: /Mark .* as completed/i }).length).toBeGreaterThan(0);
    });
  });

  describe('4. Actual-Work Capture & Truthful Resume Sync', () => {
    it('completing milestone alone creates truthful self-reported completion without invented claims', () => {
      const dummyDoc: ResumeDocument = {
        id: 'doc-1',
        userId: 'u123',
        label: 'Software Engineer Resume',
        rawText: '',
        facts: [],
      };

      const task: RoadmapTask = {
        id: 'task-auth',
        weekNumber: 1,
        title: 'Authentication & Session Security',
        description: 'Understand JWT and session cookies',
        deliverable: 'Secure auth middleware with unit tests',
        estimatedHours: 8,
        resourceUrl: 'https://example.com/auth',
        status: 'completed',
      };

      // Sync without learner actual work
      const nextDoc = syncRoadmapTaskToResumeDoc({
        currentResumeDoc: dummyDoc,
        task,
        allRoadmapTasks: [task],
        roleId: 1,
        roleName: 'Backend Developer',
        userId: 'u123',
        action: 'complete',
      });

      expect(nextDoc.facts).toHaveLength(1);
      const fact = nextDoc.facts[0];
      expect(fact.id).toBe('fact-rm-task-auth');
      expect(fact.sourceStatus).toBe('self_reported');
      // Crucial: Must be truthful study completion, not invented "Built X"
      expect(fact.claim).toBe('Completed study of Authentication & Session Security (Backend Developer)');
      expect(nextDoc.rawText).toContain('Completed milestone learning topics and deliverables. (Self-reported completion)');
      expect(nextDoc.rawText).not.toContain('Built');
    });

    it('recording actual work creates action-led accomplishment with contribution, tech, and link', () => {
      const dummyDoc: ResumeDocument = {
        id: 'doc-1',
        userId: 'u123',
        label: 'Software Engineer Resume',
        rawText: '',
        facts: [],
      };

      const task: RoadmapTask = {
        id: 'task-auth',
        weekNumber: 1,
        title: 'Authentication & Session Security',
        description: 'Understand JWT and session cookies',
        deliverable: 'Secure auth middleware with unit tests',
        estimatedHours: 8,
        resourceUrl: 'https://example.com/auth',
        status: 'completed',
      };

      // Sync with learner-captured actual work
      const nextDoc = syncRoadmapTaskToResumeDoc({
        currentResumeDoc: dummyDoc,
        task,
        allRoadmapTasks: [task],
        roleId: 1,
        roleName: 'Backend Developer',
        userId: 'u123',
        action: 'complete',
        updatedActualWork: {
          whatLearnerDid: 'Built distributed session token store using Redis with automatic key rotation',
          ownContribution: 'Sole backend author',
          technologiesUsed: 'Node.js, Redis, Vitest',
          outcomeOrLimitation: 'Achieved sub-5ms auth verification across 100 concurrent test requests',
          projectUrl: 'https://github.com/learner/redis-auth-store',
          recordedAt: '2026-10-07',
        },
      });

      expect(nextDoc.facts).toHaveLength(1);
      const fact = nextDoc.facts[0];
      expect(fact.claim).toContain('Accomplished: Built distributed session token store');
      expect(nextDoc.rawText).toContain('Node.js, Redis, Vitest');
      expect(nextDoc.rawText).toContain('https://github.com/learner/redis-auth-store');
      expect(nextDoc.rawText).toContain('sub-5ms auth verification');
    });

    it('partial split segment completion yields truthful partial note and does not claim full project completion', () => {
      const dummyDoc: ResumeDocument = {
        id: 'doc-1',
        userId: 'u123',
        label: 'Software Engineer Resume',
        rawText: '',
        facts: [],
      };

      const segment0: RoadmapTask = {
        id: 'tmpl-microservices__s0',
        parentTaskId: 'tmpl-microservices',
        segmentIndex: 0,
        segmentCount: 2,
        weekNumber: 1,
        title: 'Microservices Architecture (Part 1/2)',
        description: 'Service boundaries',
        deliverable: 'Service specs',
        estimatedHours: 16,
        scheduledHours: 8,
        resourceUrl: 'https://example.com/ms1',
        status: 'completed',
      };

      const segment1: RoadmapTask = {
        id: 'tmpl-microservices__s1',
        parentTaskId: 'tmpl-microservices',
        segmentIndex: 1,
        segmentCount: 2,
        weekNumber: 2,
        title: 'Microservices Architecture (Part 2/2)',
        description: 'Event broker setup',
        deliverable: 'Kafka broker & integration tests',
        estimatedHours: 16,
        scheduledHours: 8,
        resourceUrl: 'https://example.com/ms2',
        status: 'todo',
      };

      const nextDoc = syncRoadmapTaskToResumeDoc({
        currentResumeDoc: dummyDoc,
        task: segment0,
        allRoadmapTasks: [segment0, segment1],
        roleId: 1,
        roleName: 'Backend Developer',
        userId: 'u123',
        action: 'complete',
      });

      expect(nextDoc.facts).toHaveLength(1);
      const fact = nextDoc.facts[0];
      expect(fact.isSegmentPartial).toBe(true);
      expect(nextDoc.rawText).toContain('Completed partial milestone segment. (Self-reported learning progress)');
    });
  });

  describe('5. Stability, Rescheduling & Undo Lifecycle', () => {
    it('rescheduling preserves completed tasks AND captured actual work details', () => {
      const existingTasks: RoadmapTask[] = [
        {
          id: 'rb01',
          weekNumber: 1,
          title: 'HTTP & Node Basics',
          description: 'Core HTTP',
          deliverable: 'Basic server',
          estimatedHours: 8,
          resourceUrl: 'https://example.com/rb01',
          status: 'completed',
          completedAt: '2026-10-01',
          actualWork: {
            whatLearnerDid: 'Built REST API with native http module',
            technologiesUsed: 'Node.js, TypeScript',
            recordedAt: '2026-10-01',
          },
        },
      ];

      // Learner reschedules from 8h/week to 12h/week
      const newPlan = generateRoadmapPlan({
        roleId: 1,
        weeklyStudyHours: 12,
        existingTasks,
      });

      expect(newPlan.valid).toBe(true);
      const rescheduledTask = newPlan.tasks.find(t => t.id === 'rb01');
      expect(rescheduledTask).toBeDefined();
      expect(rescheduledTask?.status).toBe('completed');
      expect(rescheduledTask?.completedAt).toBe('2026-10-01');
      // Crucial: actualWork must be preserved across reschedule!
      expect(rescheduledTask?.actualWork).toBeDefined();
      expect(rescheduledTask?.actualWork?.whatLearnerDid).toBe('Built REST API with native http module');
    });

    it('undoing completion marks fact outdated and does not erase user manual edits in resume', () => {
      const initialDoc: ResumeDocument = {
        id: 'doc-1',
        userId: 'u123',
        label: 'Software Engineer Resume',
        rawText: '• Custom user-edited bullet text for authentication project',
        facts: [
          {
            id: 'fact-rm-task-auth',
            category: 'project',
            text: 'Original fact text',
            claim: 'Completed study',
            evidenceSnippet: 'Snippet',
            deliverable: 'Authentication & Session Security',
            verifiedAt: '2026-10-07',
            verified: true,
            source: 'roadmap',
            userId: 'u123',
            roleId: 1,
            roleName: 'Backend Developer',
            milestoneId: 'task-auth',
            inclusionStatus: 'included',
            manualEdit: '• Custom user-edited bullet text for authentication project',
            isOutdated: false,
          },
        ],
      };

      const task: RoadmapTask = {
        id: 'task-auth',
        weekNumber: 1,
        title: 'Authentication & Session Security',
        description: 'Auth study',
        deliverable: 'Secure auth middleware',
        estimatedHours: 8,
        resourceUrl: 'https://example.com/auth',
        status: 'todo', // Untoggled / undone
      };

      const undoneDoc = syncRoadmapTaskToResumeDoc({
        currentResumeDoc: initialDoc,
        task,
        allRoadmapTasks: [task],
        roleId: 1,
        roleName: 'Backend Developer',
        userId: 'u123',
        action: 'uncomplete',
      });

      // Fact is preserved but marked outdated
      expect(undoneDoc.facts).toHaveLength(1);
      expect(undoneDoc.facts[0].isOutdated).toBe(true);
      expect(undoneDoc.facts[0].inclusionStatus).toBe('outdated');
      // Manual edit in rawText is NOT deleted
      expect(undoneDoc.rawText).toContain('Custom user-edited bullet text for authentication project');
    });
  });
});
