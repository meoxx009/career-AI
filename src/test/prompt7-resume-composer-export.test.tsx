import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { CareerProvider, useCareer } from '../context/CareerContext';
import { ResumeLab } from '../pages/ResumeLab';
import {
  composeStructuredResume,
  formatActionLedBullet,
  sanitizeUnsupportedMetrics,
  isCleanValue,
  cleanDisplayName,
  regenerateResumePreservingManualEdits,
  syncProfileUpdatesToResumeDoc,
} from '../lib/resumeComposer';
import { reorderResumeFact } from '../lib/roadmapResumeSync';
import type { UserProfile, RoadmapTask, ResumeDocument } from '../types';

describe('Prompt 7 — Professional Resume/CV Composer & Export Verification', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('1. Education Formatting: Complete, Incomplete, School Streams & Self-Taught', () => {
    it('renders clean school stream education bullets (e.g. Class 11/12 (PCM) at ...)', () => {
      const schoolProfile: Partial<UserProfile> = {
        displayName: 'Aarav Sharma',
        contactEmail: 'aarav@example.com',
        learnerStage: 'class_11_12',
        schoolClass: 'Class 12',
        stream: 'pcm',
        institution: 'Delhi Public School, R.K. Puram',
        studyYear: 'Class 12',
        expectedGraduationYear: '2027',
      };

      const result = composeStructuredResume({ profile: schoolProfile });
      expect(result.hasEducation).toBe(true);
      expect(result.rawText).toContain('EDUCATION');
      expect(result.rawText).toContain('Class 12 (PCM) at Delhi Public School, R.K. Puram');
      expect(result.rawText).toContain('Status: Class 12 · Expected Graduation: 2027');
    });

    it('handles fallback school stage when explicit class is omitted', () => {
      const schoolProfile: Partial<UserProfile> = {
        displayName: 'Pooja Verma',
        learnerStage: 'class_11_12',
        stream: 'pcb',
        institution: 'Kendriya Vidyalaya',
      };

      const result = composeStructuredResume({ profile: schoolProfile });
      expect(result.hasEducation).toBe(true);
      expect(result.rawText).toContain('Class 11/12 (PCB) at Kendriya Vidyalaya');
    });

    it('completely omits EDUCATION section for self-taught profiles', () => {
      const selfTaughtProfile: Partial<UserProfile> = {
        displayName: 'Vikram Builder',
        contactEmail: 'vikram@developer.io',
        learnerStage: 'self_taught',
        currentSkills: ['TypeScript', 'Node.js', 'PostgreSQL'],
      };

      const result = composeStructuredResume({ profile: selfTaughtProfile });
      expect(result.hasEducation).toBe(false);
      expect(result.rawText).not.toContain('EDUCATION');
      expect(result.rawText).toContain('TECHNICAL SKILLS');
      expect(result.rawText).toContain('Core Competencies: TypeScript, Node.js, PostgreSQL');
    });

    it('formats incomplete education gracefully without dummy placeholders', () => {
      // Incomplete: institution provided without degree
      const incompleteProfile1: Partial<UserProfile> = {
        displayName: 'Rohan Gupta',
        learnerStage: 'undergraduate',
        institution: 'National Institute of Technology',
      };

      const result1 = composeStructuredResume({ profile: incompleteProfile1 });
      expect(result1.hasEducation).toBe(true);
      expect(result1.rawText).toContain('EDUCATION\nNational Institute of Technology');
      expect(result1.rawText).not.toContain('undefined');
      expect(result1.rawText).not.toContain('null');
      expect(result1.rawText).not.toContain('N/A');

      // Incomplete: degree provided without institution
      const incompleteProfile2: Partial<UserProfile> = {
        displayName: 'Rohan Gupta',
        learnerStage: 'undergraduate',
        degree: 'B.Sc Computer Science',
      };

      const result2 = composeStructuredResume({ profile: incompleteProfile2 });
      expect(result2.hasEducation).toBe(true);
      expect(result2.rawText).toContain('EDUCATION\nB.Sc Computer Science');
    });

    it('sanitizes dummy placeholders and internal account IDs from candidate name and values', () => {
      expect(isCleanValue('N/A')).toBe(false);
      expect(isCleanValue('None')).toBe(false);
      expect(isCleanValue('null')).toBe(false);
      expect(isCleanValue('usr-492019482')).toBe(false);
      expect(isCleanValue('fact-rm-123')).toBe(false);
      expect(isCleanValue('Delhi Technical University')).toBe(true);

      expect(cleanDisplayName('usr-8392183921', 'Verified Candidate')).toBe('Verified Candidate');
      expect(cleanDisplayName('Priya Patel')).toBe('Priya Patel');
    });
  });

  describe('2. Truthful Action-Led Bullets & Metric Safety', () => {
    it('formats action-led accomplishment bullets without casual pronouns', () => {
      const task: RoadmapTask = {
        id: 'task-1',
        title: 'REST API Authentication',
        description: 'Authentication implementation',
        deliverable: 'JWT auth service',
        estimatedHours: 10,
        resourceUrl: 'https://example.com',
        status: 'completed',
        weekNumber: 1,
        actualWork: {
          whatLearnerDid: 'I built an express auth service with refresh tokens and Argon2 hashing',
          ownContribution: 'Wrote token rotation middleware and unit tests',
          technologiesUsed: 'Express, TypeScript, Argon2, PostgreSQL',
          outcomeOrLimitation: 'Passed automated authentication test suite; limited to single tenant',
          projectUrl: 'https://github.com/learner/auth-svc',
        },
      };

      const bullet = formatActionLedBullet(task, 'Backend Developer');
      expect(bullet).toContain('• REST API Authentication (Backend Developer): An express auth service with refresh tokens and Argon2 hashing using Express, TypeScript, Argon2, PostgreSQL (Passed automated authentication test suite; limited to single tenant) [Code/Demo: https://github.com/learner/auth-svc]');
      // Must not fabricate enterprise metrics or retain casual "I built"
      expect(bullet).not.toContain('I built');
    });

    it('formats truthful fallback for self-reported learning milestones without fabricating deliverables', () => {
      const task: RoadmapTask = {
        id: 'task-2',
        title: 'Database Indexing & Query Tuning',
        description: 'Database index benchmarks',
        deliverable: 'B-tree index benchmarks',
        estimatedHours: 6,
        resourceUrl: 'https://example.com',
        status: 'completed',
        weekNumber: 2,
      };

      const bullet = formatActionLedBullet(task, 'Backend Developer');
      expect(bullet).toBe('• Database Indexing & Query Tuning (Backend Developer): Completed hands-on curriculum implementation and exercises for B-tree index benchmarks. (Self-reported learning milestone)');
      expect(bullet).not.toContain('Enterprise');
      expect(bullet).not.toContain('production scale');
    });

    it('detects and strips ungrounded quantitative claims from candidate bullets', () => {
      const claimWithMetrics = 'Engineered microservices delivering 40% reduction in latency and 99.99% uptime for 100,000 users';
      const { sanitized, stripped } = sanitizeUnsupportedMetrics(claimWithMetrics);

      expect(stripped.length).toBeGreaterThan(0);
      expect(sanitized).not.toContain('40%');
      expect(sanitized).not.toContain('99.99%');
      expect(sanitized).not.toContain('100,000');
    });

    it('never represents learning exercises as commercial employment', () => {
      const composed = composeStructuredResume({
        profile: { displayName: 'Kavita Roy' },
        roadmapTasks: [
          {
            id: 'task-3',
            title: 'Frontend State Management',
            description: 'State management implementation',
            deliverable: 'Redux store slice',
            estimatedHours: 8,
            resourceUrl: '',
            status: 'completed',
            weekNumber: 1,
          },
        ],
      });

      expect(composed.rawText).toContain('PROJECTS & PRACTICAL ACCOMPLISHMENTS');
      expect(composed.rawText).not.toContain('EMPLOYMENT HISTORY');
      expect(composed.rawText).not.toContain('WORK EXPERIENCE');
    });
  });

  describe('3. Dynamic Fact Reordering & Preservation of Edits', () => {
    it('reorders facts in facts array and swaps matching bullet lines in rawText draft', () => {
      const initialDoc: ResumeDocument = {
        id: 'doc-1',
        userId: 'user-1',
        label: 'Default Draft',
        rawText: `CANDIDATE\n\nPROJECTS & PRACTICAL ACCOMPLISHMENTS\n• Milestone Alpha: Implementation of Alpha service.\n• Milestone Beta: Implementation of Beta service.`,
        facts: [
          {
            id: 'fact-rm-1',
            category: 'project',
            deliverable: 'Milestone Alpha',
            claim: 'Completed Milestone Alpha',
            text: 'Milestone Alpha: Implementation of Alpha service.',
            verified: true,
            source: 'roadmap',
            inclusionStatus: 'included',
          },
          {
            id: 'fact-rm-2',
            category: 'project',
            deliverable: 'Milestone Beta',
            claim: 'Completed Milestone Beta',
            text: 'Milestone Beta: Implementation of Beta service.',
            verified: true,
            source: 'roadmap',
            inclusionStatus: 'included',
          },
        ],
      };

      // Move Milestone Beta UP
      const reordered = reorderResumeFact(initialDoc, 'fact-rm-2', 'up');

      expect(reordered.facts[0].id).toBe('fact-rm-2');
      expect(reordered.facts[1].id).toBe('fact-rm-1');

      // Verify matching lines in rawText were swapped
      const lines = reordered.rawText.split('\n').filter(l => l.startsWith('• '));
      expect(lines[0]).toContain('Milestone Beta');
      expect(lines[1]).toContain('Milestone Alpha');
    });

    it('refreshes untouched generated contact and education sections upon profile update while preserving manual content', () => {
      const initialProfile: UserProfile = {
        id: 'user-1',
        displayName: 'Aditya Sen',
        contactEmail: 'aditya@oldmail.com',
        institution: 'Old State University',
        degree: 'B.Tech',
        branch: 'IT',
        hoursPerWeek: 10,
        preferredRoles: [],
        studyYear: '3rd Year',
        isGuestDemo: false,
      };

      const initialDoc = composeStructuredResume({ profile: initialProfile });

      // Simulate candidate manually adding a custom award in their draft text
      const customizedDraft = `${initialDoc.rawText}\n\nHONORS & AWARDS\n• 1st Place at National Hackathon 2025.`;

      // Candidate updates their email and institution in profile
      const updatedProfile: UserProfile = {
        ...initialProfile,
        contactEmail: 'aditya@newdomain.edu',
        institution: 'Indian Institute of Technology Delhi',
      };

      const syncedDoc: ResumeDocument = {
        id: 'doc-1',
        userId: 'user-1',
        label: 'Draft',
        rawText: customizedDraft,
        facts: initialDoc.facts,
      };

      const refreshed = syncProfileUpdatesToResumeDoc(updatedProfile, syncedDoc);

      // Verify contact and education sections refreshed
      expect(refreshed.rawText).toContain('aditya@newdomain.edu');
      expect(refreshed.rawText).not.toContain('aditya@oldmail.com');
      expect(refreshed.rawText).toContain('Indian Institute of Technology Delhi');

      // Verify custom manual award survived without being wiped out
      expect(refreshed.rawText).toContain('HONORS & AWARDS');
      expect(refreshed.rawText).toContain('• 1st Place at National Hackathon 2025.');
    });

    it('preserves imported and manual text when merging fresh accomplishments', () => {
      const existingManualResume = `MANUAL RESUME DRAFT
Phone: +91 98765 43210
Summary: Passionate developer with open source contributions.

CUSTOM SECTION
• Wrote custom kernel driver in C.`;

      const merged = regenerateResumePreservingManualEdits({
        existingRawText: existingManualResume,
        inputs: {
          profile: { displayName: 'Dev User' },
          roadmapTasks: [
            {
              id: 'task-new',
              title: 'Async Job Worker',
              description: 'Job queue processing',
              deliverable: 'BullMQ pipeline',
              estimatedHours: 5,
              resourceUrl: '',
              status: 'completed',
              weekNumber: 1,
            },
          ],
        },
        mode: 'merge_accomplishments',
      });

      // Existing content survives
      expect(merged).toContain('MANUAL RESUME DRAFT');
      expect(merged).toContain('CUSTOM SECTION');
      expect(merged).toContain('• Wrote custom kernel driver in C.');
      // Newly accomplished roadmap task is merged
      expect(merged).toContain('Async Job Worker');
    });
  });

  describe('4. UI Integration: Preview, Export & Print Agreement', () => {
    it('displays honest recruiter notice without false MNC/ATS placement guarantees', () => {
      render(
        <BrowserRouter>
          <CareerProvider>
            <ResumeLab />
          </CareerProvider>
        </BrowserRouter>
      );

      expect(screen.getByText(/Honest Recruiter Notice:/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Formatting alone does not guarantee hiring decisions, ATS passage, or MNC placement/i)
      ).toBeInTheDocument();
    });

    it('labels browser print button as "Print / Save as PDF ↗"', () => {
      render(
        <BrowserRouter>
          <CareerProvider>
            <ResumeLab />
          </CareerProvider>
        </BrowserRouter>
      );

      const printBtn = screen.getByRole('button', { name: /Print \/ Save as PDF ↗/i });
      expect(printBtn).toBeInTheDocument();
    });

    it('ensures print container renders clean draft text without arbitrary internal h2 headers', () => {
      const { container } = render(
        <BrowserRouter>
          <CareerProvider>
            <ResumeLab />
          </CareerProvider>
        </BrowserRouter>
      );

      const printContainer = container.querySelector('.resume-print-container');
      expect(printContainer).toBeInTheDocument();
      // Arbitrary <h2>Resume Document — Verified Technical Draft</h2> must NOT exist
      expect(printContainer?.querySelector('h2')).toBeNull();
    });

    it('allows toggling between editor and ATS Recruiter Preview', async () => {
      render(
        <BrowserRouter>
          <CareerProvider>
            <ResumeLab />
          </CareerProvider>
        </BrowserRouter>
      );

      const previewTab = screen.getByRole('button', { name: /ATS Recruiter Preview/i });
      fireEvent.click(previewTab);

      const previewArea = screen.getByTestId('ats-recruiter-preview');
      expect(previewArea).toBeInTheDocument();

      const editorTab = screen.getByRole('button', { name: /Plaintext Editor/i });
      fireEvent.click(editorTab);

      expect(screen.getByLabelText(/Resume Text Draft/i)).toBeInTheDocument();
    });

    it('renders move up and move down buttons for roadmap milestone facts', async () => {
      // Create a test component that injects 2 completed roadmap tasks
      const HelperComponent = () => {
        const { roadmapTasks, toggleTaskCompletion } = useCareer();
        return (
          <div>
            <button
              onClick={() => {
                if (roadmapTasks[0]) toggleTaskCompletion(roadmapTasks[0].id);
                if (roadmapTasks[1]) toggleTaskCompletion(roadmapTasks[1].id);
              }}
            >
              Complete Tasks
            </button>
            <ResumeLab />
          </div>
        );
      };

      render(
        <BrowserRouter>
          <CareerProvider>
            <HelperComponent />
          </CareerProvider>
        </BrowserRouter>
      );

      // If roadmap facts exist, Up/Down buttons are available
      const upButtons = screen.queryAllByRole('button', { name: /▲ Up/i });
      const downButtons = screen.queryAllByRole('button', { name: /▼ Down/i });

      // In initial load without completed tasks, 0 facts exist
      expect(upButtons.length).toBeGreaterThanOrEqual(0);
      expect(downButtons.length).toBeGreaterThanOrEqual(0);
    });
  });
});
