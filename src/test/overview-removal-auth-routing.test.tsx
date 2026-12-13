/**
 * Regression test suite for Overview removal from authenticated navigation,
 * post-auth Dashboard routing, BrandMark navigation, and preservation of all
 * existing features (Tests A-D, E1, G-J).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { CareerProvider, useCareer } from '../context/CareerContext';
import { AppShell } from '../components/AppShell';
import { Landing } from '../pages/Landing';
import { Dashboard } from '../pages/Dashboard';
import { Paths } from '../pages/Paths';
import { Roadmap } from '../pages/Roadmap';
import { Practice } from '../pages/Practice';
import { Assessment } from '../pages/Assessment';
import { ResumeLab } from '../pages/ResumeLab';
import { Settings } from '../pages/Settings';
import { PathBuilder } from '../pages/PathBuilder';
import { STORAGE_KEY } from '../context/careerConstants';

const EXPECTED_AUTHENTICATED_NAV = [
  'Dashboard',
  'Paths',
  'Roadmap',
  'Practice',
  'Assessment',
  'Resume Lab',
  'Settings',
];

const EXPECTED_ROUTE_ORDER = [
  '/dashboard',
  '/paths',
  '/roadmap',
  '/practice',
  '/assessment',
  '/resume',
  '/settings',
];

function LocationSpy() {
  const location = useLocation();
  const { isAuthenticated, user, selectedRoleId, roadmapTasks, loadRahulDemo, setSelectedRoleId, signIn, signOut, openAuthModal } = useCareer();
  return (
    <div>
      <span data-testid="current-pathname">{location.pathname}</span>
      <span data-testid="auth-flag">{isAuthenticated ? `auth:${user?.id}` : 'anon'}</span>
      <span data-testid="role-flag">{selectedRoleId ?? 'none'}</span>
      <span data-testid="task-count">{roadmapTasks.length}</span>
      <button type="button" data-testid="spy-load-demo" onClick={() => loadRahulDemo()}>
        Spy Load Demo
      </button>
      <button type="button" data-testid="spy-activate-role-2" onClick={() => setSelectedRoleId(2)}>
        Spy Activate Role 2
      </button>
      <button type="button" data-testid="spy-signin-a" onClick={() => signIn('alice@test.edu', 'password123')}>
        Spy SignIn A
      </button>
      <button type="button" data-testid="spy-signin-b" onClick={() => signIn('bob@test.edu', 'password123')}>
        Spy SignIn B
      </button>
      <button type="button" data-testid="spy-signout" onClick={() => signOut()}>
        Spy SignOut
      </button>
      <button type="button" data-testid="spy-open-intended" onClick={() => openAuthModal('signin', '/paths/builder')}>
        Spy Open Intended
      </button>
    </div>
  );
}

function renderApp(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <CareerProvider>
        <AppShell>
          <LocationSpy />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/paths" element={<Paths />} />
            <Route path="/paths/builder" element={<PathBuilder />} />
            <Route path="/roadmap" element={<Roadmap />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/assessment" element={<Assessment />} />
            <Route path="/resume" element={<ResumeLab />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </AppShell>
      </CareerProvider>
    </MemoryRouter>
  );
}

describe('Overview Removal & Post-Authentication Routing (Tests A-D, E1, G-J)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('TEST A: Public Landing loads with CareerAI logo, Log In, Sign Up, and intact public content', () => {
    renderApp('/');

    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: /careerai home/i })).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: /^log in$/i })).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: /^sign up$/i })).toBeInTheDocument();
    expect(within(header).queryByRole('navigation', { name: /primary navigation/i })).not.toBeInTheDocument();

    expect(screen.getByText(/FIND YOUR/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /explore the demo/i })).toBeInTheDocument();
  });

  it('TEST B: Desktop primary navigation renders exact 7-entry order without Overview and navigates to each route', () => {
    renderApp('/dashboard');

    const desktopNav = screen.getByRole('navigation', { name: /primary navigation/i });
    const links = within(desktopNav).getAllByRole('link');
    expect(links.map(l => l.textContent?.trim())).toEqual(EXPECTED_AUTHENTICATED_NAV);
    expect(within(desktopNav).queryByRole('link', { name: /^overview$/i })).not.toBeInTheDocument();

    EXPECTED_AUTHENTICATED_NAV.forEach((label, idx) => {
      const link = within(desktopNav).getByRole('link', { name: label });
      expect(link.getAttribute('href')).toBe(EXPECTED_ROUTE_ORDER[idx]);
      fireEvent.click(link);
      expect(screen.getByTestId('current-pathname').textContent).toBe(EXPECTED_ROUTE_ORDER[idx]);
      expect(link.className).toContain('active');
    });
  });

  it('TEST C: Mobile drawer renders exact 7-entry order without Overview, navigates, and closes cleanly', () => {
    renderApp('/dashboard');

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const mobileNav = screen.getByRole('navigation', { name: /mobile primary navigation/i });
    const navLabels = within(mobileNav).getAllByRole('link').map(l => l.textContent?.trim());

    expect(navLabels.slice(0, EXPECTED_AUTHENTICATED_NAV.length)).toEqual(EXPECTED_AUTHENTICATED_NAV);
    expect(within(mobileNav).queryByRole('link', { name: /^overview$/i })).not.toBeInTheDocument();

    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Roadmap' }));
    expect(screen.getByTestId('current-pathname').textContent).toBe('/roadmap');
    expect(screen.queryByRole('dialog', { name: /mobile navigation/i })).not.toBeInTheDocument();
  });

  it('TEST D: Email login from public Landing Page redirects user to /dashboard and hides Overview', async () => {
    renderApp('/');

    const header = screen.getByRole('banner');
    fireEvent.click(within(header).getByRole('button', { name: /^log in$/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/email address/i), {
      target: { value: 'student@example.com' },
    });
    fireEvent.change(within(dialog).getByLabelText(/password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-flag').textContent).toContain('auth:local-user-student_example_com');
      expect(screen.getByTestId('current-pathname').textContent).toBe('/dashboard');
    });

    const desktopNav = screen.getByRole('navigation', { name: /primary navigation/i });
    expect(within(desktopNav).getAllByRole('link').map(l => l.textContent?.trim())).toEqual(EXPECTED_AUTHENTICATED_NAV);
    expect(within(desktopNav).queryByRole('link', { name: /^overview$/i })).not.toBeInTheDocument();
  });

  it('TEST E (Session Established): Completing signup from public Landing navigates directly to /dashboard when authenticated session exists', async () => {
    renderApp('/');

    const header = screen.getByRole('banner');
    fireEvent.click(within(header).getByRole('button', { name: /^sign up$/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/email address/i), {
      target: { value: 'newlearner@example.com' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^password/i), {
      target: { value: 'password123' },
    });
    fireEvent.change(within(dialog).getByLabelText(/confirm password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-flag').textContent).toContain('auth:local-user-newlearner_example_com');
      expect(screen.getByTestId('current-pathname').textContent).toBe('/dashboard');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('TEST G: All 7 core internal routes continue loading properly', () => {
    const routeExpectations: Array<{ route: string; matcher: RegExp }> = [
      { route: '/dashboard', matcher: /NEXT BEST ACTION/i },
      { route: '/paths', matcher: /CAREER PATH COMPARISON/i },
      { route: '/roadmap', matcher: /Small steps\./i },
      { route: '/practice', matcher: /PRACTICE ROOM/i },
      { route: '/assessment', matcher: /CHOOSE WHAT YOU WANT TO ASSESS/i },
      { route: '/resume', matcher: /RESUME INTEGRITY LAB/i },
      { route: '/settings', matcher: /SETTINGS & PRIVACY/i },
    ];

    for (const item of routeExpectations) {
      const { unmount } = renderApp(item.route);
      expect(screen.getByText(item.matcher)).toBeInTheDocument();
      unmount();
    }
  });

  it('TEST H: BrandMark navigates authenticated users to /dashboard and public/guest visitors to /', async () => {
    // Public visitor on /dashboard clicks BrandMark -> returns to /
    const { container } = renderApp('/dashboard');
    const getHeader = () => container.querySelector('header.site-header') as HTMLElement;
    const publicBrand = within(getHeader()).getByRole('link', { name: /careerai home/i });
    expect(publicBrand.getAttribute('href')).toBe('/');
    fireEvent.click(publicBrand);
    expect(screen.getByTestId('current-pathname').textContent).toBe('/');

    // Authenticated user on /paths clicks BrandMark -> returns to /dashboard
    fireEvent.click(screen.getByTestId('spy-signin-a'));
    await waitFor(() => {
      expect(screen.getByTestId('current-pathname').textContent).toBe('/dashboard');
    });

    const desktopNav = screen.getByRole('navigation', { name: /primary navigation/i });
    fireEvent.click(within(desktopNav).getByRole('link', { name: 'Paths' }));
    expect(screen.getByTestId('current-pathname').textContent).toBe('/paths');

    const authBrand = within(getHeader()).getByRole('link', { name: /careerai home/i });
    expect(authBrand.getAttribute('href')).toBe('/dashboard');
    fireEvent.click(authBrand);
    expect(screen.getByTestId('current-pathname').textContent).toBe('/dashboard');
  });

  it('TEST I & J: Intended navigation, Sign Out, account switching, guest/demo mode, and user data persistence remain intact', async () => {
    renderApp('/');

    // Intended navigation priority overrides default /dashboard fallback
    fireEvent.click(screen.getByTestId('spy-open-intended'));
    expect(sessionStorage.getItem('career_ai_intended_navigation')).toBe('/paths/builder');
    fireEvent.click(screen.getByTestId('spy-signin-a'));

    await waitFor(() => {
      expect(screen.getByTestId('current-pathname').textContent).toBe('/paths/builder');
    });
    expect(sessionStorage.getItem('career_ai_intended_navigation')).toBeNull();

    // Activate Frontend Developer for User A and verify tasks created
    fireEvent.click(screen.getByTestId('spy-activate-role-2'));
    await waitFor(() => {
      expect(screen.getByTestId('role-flag').textContent).toBe('2');
      expect(Number(screen.getByTestId('task-count').textContent)).toBeGreaterThanOrEqual(2);
    });

    // Sign out clears User A session & state
    fireEvent.click(screen.getByTestId('spy-signout'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-flag').textContent).toBe('anon');
      expect(screen.getByTestId('role-flag').textContent).toBe('none');
    });

    // Switch to User B -> User B does not inherit User A's path
    fireEvent.click(screen.getByTestId('spy-signin-b'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-flag').textContent).toContain('bob_test_edu');
      expect(screen.getByTestId('role-flag').textContent).toBe('none');
    });

    // Sign out -> Load Demo works cleanly in guest localStorage without Overview in nav
    fireEvent.click(screen.getByTestId('spy-signout'));
    fireEvent.click(screen.getByTestId('spy-load-demo'));
    await waitFor(() => {
      expect(screen.getByTestId('role-flag').textContent).toBe('1');
      expect(localStorage.getItem(STORAGE_KEY)).toContain('"isGuestDemo":true');
    });
  });
});
