import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { CareerProvider } from '../context/CareerContext';
import { Paths } from '../pages/Paths';
import { PathBuilder } from '../pages/PathBuilder';
import { BranchingPathTree } from '../components/BranchingPathTree';
import { CAREER_CATALOGUE } from '../data/careerCatalogue';
import type { UserProfile } from '../types';
import type { PathRecommendation } from '../lib/pathRecommendations';

function renderPathsWithRoute(initialRoute = '/paths', profileOverrides: Partial<UserProfile> = {}) {
  // Setup localStorage with test state if needed
  if (Object.keys(profileOverrides).length > 0) {
    localStorage.setItem(
      'career_ai_state_v3',
      JSON.stringify({
        hasSelectedRole: Boolean(profileOverrides.targetRoleId),
        selectedRoleId: profileOverrides.targetRoleId || null,
        profile: {
          id: 'test-user',
          displayName: 'Test Learner',
          hoursPerWeek: 10,
          ...profileOverrides,
        },
      })
    );
  }

  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <CareerProvider>
        <Routes>
          <Route path="/paths" element={<Paths />} />
          <Route path="/paths/builder" element={<PathBuilder />} />
        </Routes>
      </CareerProvider>
    </MemoryRouter>
  );
}

describe('Prompt 5: Animated Branching Paths, Card Removal & Selection Contract', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  describe('1. Unwanted Starter Cards Removal', () => {
    it('does not display unconditional Backend/Frontend/Data Analyst starter section on /paths', () => {
      renderPathsWithRoute('/paths', {
        interests: ['cybersecurity'],
      });

      // Verification: The old static section heading "STARTER CAREER PATHS" does NOT exist
      expect(screen.queryByText(/STARTER CAREER PATHS/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Explore 3 foundational engineering & data directions/i)).not.toBeInTheDocument();
    });

    it('does not display unconditional starter section on /paths/builder in fresh state', () => {
      renderPathsWithRoute('/paths/builder');

      // In state A (fresh/no role selected), calm role selection prompt is rendered with all 33 paths
      expect(screen.getByRole('heading', { name: /CHOOSE A CAREER DIRECTION TO SEE YOUR PATH/i })).toBeInTheDocument();
      // Old hardcoded starter section is absent
      expect(screen.queryByText(/STARTER CAREER PATHS/i)).not.toBeInTheDocument();
    });

    it('keeps canonical roles (Backend ID 1, Frontend ID 2, Data Analyst ID 3) fully functional in CAREER_CATALOGUE', () => {
      const backendRole = CAREER_CATALOGUE.find(p => p.numericId === 1);
      const frontendRole = CAREER_CATALOGUE.find(p => p.numericId === 2);
      const dataRole = CAREER_CATALOGUE.find(p => p.numericId === 3);

      expect(backendRole).toBeDefined();
      expect(backendRole?.slug).toBe('backend-developer');
      expect(frontendRole).toBeDefined();
      expect(frontendRole?.slug).toBe('frontend-developer');
      expect(dataRole).toBeDefined();
      expect(dataRole?.slug).toBe('data-analyst');
    });
  });

function makeRec(data: Partial<PathRecommendation> & { id: string; title: string; cataloguePathId: number; cataloguePathSlug: string }): PathRecommendation {
  return {
    badge: 'Recommended',
    pathType: 'career_role',
    category: 'software_engineering',
    curriculumAvailable: true,
    requirementsAvailable: true,
    canExplore: true,
    exploreHref: `/paths/${data.cataloguePathSlug}`,
    alignedRoleId: data.cataloguePathId,
    whySuggested: 'Default recommendation rationale',
    contributingInputs: [],
    inputsEvaluated: [],
    requirementsEvaluated: [],
    evidenceFound: [],
    stillUnknown: [],
    unknowns: [],
    nextAction: 'Review curriculum',
    prerequisiteSkills: [],
    prerequisites: [],
    estimatedCurriculum: [],
    disclaimer: 'Guidance only',
    catalogueSlug: data.cataloguePathSlug,
    ...data,
  } as PathRecommendation;
}

  describe('2. Primary Option Capping & Invariant Preservation', () => {
    it('caps recommendations to at most three primary options when no explicit targets exist', () => {
      const mockRecommendations: PathRecommendation[] = [
        makeRec({ id: 'rec-1', title: 'Backend Developer', cataloguePathId: 1, cataloguePathSlug: 'backend-developer', badge: 'Top', category: 'software_engineering', whySuggested: 'Reason 1' }),
        makeRec({ id: 'rec-2', title: 'Frontend Developer', cataloguePathId: 2, cataloguePathSlug: 'frontend-developer', badge: 'Top', category: 'software_engineering', whySuggested: 'Reason 2' }),
        makeRec({ id: 'rec-3', title: 'Data Analyst', cataloguePathId: 3, cataloguePathSlug: 'data-analyst', badge: 'Top', category: 'data_ai', whySuggested: 'Reason 3' }),
        makeRec({ id: 'rec-4', title: 'DevOps Engineer', cataloguePathId: 4, cataloguePathSlug: 'devops-engineer', badge: 'Alternative', category: 'software_engineering', whySuggested: 'Reason 4' }),
        makeRec({ id: 'rec-5', title: 'UI/UX Designer', cataloguePathId: 5, cataloguePathSlug: 'ui-ux-designer', badge: 'Alternative', category: 'design_product', whySuggested: 'Reason 5' }),
        makeRec({ id: 'rec-6', title: 'Cloud Architect', cataloguePathId: 6, cataloguePathSlug: 'cloud-architect', badge: 'Alternative', category: 'software_engineering', whySuggested: 'Reason 6' }),
      ];

      const profile: UserProfile = {
        id: 'test',
        displayName: 'Test',
        hoursPerWeek: 10,
        learnerStage: 'undergraduate',
        targetRoleId: null,
        preferredRoleIds: [],
        interests: ['programming'],
      } as unknown as UserProfile;

      render(
        <MemoryRouter>
          <BranchingPathTree
            profile={profile}
            recommendations={mockRecommendations}
            selectedRoleId={null}
            onActivateRole={vi.fn()}
          />
        </MemoryRouter>
      );

      // Verify at most 3 role leaf nodes are rendered
      const exploreButtons = screen.getAllByRole('button', { name: /Inspect 5-Phase Curriculum Breakdown/i });
      expect(exploreButtons).toHaveLength(3);
    });

    it('never hides explicit target roles even when multiple explicit selections exist (e.g. 4 explicit roles)', () => {
      const mockRecommendations: PathRecommendation[] = [
        makeRec({ id: 'rec-1', title: 'Backend Developer', cataloguePathId: 1, cataloguePathSlug: 'backend-developer', badge: 'Top', category: 'software_engineering', whySuggested: 'Reason 1' }),
        makeRec({ id: 'rec-2', title: 'Frontend Developer', cataloguePathId: 2, cataloguePathSlug: 'frontend-developer', badge: 'Top', category: 'software_engineering', whySuggested: 'Reason 2' }),
        makeRec({ id: 'rec-3', title: 'Data Analyst', cataloguePathId: 3, cataloguePathSlug: 'data-analyst', badge: 'Top', category: 'data_ai', whySuggested: 'Reason 3' }),
        makeRec({ id: 'rec-4', title: 'DevOps Engineer', cataloguePathId: 4, cataloguePathSlug: 'devops-engineer', badge: 'Alternative', category: 'software_engineering', whySuggested: 'Reason 4' }),
      ];

      const profile: UserProfile = {
        id: 'test',
        displayName: 'Test',
        hoursPerWeek: 10,
        learnerStage: 'undergraduate',
        targetRoleId: 1,
        preferredRoleIds: [1, 2, 3, 4], // 4 explicit targets!
        interests: ['software'],
      } as unknown as UserProfile;

      render(
        <MemoryRouter>
          <BranchingPathTree
            profile={profile}
            recommendations={mockRecommendations}
            selectedRoleId={null}
            onActivateRole={vi.fn()}
          />
        </MemoryRouter>
      );

      // Invariant: all 4 explicit selections must be represented
      const exploreButtons = screen.getAllByRole('button', { name: /Inspect 5-Phase Curriculum Breakdown/i });
      expect(exploreButtons).toHaveLength(4);
    });
  });

  describe('3. Node Behavior, Previewing & Role Activation', () => {
    it('clicking explore button previews curriculum breakdown below without modifying active roadmap role', () => {
      const onActivateMock = vi.fn();
      const mockRecommendations: PathRecommendation[] = [
        makeRec({ id: 'rec-1', title: 'Backend Developer', cataloguePathId: 1, cataloguePathSlug: 'backend-developer', badge: 'Top', category: 'software_engineering', whySuggested: 'Reason 1' }),
        makeRec({ id: 'rec-2', title: 'Frontend Developer', cataloguePathId: 2, cataloguePathSlug: 'frontend-developer', badge: 'Top', category: 'software_engineering', whySuggested: 'Reason 2' }),
      ];

      const profile: UserProfile = {
        id: 'test',
        displayName: 'Test',
        hoursPerWeek: 10,
        learnerStage: 'undergraduate',
        targetRoleId: null, // No active target initially
        preferredRoleIds: [],
        interests: ['fullstack'],
      } as unknown as UserProfile;

      render(
        <MemoryRouter>
          <BranchingPathTree
            profile={profile}
            recommendations={mockRecommendations}
            selectedRoleId={null}
            onActivateRole={onActivateMock}
          />
        </MemoryRouter>
      );

      // Initially no active role overview is selected (prompting selection)
      expect(screen.getByText(/Select a Career Direction Above/i)).toBeInTheDocument();

      // Click to inspect Frontend Developer
      const frontendExploreBtn = screen.getByRole('button', { name: /Inspect 5-Phase Curriculum Breakdown ▼ Frontend Developer/i });
      fireEvent.click(frontendExploreBtn);

      // Overview directly below opens with Frontend Developer
      expect(screen.getByText(/Frontend Developer Curriculum Breakdown/i)).toBeInTheDocument();
      // onActivateRole has NOT been called (previewing only)
      expect(onActivateMock).not.toHaveBeenCalled();

      // Now click "Activate for Roadmap →"
      const activateBtn = screen.getByRole('button', { name: /Activate for Roadmap →/i });
      fireEvent.click(activateBtn);

      // onActivateRole is called explicitly with Frontend Developer (ID 2)
      expect(onActivateMock).toHaveBeenCalledWith(2, 'Frontend Developer');
    });

    it('role leaf node contains canonical title, single-line description, up to 3 skills, and evidence in Why accordion', () => {
      const mockRecommendations: PathRecommendation[] = [
        makeRec({
          id: 'rec-1',
          title: 'Backend Developer',
          cataloguePathId: 1,
          cataloguePathSlug: 'backend-developer',
          badge: 'High Match',
          category: 'software_engineering',
          whySuggested: 'Based on your interest in server systems and API architecture.',
          evidenceFound: ['Interest: backend', 'Interest: databases'],
        }),
      ];

      const profile: UserProfile = {
        id: 'test',
        displayName: 'Test',
        hoursPerWeek: 10,
        learnerStage: 'undergraduate',
        targetRoleId: 1,
        preferredRoleIds: [1],
        interests: ['backend', 'databases'],
      } as unknown as UserProfile;

      render(
        <MemoryRouter>
          <BranchingPathTree
            profile={profile}
            recommendations={mockRecommendations}
            selectedRoleId={1}
            onActivateRole={vi.fn()}
          />
        </MemoryRouter>
      );

      // Canonical title
      expect(screen.getByRole('heading', { name: 'Backend Developer' })).toBeInTheDocument();

      // Up to 3 skills from actual catalogue
      expect(screen.getAllByText('REST APIs').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('SQL').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Programming language').length).toBeGreaterThanOrEqual(1);

      // "Why this direction?" accordion toggle
      const whyToggle = screen.getByRole('button', { name: /Why this direction\?/i });
      expect(whyToggle).toHaveAttribute('aria-expanded', 'false');

      fireEvent.click(whyToggle);
      expect(whyToggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText(/Based on your interest in server systems and API architecture\./i)).toBeInTheDocument();
      expect(screen.getByText(/Evidence found:/i)).toBeInTheDocument();
      expect(screen.getByText(/Interest: backend • Interest: databases/i)).toBeInTheDocument();
    });
  });

  describe('4. Secondary Intentional Catalogue Action & Empty State', () => {
    it('renders secondary intentional catalogue action below the tree', () => {
      renderPathsWithRoute('/paths', {
        targetRoleId: 1,
        interests: ['backend'],
      });

      expect(screen.getByText(/Want to explore beyond these recommended directions\?/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Browse Full 33-Career Catalogue →/i })).toBeInTheDocument();
    });

    it('renders concise customization invitation when no applied direction signals exist', () => {
      renderPathsWithRoute('/paths', {
        learnerStage: 'undergraduate',
        degree: '',
        branch: '',
        interests: [],
        targetRoleId: undefined,
      });

      expect(screen.getByText(/Choose a Target Role or Add Interests/i)).toBeInTheDocument();
      expect(screen.getByText(/No applied direction signals yet\./i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Configure Profile Signals/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Browse 33-Career Catalogue →/i })).toBeInTheDocument();
    });
  });
});
