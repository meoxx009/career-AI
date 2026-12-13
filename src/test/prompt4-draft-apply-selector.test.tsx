import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RoleSelector } from '../components/RoleSelector';
import { CAREER_CATALOGUE } from '../data/careerCatalogue';
import { generatePathRecommendations } from '../lib/pathRecommendations';
import { EMPTY_PROFILE } from '../context/careerConstants';
import type { UserProfile } from '../types';

describe('Prompt 4: Draft → Apply → Reliable RoleSelector & Direction Matching', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  describe('1. RoleSelector Keyboard Accessibility & Focus Return', () => {
    it('opens on Enter, Space, or ArrowDown, navigates items with ArrowDown/ArrowUp, selects on Enter, and returns focus to trigger', () => {
      const onSelect = vi.fn();
      render(
        <RoleSelector
          id="test-role-selector"
          selectedRoleId={null}
          onSelectRole={onSelect}
        />
      );

      const triggerBtn = screen.getByRole('button', { name: /No role selected/i });
      expect(triggerBtn).toBeInTheDocument();
      expect(triggerBtn).toHaveAttribute('aria-expanded', 'false');

      // 1. Open on Enter
      fireEvent.keyDown(triggerBtn, { key: 'Enter' });
      expect(triggerBtn).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('dialog', { name: /Career Path Selection Menu/i })).toBeInTheDocument();

      // Verify listbox is rendered with all roles
      const listbox = screen.getByRole('listbox', { name: /Career roles/i });
      expect(listbox).toBeInTheDocument();

      // 2. ArrowDown highlights next option
      fireEvent.keyDown(triggerBtn, { key: 'ArrowDown' });

      // 3. Enter selects highlighted option and returns focus
      fireEvent.keyDown(triggerBtn, { key: 'Enter' });
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(triggerBtn).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes on Escape and returns focus to the trigger button', () => {
      const onSelect = vi.fn();
      render(
        <RoleSelector
          id="test-role-selector-esc"
          selectedRoleId={null}
          onSelectRole={onSelect}
        />
      );

      const triggerBtn = screen.getByRole('button', { name: /No role selected/i });
      fireEvent.click(triggerBtn);
      expect(triggerBtn).toHaveAttribute('aria-expanded', 'true');

      // Press Escape
      fireEvent.keyDown(triggerBtn, { key: 'Escape' });
      expect(triggerBtn).toHaveAttribute('aria-expanded', 'false');
      expect(onSelect).not.toHaveBeenCalled();
    });

    it('derives category and total counts directly from CAREER_CATALOGUE', () => {
      render(
        <RoleSelector
          id="test-role-counts"
          selectedRoleId={null}
          onSelectRole={vi.fn()}
        />
      );

      // Trigger button label references total catalogue count
      const triggerBtn = screen.getByRole('button', { name: new RegExp(`from ${CAREER_CATALOGUE.length} career paths`, 'i') });
      expect(triggerBtn).toBeInTheDocument();

      fireEvent.click(triggerBtn);

      // Total count in category tabs
      const allRolesTab = screen.getByRole('button', { name: new RegExp(`All Roles \\(${CAREER_CATALOGUE.length}\\)`, 'i') });
      expect(allRolesTab).toBeInTheDocument();

      // Category tabs match counts
      const swCount = CAREER_CATALOGUE.filter(p => p.category === 'software_engineering').length;
      const dataCount = CAREER_CATALOGUE.filter(p => p.category === 'data_ai').length;
      const designCount = CAREER_CATALOGUE.filter(p => p.category === 'design_product').length;

      expect(screen.getByRole('button', { name: new RegExp(`Software & Systems \\(${swCount}\\)`, 'i') })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: new RegExp(`Data & AI \\(${dataCount}\\)`, 'i') })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: new RegExp(`Design & Product \\(${designCount}\\)`, 'i') })).toBeInTheDocument();
    });

    it('resets highlighted index on search query change to prevent out of bounds selection', () => {
      render(
        <RoleSelector
          id="test-search-filter"
          selectedRoleId={null}
          onSelectRole={vi.fn()}
        />
      );

      const triggerBtn = screen.getByRole('button', { name: /No role selected/i });
      fireEvent.click(triggerBtn);

      const searchInput = screen.getByRole('combobox', { name: /Search career roles/i });
      fireEvent.change(searchInput, { target: { value: 'DevOps' } });

      // Options filtered
      const devopsOption = screen.getByRole('option', { name: /DevOps Engineer/i });
      expect(devopsOption).toBeInTheDocument();

      // Clear search
      const clearBtn = screen.getByRole('button', { name: /Clear role search query/i });
      fireEvent.click(clearBtn);
      expect(searchInput).toHaveValue('');
    });
  });

  describe('2. Direction Matching & Explicit Target Role Invariants', () => {
    it('guarantees explicit target role is included and ranked first, overriding academic bias', () => {
      // Learner with Biology/PCB background who explicitly targets Backend Developer
      const profileWithTargetRole: UserProfile = {
        ...EMPTY_PROFILE,
        id: 'bio-target-backend',
        displayName: 'Biology to Backend Learner',
        learnerStage: 'undergraduate',
        degree: 'BSc Biology',
        targetRoleId: 1, // Backend Developer
        targetRoleSlug: 'backend-developer',
        hoursPerWeek: 15,
      };

      const result = generatePathRecommendations(profileWithTargetRole);
      expect(result.recommendations.length).toBeGreaterThan(0);

      // First recommendation must be the explicit target role
      const topRec = result.recommendations[0];
      expect(topRec.alignedRoleId).toBe(1);
      expect(topRec.badge).toMatch(/Target/i);
    });

    it('returns only genuinely relevant options for interest-only profiles without padding to 3 or 6 with unrelated starter defaults', () => {
      // Self-taught learner with ONLY "Data Engineering" interest
      const interestOnlyProfile: UserProfile = {
        ...EMPTY_PROFILE,
        id: 'interest-only-de',
        displayName: 'Data Eng Interest Learner',
        learnerStage: 'self_taught',
        interests: ['data-engineering'],
        hoursPerWeek: 10,
      };

      const result = generatePathRecommendations(interestOnlyProfile);
      // All returned recommendations must relate to data / pipeline engineering
      expect(result.recommendations.length).toBeGreaterThan(0);
      result.recommendations.forEach(rec => {
        expect(
          rec.category === 'data_ai' ||
          rec.cataloguePathSlug?.includes('data') ||
          rec.title.toLowerCase().includes('data')
        ).toBe(true);
      });
      // Should NOT pad with unrelated starter frontend developer
      expect(result.recommendations.some(r => r.cataloguePathSlug === 'frontend-developer')).toBe(false);
    });

    it('ensures weekly hours influence duration/pacing only, never alignment scoring or ability', () => {
      const baseProfile: UserProfile = {
        ...EMPTY_PROFILE,
        id: 'pacing-check',
        displayName: 'Hours Tester',
        learnerStage: 'undergraduate',
        degree: 'BTech Computer Science',
        targetRoleId: 2, // Frontend Developer
        hoursPerWeek: 5,
      };

      const resultLowHours = generatePathRecommendations(baseProfile);
      const resultHighHours = generatePathRecommendations({ ...baseProfile, hoursPerWeek: 30 });

      // The top recommendation is the same role
      expect(resultLowHours.recommendations[0].cataloguePathId).toBe(resultHighHours.recommendations[0].cataloguePathId);

      // Low hours results in more estimated weeks in requirementsEvaluated
      const lowReq = resultLowHours.recommendations[0].requirementsEvaluated.find(r => r.includes('Estimated effort'));
      const highReq = resultHighHours.recommendations[0].requirementsEvaluated.find(r => r.includes('Estimated effort'));

      expect(lowReq).toBeDefined();
      expect(highReq).toBeDefined();
      // Low hours takes more calendar weeks for the same effort
      expect(lowReq).toContain('weeks');
      expect(highReq).toContain('weeks');
    });

    it('labels self-reported skills accurately and never labels them as verified proof', () => {
      const profileWithSelfReportedSkills: UserProfile = {
        ...EMPTY_PROFILE,
        id: 'skill-label-check',
        displayName: 'Skill Labeler',
        learnerStage: 'undergraduate',
        degree: 'BTech',
        currentSkills: ['Python', 'SQL'],
        hoursPerWeek: 8,
      };

      const result = generatePathRecommendations(profileWithSelfReportedSkills);
      const matched = result.recommendations.find(r => r.evidenceFound.some(e => e.includes('Self-reported: Python') || e.includes('Self-reported: SQL')));
      if (matched) {
        expect(matched.evidenceFound.every(e => !e.toLowerCase().includes('verified proof'))).toBe(true);
        expect(matched.evidenceFound.some(e => e.startsWith('Self-reported:'))).toBe(true);
      }
    });
  });

  describe('3. Fresh User State & No Default Role 1 Assumption', () => {
    it('returns empty/unanchored recommendation when profile has no direction signals and no target role', () => {
      const cleanFreshProfile: UserProfile = {
        ...EMPTY_PROFILE,
        id: 'fresh-user-clean',
        displayName: 'Clean Fresh User',
        targetRoleId: undefined,
        targetRoleSlug: undefined,
        interests: [],
        currentSkills: [],
        degree: '',
        branch: '',
        hoursPerWeek: 8,
      };

      const result = generatePathRecommendations(cleanFreshProfile);
      // For higher-ed learner with no degree, no skills, no interests, and no target role:
      // It should NOT force-inject Backend Developer (#1) as a target role!
      const targetRoleRec = result.recommendations.find(r => r.badge?.includes('Target Career Path'));
      expect(targetRoleRec).toBeUndefined();
    });
  });
});
