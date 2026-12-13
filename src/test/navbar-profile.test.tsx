import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import { CareerProvider, useCareer } from '../context/CareerContext';
import { AppShell } from '../components/AppShell';

// Helper component to sign in a test user from within tests
const AuthController: React.FC = () => {
  const { signIn, signOut, isAuthenticated } = useCareer();
  return (
    <div style={{ padding: '10px' }}>
      <span data-testid="auth-state">{isAuthenticated ? 'authenticated' : 'unauthenticated'}</span>
      <button
        data-testid="test-signin-btn"
        onClick={() => signIn('priya.sharma@test.edu', 'password123')}
      >
        Test Sign In
      </button>
      <button data-testid="test-signout-btn" onClick={() => signOut()}>
        Test Sign Out
      </button>
      <Link to="/" data-testid="test-goto-landing">
        Go Landing
      </Link>
    </div>
  );
};

function renderAppWithShell(initialRoute: string = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <CareerProvider>
        <AppShell>
          <Routes>
            <Route
              path="/"
              element={
                <div>
                  <h1>Landing Page</h1>
                  <AuthController />
                </div>
              }
            />
            <Route
              path="/dashboard"
              element={
                <div>
                  <h1>Dashboard</h1>
                  <AuthController />
                </div>
              }
            />
            <Route path="/onboarding" element={<h1>Onboarding Flow</h1>} />
            <Route path="/profile/edit" element={<h1>Full Profile Edit Page</h1>} />
          </Routes>
        </AppShell>
      </CareerProvider>
    </MemoryRouter>
  );
}

