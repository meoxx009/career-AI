/**
 * Section 13 Regression Suite (Tests 01-17):
 *  - Landing Step cards & Career Suggestion cards preservation + ordering
 *  - Liquid Glass Trust & Privacy modals on public Landing Page
 *  - Focus restoration, Escape/backdrop/Back to website close, scroll lock
 *  - Preservation of Settings footer link, internal footer links, direct legal routes,
 *    scoped CSS rules, and reduced-motion preferences
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CareerProvider } from '../context/CareerContext';
import { AppShell } from '../components/AppShell';
import { Landing } from '../pages/Landing';
import { Dashboard } from '../pages/Dashboard';
import { Settings } from '../pages/Settings';
import { Terms, Privacy, AiSafety } from '../pages/LegalPage';

const GLOBALS_CSS = readFileSync(resolve(process.cwd(), 'src/styles/globals.css'), 'utf-8');

function LocationTracker() {
  const location = useLocation();
  return <span data-testid="route-pathname">{location.pathname + location.hash}</span>;
}

function renderWithRoutes(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <CareerProvider>
        <AppShell>
          <LocationTracker />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/ai-safety" element={<AiSafety />} />
            <Route path="/safety" element={<AiSafety />} />
          </Routes>
        </AppShell>
      </CareerProvider>
    </MemoryRouter>
  );
}

describe('Landing Page Refinement & Liquid Glass Trust/Privacy Modals (Tests 01-17)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    vi.restoreAllMocks();
  });

  it('TEST 01: Starting Point cards render all three existing steps without clipping', () => {
    const { container } = renderWithRoutes('/');
    const cards = container.querySelectorAll('.starting-card');
    expect(cards.length).toBe(3);

    expect(screen.getByText('STEP 01')).toBeInTheDocument();
    expect(screen.getByText('STEP 02')).toBeInTheDocument();
    expect(screen.getByText('STEP 03')).toBeInTheDocument();
    expect(screen.getByText(/Discover your/i)).toBeInTheDocument();
    expect(screen.getByText(/Build a realistic/i)).toBeInTheDocument();
    expect(screen.getByText(/Turn practice/i)).toBeInTheDocument();
  });

  it('TEST 02 & TEST 03: Career cards render all three suggestions in exact order inside .path-grid', () => {
    const { container } = renderWithRoutes('/');
    const pathGrid = container.querySelector('.paths .path-grid');
    expect(pathGrid).not.toBeNull();

    const cards = Array.from(pathGrid!.querySelectorAll('article.path-card'));
    expect(cards.length).toBe(3);
    expect(cards[0].className).toContain('featured-card');
    expect(cards[0].textContent).toContain('BACKEND DEVELOPER');
    expect(cards[1].className).toContain('cotton-card');
    expect(cards[1].textContent).toContain('DATA ANALYST');
    expect(cards[2].className).toContain('natural-card');
    expect(cards[2].textContent).toContain('FRONTEND DEVELOPER');
  });

  it('TEST 04: Clicking "How we use your data" opens full policy popup without changing URL', () => {
    renderWithRoutes('/');
    const footer = screen.getByRole('contentinfo');
    fireEvent.click(within(footer).getByRole('button', { name: /how we use your data/i }));

    expect(screen.getByTestId('route-pathname').textContent).toBe('/');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 2, name: /how we use your data/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/1\. Local-First Guest Storage:/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/10\. Disclosed P1 Boundary:/i)).toBeInTheDocument();
  });

  it('TEST 05: Clicking "Terms of Use" opens Terms modal with full existing Terms content and keeps URL /', () => {
    renderWithRoutes('/');
    const footer = screen.getByRole('contentinfo');
    fireEvent.click(within(footer).getByRole('button', { name: /terms of use/i }));

    expect(screen.getByTestId('route-pathname').textContent).toBe('/');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 2, name: /terms of use/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/It does not promise jobs, salaries, admission, or certification/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/01\./i)).toBeInTheDocument();
    expect(within(dialog).getByText(/09\./i)).toBeInTheDocument();
  });

  it('TEST 06: Clicking "Privacy & Data" opens Privacy modal with existing Privacy content and keeps URL /', () => {
    renderWithRoutes('/');
    const footer = screen.getByRole('contentinfo');
    fireEvent.click(within(footer).getByRole('button', { name: /privacy & data/i }));

    expect(screen.getByTestId('route-pathname').textContent).toBe('/');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 2, name: /privacy & data policy/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/browser's local storage/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Local Storage and Account Persistence/i)).toBeInTheDocument();
  });

  it('TEST 07: Clicking "AI Safety" opens AI Safety modal with existing AI Safety content and keeps URL /', () => {
    renderWithRoutes('/');
    const footer = screen.getByRole('contentinfo');
    fireEvent.click(within(footer).getByRole('button', { name: /ai safety/i }));

    expect(screen.getByTestId('route-pathname').textContent).toBe('/');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 2, name: /ai safety & ethical contract/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/All core features function completely offline using pure deterministic algorithms/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Resume Truthfulness/i)).toBeInTheDocument();
  });

  it('TEST 08, TEST 09 & TEST 10: Closes cleanly via top-right X button, "Back to website", Escape, and outer backdrop only', () => {
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    Object.defineProperty(window, 'scrollY', { value: 420, configurable: true });

    renderWithRoutes('/');
    const footer = screen.getByRole('contentinfo');
    const termsBtn = within(footer).getByRole('button', { name: /terms of use/i });

    // TEST 08: Close via top-right close button and restore scroll position
    fireEvent.click(termsBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close policy modal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 420, behavior: 'auto' });

    // TEST 09: Close via Back to website button
    fireEvent.click(termsBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /back to website/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // TEST 10: Escape closes modal; backdrop click closes only when target === currentTarget
    fireEvent.click(termsBtn);
    const dialog = screen.getByRole('dialog');
    const modalGlass = dialog.querySelector('.policy-modal-glass')!;
    fireEvent.click(modalGlass);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(dialog);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(termsBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('TEST 11 & TEST 12: Restores keyboard focus to trigger button and locks/restores background scroll', async () => {
    renderWithRoutes('/');
    const footer = screen.getByRole('contentinfo');
    const privacyBtn = within(footer).getByRole('button', { name: /privacy & data/i });

    privacyBtn.focus();
    expect(document.activeElement).toBe(privacyBtn);

    fireEvent.click(privacyBtn);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.position).toBe('fixed');
    expect(document.documentElement.style.overflow).toBe('hidden');

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: /close policy modal/i }));
    });

    // Tab wraps within modal
    const backBtn = screen.getByRole('button', { name: /back to website/i });
    backBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /close policy modal/i }));

    fireEvent.click(backBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(document.body.style.position).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.activeElement).toBe(privacyBtn);
  });

  it('TEST 13 & TEST 14: Settings footer link navigates normally, and internal footer keeps route links', () => {
    const landingRender = renderWithRoutes('/');
    const landingFooter = within(landingRender.container.querySelector('footer.site-footer')!);
    const settingsLink = landingFooter.getByRole('link', { name: /^settings$/i });
    fireEvent.click(settingsLink);
    expect(screen.getByTestId('route-pathname').textContent).toBe('/settings');
    expect(screen.getByRole('heading', { level: 1, name: /settings & privacy/i })).toBeInTheDocument();

    // On internal routes (/settings or /dashboard), footer renders normal route links for policies (no modal buttons)
    const internalFooter = within(landingRender.container.querySelector('footer.site-footer')!);
    expect(internalFooter.getByRole('link', { name: /how we use your data/i }).getAttribute('href')).toBe('/settings#privacy');
    expect(internalFooter.getByRole('link', { name: /terms of use/i }).getAttribute('href')).toBe('/terms');
    expect(internalFooter.getByRole('link', { name: /privacy & data/i }).getAttribute('href')).toBe('/privacy');
    expect(internalFooter.getByRole('link', { name: /ai safety/i }).getAttribute('href')).toBe('/ai-safety');
  });

  it('TEST 15: Direct legal routes (/terms, /privacy, /ai-safety, /safety) continue rendering full content', () => {
    for (const [route, expectedHeading] of [
      ['/terms', /terms of service/i],
      ['/privacy', /privacy & data policy/i],
      ['/ai-safety', /ai safety & ethical contract/i],
      ['/safety', /ai safety & ethical contract/i],
    ] as const) {
      const { unmount } = renderWithRoutes(route);
      expect(screen.getByRole('heading', { level: 1, name: expectedHeading })).toBeInTheDocument();
      unmount();
    }
  });

  it('TEST 16 & TEST 17: Active globals.css includes compact step cards, 18px .path-grid gap, Liquid Glass modal responsive rules, and reduced-motion support', () => {
    expect(GLOBALS_CSS).toMatch(/\.starting-card\s*\{[^}]*padding:\s*26px 24px;[^}]*min-height:\s*292px;/s);
    expect(GLOBALS_CSS).toMatch(/\.paths\s+\.path-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*1fr;[^}]*gap:\s*18px;/s);
    expect(GLOBALS_CSS).toContain('.policy-modal-glass');
    expect(GLOBALS_CSS).toContain('backdrop-filter: blur(18px) saturate(120%)');
    expect(GLOBALS_CSS).toMatch(/@media\s*\(max-width:\s*650px\)[\s\S]*\.policy-modal-glass/);
    expect(GLOBALS_CSS).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });

  it('TEST 18: Public Landing, policy modals, and legal pages exclude product creation/update dates while preserving Version 1.0 (MVP)', () => {
    const landingRender = renderWithRoutes('/');
    expect(landingRender.container.textContent).toContain('© CareerAI. Built for clearer next steps.');
    expect(landingRender.container.textContent).not.toMatch(/©\s*202\d/);
    expect(landingRender.container.textContent).not.toMatch(/Last updated:/i);
    expect(landingRender.container.textContent).not.toMatch(/\bBuilt by Team\b|\bDeveloped by Team\b/i);

    const footer = screen.getByRole('contentinfo');
    for (const label of [/terms of use/i, /privacy & data/i, /ai safety/i]) {
      fireEvent.click(within(footer).getByRole('button', { name: label }));
      const dialog = screen.getByRole('dialog');
      expect(dialog.textContent).toContain('Version 1.0 (MVP)');
      expect(dialog.textContent).not.toMatch(/Last updated:/i);
      expect(dialog.textContent).not.toMatch(/October 2026/i);
      fireEvent.click(screen.getByRole('button', { name: /back to website/i }));
    }
    landingRender.unmount();

    for (const route of ['/terms', '/privacy', '/ai-safety']) {
      const { container, unmount } = renderWithRoutes(route);
      expect(container.textContent).toContain('Version 1.0 (MVP)');
      expect(container.textContent).not.toMatch(/Last updated:/i);
      expect(container.textContent).not.toMatch(/October 2026/i);
      unmount();
    }
  });
});
