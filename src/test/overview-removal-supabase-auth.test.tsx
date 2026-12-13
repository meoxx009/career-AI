/**
 * Supabase-mode authentication routing regression tests:
 *  - TEST E (Email Confirmation Required vs Immediate Session)
 *  - TEST F (Google OAuth redirectTo & Callback Restoration)
 * Isolated in a dedicated file with mocked supabaseClient so other suites run unmocked.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  locationAssignSpy: vi.fn(),
}));

vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    auth: {
      signUp: authMocks.signUp,
      signInWithPassword: authMocks.signInWithPassword,
      signInWithOAuth: authMocks.signInWithOAuth,
      getSession: authMocks.getSession,
      onAuthStateChange: authMocks.onAuthStateChange,
      signOut: authMocks.signOut,
      resetPasswordForEmail: authMocks.resetPasswordForEmail,
    },
  }),
  supabase: {
    auth: {
      signUp: authMocks.signUp,
      signInWithPassword: authMocks.signInWithPassword,
      signInWithOAuth: authMocks.signInWithOAuth,
      getSession: authMocks.getSession,
      onAuthStateChange: authMocks.onAuthStateChange,
      signOut: authMocks.signOut,
      resetPasswordForEmail: authMocks.resetPasswordForEmail,
    },
  },
}));

import { CareerProvider, useCareer } from '../context/CareerContext';
import { AppShell } from '../components/AppShell';

function RouterSpy() {
  const location = useLocation();
  const { isAuthenticated, authStatus, openAuthModal } = useCareer();
  return (
    <div>
      <span data-testid="sb-pathname">{location.pathname}</span>
      <span data-testid="sb-auth">{isAuthenticated ? 'true' : 'false'}</span>
      <span data-testid="sb-status">{authStatus}</span>
      <button type="button" data-testid="sb-open-intended" onClick={() => openAuthModal('signin', '/paths/builder')}>
        Open Intended
      </button>
    </div>
  );
}

function renderSupabaseApp(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <CareerProvider>
        <AppShell>
          <RouterSpy />
          <Routes>
            <Route path="/" element={<div>Landing Surface</div>} />
            <Route path="/dashboard" element={<div>Dashboard Surface</div>} />
            <Route path="/paths/builder" element={<div>Builder Surface</div>} />
            <Route path="/settings" element={<div>Settings Surface</div>} />
          </Routes>
        </AppShell>
      </CareerProvider>
    </MemoryRouter>
  );
}

describe('Supabase Auth Routing Contracts (Tests E2 & F)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    window.location.hash = '';
    window.location.search = '';

    authMocks.getSession.mockResolvedValue({ data: { session: null } });
    authMocks.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    authMocks.signOut.mockResolvedValue({ error: null });
  });

  it('TEST E (Confirmation Required): does NOT authenticate or redirect unverified user when Supabase signup returns session: null', async () => {
    authMocks.signUp.mockResolvedValueOnce({
      data: {
        user: { id: 'user-pending-verify', email: 'pending@example.com' },
        session: null,
      },
      error: null,
    });

    renderSupabaseApp('/');

    const header = await screen.findByRole('banner');
    const signUpBtn = within(header).getByRole('button', { name: /^sign up$/i });
    fireEvent.click(signUpBtn);

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/email address/i), {
      target: { value: 'pending@example.com' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^password/i), {
      target: { value: 'password123' },
    });
    fireEvent.change(within(dialog).getByLabelText(/confirm password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(authMocks.signUp).toHaveBeenCalledTimes(1);
      expect(within(dialog).getByText(/Check your email to confirm or sign in/i)).toBeInTheDocument();
    });

    // Must remain unauthenticated on '/' without redirecting to '/dashboard'
    expect(screen.getByTestId('sb-auth').textContent).toBe('false');
    expect(screen.getByTestId('sb-pathname').textContent).toBe('/');
  });

  it('TEST E (Immediate Session): authenticates and navigates to /dashboard when Supabase signup returns an active session', async () => {
    authMocks.signUp.mockResolvedValueOnce({
      data: {
        user: { id: 'user-verified-1', email: 'verified@example.com' },
        session: { access_token: 'tok-123', user: { id: 'user-verified-1', email: 'verified@example.com' } },
      },
      error: null,
    });

    renderSupabaseApp('/');

    const header = await screen.findByRole('banner');
    fireEvent.click(within(header).getByRole('button', { name: /^sign up$/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/email address/i), {
      target: { value: 'verified@example.com' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^password/i), {
      target: { value: 'password123' },
    });
    fireEvent.change(within(dialog).getByLabelText(/confirm password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByTestId('sb-auth').textContent).toBe('true');
      expect(screen.getByTestId('sb-pathname').textContent).toBe('/dashboard');
    });
  });

  it('TEST F: Google OAuth defaults redirectTo to /dashboard on Landing and preserves safe intended routes', async () => {
    authMocks.signInWithOAuth.mockResolvedValue({ data: {}, error: null });

    renderSupabaseApp('/');
    const header = await screen.findByRole('banner');
    fireEvent.click(within(header).getByRole('button', { name: /^log in$/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /continue with google/i }));

    await waitFor(() => {
      expect(authMocks.signInWithOAuth).toHaveBeenCalledTimes(1);
    });
    const firstCall = authMocks.signInWithOAuth.mock.calls[0][0];
    expect(firstCall.options.redirectTo).toBe(`${window.location.origin}/dashboard`);
    expect(sessionStorage.getItem('career_ai_intended_navigation')).toBe('/dashboard');

    // Now test explicit intended destination preservation
    fireEvent.click(screen.getByTestId('sb-open-intended'));
    const dialog2 = screen.getByRole('dialog');
    fireEvent.click(within(dialog2).getByRole('button', { name: /continue with google/i }));

    await waitFor(() => {
      expect(authMocks.signInWithOAuth).toHaveBeenCalledTimes(2);
    });
    const secondCall = authMocks.signInWithOAuth.mock.calls[1][0];
    expect(secondCall.options.redirectTo).toBe(`${window.location.origin}/paths/builder`);
  });

  it('TEST F (OAuth Callback): restoring an OAuth callback session on / defaults to /dashboard when no intended route exists', async () => {
    window.location.hash = '#access_token=oauth-token&type=magiclink';
    authMocks.getSession.mockResolvedValueOnce({
      data: {
        session: {
          access_token: 'oauth-token',
          user: { id: 'oauth-user-1', email: 'oauth@example.com', user_metadata: {} },
        },
      },
    });

    renderSupabaseApp('/');

    await waitFor(() => {
      expect(screen.getByTestId('sb-auth').textContent).toBe('true');
      expect(screen.getByTestId('sb-pathname').textContent).toBe('/dashboard');
    });
  });
});
