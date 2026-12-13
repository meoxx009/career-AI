import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import { CareerProvider, useCareer } from '../context/CareerContext';
import { AppShell } from '../components/AppShell';
import { Paths } from '../pages/Paths';
import { Roadmap } from '../pages/Roadmap';
import { Landing } from '../pages/Landing';
import { LocalProfileRepository } from '../lib/repositories/profileRepository';
import { LocalRoadmapRepository } from '../lib/repositories/roadmapRepository';
import { LocalInterviewRepository } from '../lib/repositories/interviewRepository';
import { CAREER_CATALOGUE } from '../data/careerCatalogue';
import { STORAGE_KEY } from '../context/careerConstants';

const EXPECTED_NAV_ORDER = [
  'Dashboard',
  'Paths',
  'Roadmap',
  'Practice',
  'Assessment',
  'Resume Lab',
  'Settings',
];

function AuthHelper() {
  const {
    user,
    isAuthenticated,
    signIn,
    signOut,
    selectedRoleId,
    selectedRoleSlug,
    hasSelectedRole,
    roadmapTasks,
    persistenceStatus,
    retryLastSave,
    setSelectedRoleId,
    toggleTaskCompletion,
    loadRahulDemo,
  } = useCareer();

  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? `auth:${user?.id}` : 'guest'}</span>
      <span data-testid="active-role-id">{selectedRoleId ?? 'none'}</span>
      <span data-testid="active-role-slug">{selectedRoleSlug}</span>
      <span data-testid="has-selected-role">{hasSelectedRole ? 'true' : 'false'}</span>
      <span data-testid="tasks-count">{roadmapTasks.length}</span>
      <span data-testid="first-task-status">{roadmapTasks[0]?.status ?? 'none'}</span>
      <span data-testid="persistence-status">{persistenceStatus}</span>
      <button type="button" data-testid="signin-a" onClick={() => signIn('alice@test.edu', 'password123')}>
        Sign In A
      </button>
      <button type="button" data-testid="signin-b" onClick={() => signIn('bob@test.edu', 'password123')}>
        Sign In B
      </button>
      <button type="button" data-testid="signout" onClick={() => signOut()}>
        Sign Out
      </button>
      <button type="button" data-testid="retry-save" onClick={() => retryLastSave()}>
        Retry Save
      </button>
      <button type="button" data-testid="activate-frontend" onClick={() => setSelectedRoleId(2)}>
        Activate Frontend
      </button>
      <button type="button" data-testid="activate-data" onClick={() => setSelectedRoleId(3)}>
        Activate Data
      </button>
      <button
        type="button"
        data-testid="toggle-first-task"
        onClick={() => {
          if (roadmapTasks[0]) {
            toggleTaskCompletion(roadmapTasks[0].id);
          }
        }}
      >
        Toggle First Task
      </button>
      <button type="button" data-testid="load-demo" onClick={() => loadRahulDemo()}>
        Load Demo
      </button>
      <Link to="/roadmap" data-testid="goto-roadmap">
        Go Roadmap
      </Link>
      <Link to="/paths" data-testid="goto-paths">
        Go Paths
      </Link>
    </div>
  );
}

function renderWorkflow(initialRoute = '/paths') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <CareerProvider>
        <AppShell>
          <AuthHelper />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/dashboard" element={<div>Dashboard View</div>} />
            <Route path="/paths" element={<Paths />} />
            <Route path="/paths/builder" element={<div>Path Builder View</div>} />
            <Route path="/roadmap" element={<Roadmap />} />
            <Route path="/practice" element={<div>Practice View</div>} />
            <Route path="/assessment" element={<div>Assessment View</div>} />
            <Route path="/resume" element={<div>Resume Lab View</div>} />
            <Route path="/settings" element={<div>Settings View</div>} />
          </Routes>
        </AppShell>
      </CareerProvider>
    </MemoryRouter>
  );
}