describe('Navbar Profile Experience & Authentication States', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('A. Unauthenticated State', () => {
    it('renders only CareerAI branding and Log In / Sign Up actions in landing navbar', () => {
      renderAppWithShell('/');

      const header = screen.getByRole('banner');
      const headerScope = within(header);

      expect(headerScope.getByRole('link', { name: /careerai home/i })).toBeInTheDocument();

      const logInBtn = headerScope.getByRole('button', { name: /^log in$/i });
      const signUpBtn = headerScope.getByRole('button', { name: /^sign up$/i });
      expect(logInBtn).toBeInTheDocument();
      expect(signUpBtn).toBeInTheDocument();
      expect(logInBtn.className).toContain('button-secondary');
      expect(signUpBtn.className).toContain('button-primary');

      for (const removedLabel of [
        'Overview',
        'Paths',
        'Assessment',
        'Roadmap',
        'Practice',
        'Resume Lab',
        'Dashboard',
        'Settings',
        'Find my direction',
      ]) {
        expect(headerScope.queryByText(new RegExp(removedLabel, 'i'))).not.toBeInTheDocument();
      }
      expect(headerScope.queryByRole('button', { name: /open navigation menu/i })).not.toBeInTheDocument();
    });

    it('opens AuthModal in signup mode when clicking Sign Up on landing page', () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByRole('button', { name: /^sign up$/i }));

      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByText(/Create Your Account/i)).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Confirm Password/i)).toBeInTheDocument();
    });

    it('opens AuthModal in signin mode when clicking Log In on landing page', () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));

      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByText(/Sign In to CareerAI/i)).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Email Address/i)).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Password/i)).toBeInTheDocument();
    });

    it('preserves full internal navigation links and actions on internal routes', () => {
      renderAppWithShell('/dashboard');

      const header = screen.getByRole('banner');
      const headerScope = within(header);

      for (const internalLabel of [
        'Dashboard',
        'Paths',
        'Roadmap',
        'Practice',
        'Assessment',
        'Resume Lab',
        'Settings',
      ]) {
        expect(headerScope.getByRole('link', { name: internalLabel })).toBeInTheDocument();
      }
      expect(headerScope.queryByRole('link', { name: /^overview$/i })).not.toBeInTheDocument();

      expect(headerScope.getByRole('link', { name: /^profile$/i })).toBeInTheDocument();
      expect(headerScope.getByRole('button', { name: /sign in to careerai/i })).toBeInTheDocument();
      expect(headerScope.getByRole('button', { name: /open navigation menu/i })).toBeInTheDocument();
    });
  });

  describe('B. Authenticated State & Profile Trigger', () => {
    it('replaces auth buttons with the profile trigger without exposing internal nav on landing', async () => {
      renderAppWithShell('/');

      // Initially unauthenticated
      expect(screen.getByRole('button', { name: /^log in$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^sign up$/i })).toBeInTheDocument();

      // Sign in user
      fireEvent.click(screen.getByTestId('test-signin-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
      });

      // Return to Landing (/) to verify authenticated landing navbar behavior
      fireEvent.click(screen.getByTestId('test-goto-landing'));

      // Auth buttons are replaced by profile trigger
      expect(screen.queryByRole('button', { name: /^log in$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^sign up$/i })).not.toBeInTheDocument();

      const profileTrigger = screen.getByRole('button', { name: /user profile menu/i });
      expect(profileTrigger).toBeInTheDocument();

      // Internal navigation remains absent from landing navbar
      const headerScope = within(screen.getByRole('banner'));
      expect(headerScope.queryByRole('link', { name: /find my direction/i })).not.toBeInTheDocument();
      expect(headerScope.queryByRole('link', { name: /dashboard/i })).not.toBeInTheDocument();
    });

    it('opens profile popover on clicking profile trigger and displays view mode details', async () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByTestId('test-signin-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
      });

      const profileTrigger = screen.getByTestId('navbar-profile-trigger');

      // Popover is closed initially
      expect(screen.queryByTestId('navbar-profile-popover')).not.toBeInTheDocument();

      // Click to open popover
      fireEvent.click(profileTrigger);

      const popover = screen.getByTestId('navbar-profile-popover');
      expect(popover).toBeInTheDocument();

      // Verifies view mode elements
      expect(screen.getByText(/Active Account · Synced/i)).toBeInTheDocument();
      expect(screen.getByText(/Target Career:/i)).toBeInTheDocument();
      expect(screen.getByTestId('navbar-edit-btn')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /full profile & curriculum settings/i })).toBeInTheDocument();
      expect(screen.getByTestId('navbar-signout-btn')).toBeInTheDocument();
    });
  });

  describe('C. Edit Mode & Inline Validation', () => {
    it('switches to edit mode, validates required fields, and prevents saving empty name', async () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByTestId('test-signin-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
      });

      // Open profile popover
      fireEvent.click(screen.getByTestId('navbar-profile-trigger'));

      // Click Edit
      fireEvent.click(screen.getByTestId('navbar-edit-btn'));

      // Header indicates edit mode
      expect(screen.getByText(/EDIT DETAILS/i)).toBeInTheDocument();

      const nameInput = screen.getByLabelText(/FULL NAME \*/i) as HTMLInputElement;
      expect(nameInput).toBeInTheDocument();

      const emailInput = screen.getByLabelText(/EMAIL ADDRESS \(ACCOUNT ID\)/i) as HTMLInputElement;
      expect(emailInput).toBeDisabled();

      // Clear name to test validation
      fireEvent.change(nameInput, { target: { value: '   ' } });
      fireEvent.click(screen.getByTestId('navbar-save-btn'));

      expect(screen.getByText(/full name is required/i)).toBeInTheDocument();
    });

    it('cancels edit mode and discards uncommitted changes', async () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByTestId('test-signin-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
      });

      fireEvent.click(screen.getByTestId('navbar-profile-trigger'));
      fireEvent.click(screen.getByTestId('navbar-edit-btn'));

      const nameInput = screen.getByLabelText(/FULL NAME \*/i) as HTMLInputElement;
      fireEvent.change(nameInput, { target: { value: 'Draft Temporary Name' } });

      // Click Cancel
      fireEvent.click(screen.getByTestId('navbar-cancel-btn'));

      // Switched back to view mode without saving
      expect(screen.queryByText(/EDIT DETAILS/i)).not.toBeInTheDocument();
      expect(screen.getByTestId('navbar-edit-btn')).toBeInTheDocument();
    });

    it('saves updated details, updates trigger label, and switches back to view mode', async () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByTestId('test-signin-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
      });

      fireEvent.click(screen.getByTestId('navbar-profile-trigger'));
      fireEvent.click(screen.getByTestId('navbar-edit-btn'));

      const nameInput = screen.getByLabelText(/FULL NAME \*/i) as HTMLInputElement;
      fireEvent.change(nameInput, { target: { value: 'Priya Verma' } });

      const locationInput = screen.getByLabelText(/LOCATION PREFERENCE/i) as HTMLInputElement;
      fireEvent.change(locationInput, { target: { value: 'Bengaluru, India' } });

      fireEvent.click(screen.getByTestId('navbar-save-btn'));

      await waitFor(() => {
        // Back to view mode
        expect(screen.queryByText(/EDIT DETAILS/i)).not.toBeInTheDocument();
        expect(screen.getByText('Bengaluru, India')).toBeInTheDocument();
      });

      // Profile trigger button reflects new name
      const profileTrigger = screen.getByTestId('navbar-profile-trigger');
      expect(profileTrigger.textContent).toContain('Priya Verma');
    });
  });

  describe('D. Sign-Out Behavior & Keyboard Accessibility', () => {
    it('signing out from the profile popover clears session and restores Log In and Sign Up options', async () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByTestId('test-signin-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
      });

      // Return to Landing (/) so signing out restores Landing Log In / Sign Up buttons
      fireEvent.click(screen.getByTestId('test-goto-landing'));

      // Open popover
      fireEvent.click(screen.getByTestId('navbar-profile-trigger'));

      // Click Sign Out inside popover
      const signOutBtn = screen.getByTestId('navbar-signout-btn');
      fireEvent.click(signOutBtn);

      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('unauthenticated');
      });

      // Profile popover is closed
      expect(screen.queryByRole('dialog', { name: /account details and settings/i })).not.toBeInTheDocument();

      // Log In and Sign Up buttons are restored
      expect(screen.getByRole('button', { name: /^log in$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^sign up$/i })).toBeInTheDocument();
    });

    it('pressing Escape key closes the profile popover', async () => {
      renderAppWithShell('/');

      fireEvent.click(screen.getByTestId('test-signin-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
      });

      fireEvent.click(screen.getByRole('button', { name: /user profile menu/i }));
      expect(screen.getByRole('dialog', { name: /account details and settings/i })).toBeInTheDocument();

      // Press Escape
      fireEvent.keyDown(window, { key: 'Escape' });

      expect(screen.queryByRole('dialog', { name: /account details and settings/i })).not.toBeInTheDocument();
    });
  });

  describe('E. Sticky Authenticated / Internal Header Scoping & Layering', () => {
    it('applies site-header--sticky on internal routes and keeps nav order & active route intact', () => {
      render(
        <MemoryRouter initialEntries={['/roadmap']}>
          <CareerProvider>
            <AppShell>
              <Routes>
                <Route path="/dashboard" element={<h1>Dashboard</h1>} />
                <Route path="/paths" element={<h1>Paths</h1>} />
                <Route path="/roadmap" element={<h1>Roadmap</h1>} />
                <Route path="/practice" element={<h1>Practice</h1>} />
                <Route path="/assessment" element={<h1>Assessment</h1>} />
                <Route path="/resume" element={<h1>Resume Lab</h1>} />
                <Route path="/settings" element={<h1>Settings</h1>} />
              </Routes>
            </AppShell>
          </CareerProvider>
        </MemoryRouter>
      );

      const header = screen.getByRole('banner');
      expect(header.className).toContain('site-header');
      expect(header.className).toContain('site-header--sticky');

      const nav = within(header).getByRole('navigation', { name: /primary navigation/i });
      const links = within(nav).getAllByRole('link');
      expect(links.map((link) => link.textContent)).toEqual([
        'Dashboard',
        'Paths',
        'Roadmap',
        'Practice',
        'Assessment',
        'Resume Lab',
        'Settings',
      ]);
      expect(within(nav).getByRole('link', { name: 'Roadmap' }).className).toContain('active');
    });

    it('does not apply site-header--sticky on public landing route (/)', () => {
      renderAppWithShell('/');

      const header = screen.getByRole('banner');
      expect(header.className).toContain('site-header');
      expect(header.className).not.toContain('site-header--sticky');
    });

    it('keeps mobile drawer openable and layered above sticky header in CSS', () => {
      renderAppWithShell('/dashboard');

      const menuBtn = screen.getByRole('button', { name: /open navigation menu/i });
      fireEvent.click(menuBtn);
      expect(screen.getByRole('dialog', { name: /mobile navigation/i })).toBeInTheDocument();

      const css = readFileSync(resolve(process.cwd(), 'src/styles/globals.css'), 'utf8');
      expect(css).toMatch(/\.site-header--sticky\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;[^}]*z-index:\s*50;/s);
      expect(css).toMatch(/\.mobile-nav-backdrop\s*\{[^}]*z-index:\s*998;/s);
      expect(css).toMatch(/\.mobile-nav-drawer\s*\{[^}]*z-index:\s*999;/s);
      expect(css).toMatch(/\.policy-modal-backdrop\s*\{[^}]*z-index:\s*1100;/s);
      expect(css).toMatch(/\.toast\s*\{[^}]*z-index:\s*100;/s);
    });
  });
});