describe('Navigation Reorganization & Critical Path/Roadmap Persistence Audit (Tests A–J)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('TEST A: renders exact canonical navigation order on desktop and mobile while keeping public landing isolated', () => {
    renderWorkflow('/dashboard');

    const desktopNav = screen.getByRole('navigation', { name: /primary navigation/i });
    const desktopLabels = within(desktopNav).getAllByRole('link').map(el => el.textContent?.trim());
    expect(desktopLabels).toEqual(EXPECTED_NAV_ORDER);
    expect(within(desktopNav).queryByRole('link', { name: /^overview$/i })).not.toBeInTheDocument();

    const dashboardLink = within(desktopNav).getByRole('link', { name: 'Dashboard' });
    expect(dashboardLink.className).toContain('active');

    // Open mobile drawer and verify identical order
    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const mobileNav = screen.getByRole('navigation', { name: /mobile primary navigation/i });
    const mobileLinks = within(mobileNav).getAllByRole('link').map(el => el.textContent?.trim());
    expect(mobileLinks.slice(0, EXPECTED_NAV_ORDER.length)).toEqual(EXPECTED_NAV_ORDER);
    expect(within(mobileNav).queryByRole('link', { name: /^overview$/i })).not.toBeInTheDocument();

    // Public landing page must not expose internal navigation
    const landingRender = renderWorkflow('/');
    const banner = landingRender.getAllByRole('banner').slice(-1)[0];
    expect(within(banner).queryByRole('navigation', { name: /primary navigation/i })).not.toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: /^log in$/i })).toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: /^sign up$/i })).toBeInTheDocument();
  });

  it('TEST B: path preview does not activate roadmap until explicit activation, then Roadmap shows exact activated path', async () => {
    renderWorkflow('/paths');

    fireEvent.click(screen.getByTestId('signin-a'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toContain('auth:local-user-alice_test_edu');
    });

    // Apply profile signal for Frontend via Paths customizer
    fireEvent.click(screen.getByRole('button', { name: /customize profile & interests/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Frontend$/i }));
    fireEvent.click(screen.getByRole('button', { name: /apply & view updated directions/i }));

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /inspect 5-phase curriculum breakdown/i }).length).toBeGreaterThan(0);
    });

    // Previewing a direction opens breakdown without changing active target role
    expect(screen.getByTestId('has-selected-role').textContent).toBe('false');
    const inspectBtns = screen.getAllByRole('button', { name: /inspect 5-phase curriculum breakdown/i });
    fireEvent.click(inspectBtns[0]);
    expect(screen.getByTestId('has-selected-role').textContent).toBe('false');

    // Explicit activation sets active path
    const activateBtn = screen.getByRole('button', { name: /activate for roadmap/i });
    fireEvent.click(activateBtn);

    await waitFor(() => {
      expect(screen.getByTestId('has-selected-role').textContent).toBe('true');
    });
    const activatedId = Number(screen.getByTestId('active-role-id').textContent);
    const expectedPath = CAREER_CATALOGUE.find(p => p.numericId === activatedId)!;

    // Navigate to Roadmap and verify exact activated path is displayed
    fireEvent.click(screen.getByTestId('goto-roadmap'));
    await waitFor(() => {
      expect(screen.getByText(new RegExp(`TARGET PATH / ${expectedPath.title.toUpperCase()}`, 'i'))).toBeInTheDocument();
    });
  });

  it('TEST C & D: Curated Resource click, tab return, and full refresh preserve activated path and roadmap progress', async () => {
    const firstRender = renderWorkflow('/roadmap');

    fireEvent.click(screen.getByTestId('signin-a'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toContain('auth:local-user-alice_test_edu');
    });

    // Explicitly activate Frontend Developer (roleId = 2)
    fireEvent.click(screen.getByTestId('activate-frontend'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(screen.getByText(/TARGET PATH \/ FRONTEND DEVELOPER/i)).toBeInTheDocument();
    });

    // Complete the first milestone
    const completeBtns = screen.getAllByRole('button', { name: /mark .* as completed/i });
    fireEvent.click(completeBtns[0]);
    await waitFor(() => {
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });

    // Verify Curated Resource anchor uses safe external new-tab attributes & valid HTTPS URL
    const resourceLinks = screen.getAllByRole('link', { name: /curated resource/i });
    expect(resourceLinks.length).toBeGreaterThan(0);
    for (const link of resourceLinks) {
      const href = link.getAttribute('href') || '';
      expect(href).toMatch(/^https:\/\//);
      expect(href).not.toContain('careerai.local');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }

    // Click external Curated Resource and simulate leaving/returning to browser tab
    fireEvent.click(resourceLinks[0]);
    fireEvent(document, new Event('visibilitychange'));
    fireEvent(window, new Event('focus'));

    expect(screen.getByTestId('active-role-id').textContent).toBe('2');
    expect(screen.getByText(/TARGET PATH \/ FRONTEND DEVELOPER/i)).toBeInTheDocument();
    expect(screen.queryByText(/Choose a career direction to see your path/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('first-task-status').textContent).toBe('completed');

    // TEST D: Full browser refresh (unmount & remount) and restore session
    firstRender.unmount();

    renderWorkflow('/roadmap');
    fireEvent.click(screen.getByTestId('signin-a'));

    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
      expect(screen.getByText(/TARGET PATH \/ FRONTEND DEVELOPER/i)).toBeInTheDocument();
    });
  });

  it('TEST E: resolves active role from targetRoleSlug when targetRoleId is absent and preserves in-memory selection on transient hydration error', async () => {
    // Seed profile with only targetRoleSlug (e.g. FK fallback scenario)
    const profRepo = new LocalProfileRepository();
    await profRepo.upsertProfile({
      id: 'local-user-alice_test_edu',
      displayName: 'Alice Slug',
      branch: 'CS',
      studyYear: '3rd Year',
      hoursPerWeek: 10,
      preferredRoles: [],
      isGuestDemo: false,
      targetRoleSlug: 'data-analyst',
    });

    const first = renderWorkflow('/roadmap');
    fireEvent.click(screen.getByTestId('signin-a'));

    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('3');
      expect(screen.getByText(/TARGET PATH \/ DATA ANALYST/i)).toBeInTheDocument();
    });

    // Simulate transient read error during refetch: existing in-memory selection must NOT be wiped
    vi.spyOn(LocalProfileRepository.prototype, 'getProfile').mockResolvedValueOnce({
      data: null,
      error: 'Temporary read timeout',
    });
    fireEvent.click(screen.getByTestId('activate-frontend'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
    });

    first.unmount();
  });

  it('TEST F: User isolation — User A state never leaks to User B or guest storage on sign out', async () => {
    const interviewRepo = new LocalInterviewRepository();
    await interviewRepo.saveInterviewSession({
      id: 'iv-user-a-1',
      userId: 'local-user-alice_test_edu',
      roleId: 2,
      mode: 'behavioural',
      questionId: 'if01',
      questionPrompt: 'Prompt A',
      answerText: 'Alice private transcript',
      feedback: {
        questionId: 'if01',
        criteriaResults: [],
        metCount: 0,
        totalCount: 1,
        percentage: 0,
        strengths: [],
        missingPoints: [],
        nextAction: '',
        caveat: '',
        evaluatedAt: '2026-10-01',
      },
      savedAt: '2026-10-01',
    });

    renderWorkflow('/roadmap');

    // User A signs in, activates Frontend (2), completes task 1
    fireEvent.click(screen.getByTestId('signin-a'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toContain('local-user-alice_test_edu');
    });

    fireEvent.click(screen.getByTestId('activate-frontend'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(Number(screen.getByTestId('tasks-count').textContent)).toBeGreaterThanOrEqual(2);
      expect(screen.getByTestId('persistence-status').textContent).toBe('saved');
    });
    fireEvent.click(screen.getByTestId('toggle-first-task'));
    await waitFor(() => {
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });

    // User A signs out -> active role & tasks cleared in memory; guest localStorage must not contain Alice's role
    fireEvent.click(screen.getByTestId('signout'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toBe('guest');
      expect(screen.getByTestId('has-selected-role').textContent).toBe('false');
      expect(screen.getByTestId('active-role-id').textContent).toBe('none');
      expect(screen.getByTestId('tasks-count').textContent).toBe('0');
    });

    // Guest interview query must NOT see User A's private transcript
    const guestInterviews = await interviewRepo.getInterviewSessions('guest-learner');
    expect(guestInterviews.data?.some(s => s.answerText.includes('Alice private transcript'))).toBe(false);

    // User B signs in -> starts clean without inheriting User A's role or tasks
    fireEvent.click(screen.getByTestId('signin-b'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toContain('local-user-bob_test_edu');
      expect(screen.getByTestId('has-selected-role').textContent).toBe('false');
      expect(screen.getByTestId('tasks-count').textContent).toBe('0');
    });
    const bobInterviews = await interviewRepo.getInterviewSessions('local-user-bob_test_edu');
    expect(bobInterviews.data).toHaveLength(0);

    // Sign out User B and sign back in as User A -> User A's Frontend role & completed task return intact
    fireEvent.click(screen.getByTestId('signout'));
    fireEvent.click(screen.getByTestId('signin-a'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });
  });

  it('TEST G: switching between multiple paths preserves each path roadmap and progress independently', async () => {
    renderWorkflow('/roadmap');

    fireEvent.click(screen.getByTestId('signin-a'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toContain('local-user-alice_test_edu');
    });

    // Activate Path A: Frontend Developer (2) and complete first task
    fireEvent.click(screen.getByTestId('activate-frontend'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(Number(screen.getByTestId('tasks-count').textContent)).toBeGreaterThanOrEqual(2);
      expect(screen.getByTestId('persistence-status').textContent).toBe('saved');
    });
    fireEvent.click(screen.getByTestId('toggle-first-task'));
    await waitFor(() => {
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });

    // Switch to Path B: Data Analyst (3) -> must load Data Analyst tasks (not Frontend tasks), initially todo
    fireEvent.click(screen.getByTestId('activate-data'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('3');
      expect(screen.getByText(/TARGET PATH \/ DATA ANALYST/i)).toBeInTheDocument();
      expect(screen.getByTestId('first-task-status').textContent).toBe('todo');
    });

    // Switch back to Path A: Frontend Developer (2) -> completed task is restored!
    fireEvent.click(screen.getByTestId('activate-frontend'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(screen.getByText(/TARGET PATH \/ FRONTEND DEVELOPER/i)).toBeInTheDocument();
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });
  });

  it('TEST H: Guest and Demo modes work without contaminating authenticated user storage', async () => {
    const first = renderWorkflow('/roadmap');

    // Guest activates Data Analyst (3) and completes first task
    fireEvent.click(screen.getByTestId('activate-data'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('3');
      expect(Number(screen.getByTestId('tasks-count').textContent)).toBeGreaterThanOrEqual(2);
      expect(screen.getByTestId('persistence-status').textContent).toBe('saved');
      expect(screen.getByText(/TARGET PATH \/ DATA ANALYST/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('toggle-first-task'));
    await waitFor(() => {
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });

    // Verify guest storage key saved and no authenticated user keys created
    const guestRaw = localStorage.getItem(STORAGE_KEY);
    expect(guestRaw).toContain('"selectedRoleId":3');
    expect(localStorage.getItem('career_ai_profile_local-user-alice_test_edu')).toBeNull();

    // Reload as guest -> Data Analyst selection & completion survive
    first.unmount();
    renderWorkflow('/roadmap');
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('3');
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });

    // Load Rahul Demo works cleanly
    fireEvent.click(screen.getByTestId('load-demo'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('1');
    });
  });

  it('TEST I: Persistence failure keeps active selection/tasks in memory, reports failed status, and Retry recovers', async () => {
    renderWorkflow('/roadmap');

    fireEvent.click(screen.getByTestId('signin-a'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toContain('local-user-alice_test_edu');
    });

    const saveSpy = vi
      .spyOn(LocalRoadmapRepository.prototype, 'saveRoadmapTasks')
      .mockResolvedValueOnce({ data: null, error: '503 Simulated Outage' });

    fireEvent.click(screen.getByTestId('activate-frontend'));

    await waitFor(() => {
      expect(screen.getByTestId('persistence-status').textContent).toBe('failed');
      // Selection & tasks remain intact in memory
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(screen.getByText(/TARGET PATH \/ FRONTEND DEVELOPER/i)).toBeInTheDocument();
      expect(screen.getByText(/Save Pending:/i)).toBeInTheDocument();
    });

    saveSpy.mockRestore();

    fireEvent.click(screen.getByTestId('retry-save'));
    await waitFor(() => {
      expect(screen.getByTestId('persistence-status').textContent).toBe('saved');
      expect(screen.queryByText(/Save Pending:/i)).not.toBeInTheDocument();
    });
  });

  it('TEST J: Prerequisite locking, dependent unlocking on completion, re-locking on uncompletion, and non-duplication on repeated saves', async () => {
    renderWorkflow('/roadmap');

    fireEvent.click(screen.getByTestId('activate-frontend'));
    await waitFor(() => {
      expect(screen.getByTestId('active-role-id').textContent).toBe('2');
      expect(Number(screen.getByTestId('tasks-count').textContent)).toBeGreaterThanOrEqual(2);
      expect(screen.getByTestId('persistence-status').textContent).toBe('saved');
    });

    const initialCount = Number(screen.getByTestId('tasks-count').textContent);
    expect(initialCount).toBeGreaterThanOrEqual(2);

    // Second task should be locked while first task is todo
    const lockedBtns = screen.getAllByRole('button', { name: /cannot complete .* prerequisite incomplete/i });
    expect(lockedBtns.length).toBeGreaterThan(0);
    expect(lockedBtns[0]).toBeDisabled();

    // Complete first task -> second task unlocks
    fireEvent.click(screen.getByTestId('toggle-first-task'));
    await waitFor(() => {
      expect(screen.getByTestId('first-task-status').textContent).toBe('completed');
    });

    const unlockedBtns = screen.getAllByRole('button', { name: /mark .* as completed/i });
    expect(unlockedBtns.length).toBeGreaterThan(0);

    // Uncomplete first task -> second task re-locks, and task count never duplicates
    fireEvent.click(screen.getByTestId('toggle-first-task'));
    await waitFor(() => {
      expect(screen.getByTestId('first-task-status').textContent).toBe('todo');
      expect(Number(screen.getByTestId('tasks-count').textContent)).toBe(initialCount);
      expect(screen.getAllByRole('button', { name: /cannot complete .* prerequisite incomplete/i }).length).toBeGreaterThan(0);
    });
  });

  it('TEST K: contains ambient glow blooms inside .ambient-layer and preserves header alignment classes across fresh and demo modes', async () => {
    const { container } = renderWorkflow('/dashboard');

    const appContainer = container.querySelector('.app-container');
    expect(appContainer).not.toBeNull();

    const ambientLayer = appContainer?.querySelector(':scope > .ambient-layer');
    expect(ambientLayer).not.toBeNull();
    expect(ambientLayer?.querySelector('.ambient-top')).not.toBeNull();
    expect(ambientLayer?.querySelector('.ambient-bottom')).not.toBeNull();

    const header = screen.getByRole('banner');
    expect(header.classList.contains('site-header')).toBe(true);
    expect(header.classList.contains('site-header--demo')).toBe(false);
    expect(header.querySelector('.header-actions')).not.toBeNull();

    const desktopNav = screen.getByRole('navigation', { name: /primary navigation/i });
    const desktopLabels = within(desktopNav).getAllByRole('link').map(el => el.textContent?.trim());
    expect(desktopLabels).toEqual(EXPECTED_NAV_ORDER);

    // Enable demo mode and verify demo header modifier + responsive mobile drawer actions
    fireEvent.click(screen.getByTestId('load-demo'));
    await waitFor(() => {
      expect(header.classList.contains('site-header--demo')).toBe(true);
      expect(header.querySelector('.header-demo-reset')).not.toBeNull();
      expect(header.querySelector('.header-profile-link')).not.toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const mobileDialog = screen.getByRole('dialog', { name: /mobile navigation/i });
    expect(within(mobileDialog).getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(within(mobileDialog).getByRole('button', { name: /reset demo data/i })).toBeInTheDocument();
  });
});
