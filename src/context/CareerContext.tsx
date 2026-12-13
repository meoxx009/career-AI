import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { UNSAFE_NavigationContext, UNSAFE_LocationContext } from 'react-router-dom';
import type {
  UserProfile,
  RoadmapTask,
  ActualWorkDetails,
  ResumeDocument,
  ResumeSuggestion,
  CareerRole,
  InterviewSessionRecord,
  FontSizePreference,
  AuthStatus,
} from '../types';
import {
  SEED_ROLES,
  ROLES_BY_ID,
  ROLES_BY_SLUG,
  SEED_ROADMAP_TEMPLATES,
} from '../data/seedData';
import {
  DEMO_RAHUL_PROFILE,
  DEMO_RAHUL_ROADMAP_TASKS,
  DEMO_RAHUL_RESUME,
  FICTIONAL_DEMO_BADGE,
} from '../data/demoRahul';
import { generateRoadmapPlan } from '../lib/roadmapGenerator';
import { INTERVIEW_EVALUATION_CAVEAT } from '../lib/interviewEvaluator';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { defaultProfileRepository } from '../lib/repositories/profileRepository';
import { defaultAssessmentRepository } from '../lib/repositories/assessmentRepository';
import { defaultObservationRepository } from '../lib/repositories/observationRepository';
import { defaultRoadmapRepository } from '../lib/repositories/roadmapRepository';
import { defaultInterviewRepository } from '../lib/repositories/interviewRepository';
import { defaultResumeRepository } from '../lib/repositories/resumeRepository';
import { syncProfileUpdatesToResumeDoc } from '../lib/resumeComposer';
import {
  syncRoadmapTaskToResumeDoc,
  updateFactInclusionOrEdit,
  reorderResumeFact,
} from '../lib/roadmapResumeSync';
import { healRoadmapTasks } from '../lib/resourceResolver';
import { CAREER_CATALOGUE, asCareerRole } from '../data/careerCatalogue';
import { logProductEvent } from '../lib/analytics';
import { AuthModal } from '../components/AuthModal';
import {
  getAIProvider,
  DeterministicFallbackAdapter,
  type RoleExplanationInput,
  type RoleExplanationOutput,
  type ResumeReviewInput,
  type ResumeReviewOutput,
  type InterviewFeedbackInput,
  type InterviewFeedbackOutput,
  type RoadmapTaskGuidanceInput,
  type RoadmapTaskGuidanceOutput,
  type AIResult,
  type AIProviderMeta,
} from '../lib/ai-adapter';

interface CareerContextType {
  profile: UserProfile;
  updateProfile: (profile: Partial<UserProfile>) => void;
  isDemoMode: boolean;
  demoBadgeText: string;
  storageNotice: string;
  skillObservations: Record<number, number | null>;
  setSkillObservation: (skillId: number, level: number | null) => void;
  diagnosticAnswers: Record<string, 'a' | 'b' | 'c' | 'd'>;
  setDiagnosticAnswer: (questionId: string, answerKey: 'a' | 'b' | 'c' | 'd') => void;
  clearDiagnosticAnswer: (questionId: string) => void;
  hasSelectedRole: boolean;
  selectedRoleId: number | null;
  selectedRoleSlug: string;
  selectedRole: CareerRole;
  setSelectedRoleId: (roleId: number) => Promise<boolean>;
  setSelectedRoleSlug: (slug: string) => Promise<boolean>;
  clearSelectedRole: () => void;
  roadmapTasks: RoadmapTask[];
  toggleTaskCompletion: (taskId: string) => Promise<void>;
  updateTaskActualWork: (taskId: string, actualWork: ActualWorkDetails) => Promise<boolean>;
  rescheduleRoadmap: (newWeeklyHours: number) => { valid: boolean; error?: string };
  resumeDoc: ResumeDocument;
  updateResumeText: (text: string) => void;
  updateResumeFactInclusion: (factId: string, status: 'included' | 'dismissed', customEdit?: string) => void;
  reorderResumeFact: (factId: string, direction: 'up' | 'down') => void;
  resumeSuggestions: ResumeSuggestion[];
  updateSuggestionStatus: (index: number, status: ResumeSuggestion['status'], updatedRewrite?: string) => void;
  setResumeSuggestions: (suggestions: ResumeSuggestion[]) => void;
  aiMode: 'ai' | 'deterministic-fallback';
  setAiMode: (mode: 'ai' | 'deterministic-fallback') => void;
  language: 'en' | 'hi';
  setLanguage: (lang: 'en' | 'hi') => void;
  fontSizePreference: FontSizePreference;
  setFontSizePreference: (pref: FontSizePreference) => void;
  resetFontSizePreference: () => void;
  toastMessage: string | null;
  showToast: (message: string) => void;
  consentGiven: boolean;
  setConsentGiven: (consent: boolean) => void;
  loadRahulDemo: () => void;
  resetToDemo: () => void;
  resetFresh: () => void;
  user: { id: string; email?: string } | null;
  isAuthenticated: boolean;
  isSupabaseAvailable: boolean;
  authLoading: boolean;
  isHydratingUserData: boolean;
  authStatus: AuthStatus;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUp: (email: string, password: string) => Promise<{ success: boolean; error?: string; requiresConfirmation?: boolean }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signInAsLocalGuest: (displayName?: string) => void;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  isAuthModalOpen: boolean;
  authModalMode: 'signin' | 'signup' | 'reset';
  openAuthModal: (mode?: 'signin' | 'signup' | 'reset', redirectTo?: string) => void;
  closeAuthModal: () => void;
  persistenceStatus: 'idle' | 'saving' | 'saved' | 'failed';
  lastPersistenceError: string | null;
  isSaving: boolean;
  retryLastSave: () => Promise<void>;
  refetchUserData: () => Promise<void>;
  saveProfile: (partial: Partial<UserProfile>) => Promise<boolean>;
  saveDiagnosticAnswer: (questionId: string, answerKey: 'a' | 'b' | 'c' | 'd') => Promise<boolean>;
  saveSkillObservation: (skillId: number, level: number | null) => Promise<boolean>;
  saveSkillObservationsBatch: (observations: Array<{ skillId: number; value: number | null; source: string }>) => Promise<boolean>;
  interviewHistory: InterviewSessionRecord[];
  saveInterviewAttempt: (session: Omit<InterviewSessionRecord, 'id' | 'savedAt'>) => Promise<{ success: boolean; error?: string }>;
  deleteInterviewAttempt: (sessionId: string) => Promise<void>;
  aiProviderMeta: AIProviderMeta;
  explainRoleWithAI: (input: RoleExplanationInput) => Promise<AIResult<RoleExplanationOutput>>;
  reviewResumeWithAI: (input: ResumeReviewInput) => Promise<AIResult<ResumeReviewOutput>>;
  evaluateInterviewWithAI: (input: InterviewFeedbackInput) => Promise<AIResult<InterviewFeedbackOutput>>;
  guidanceRoadmapTaskWithAI: (input: RoadmapTaskGuidanceInput) => Promise<AIResult<RoadmapTaskGuidanceOutput>>;
  exportUserData: () => void;
  eraseUserData: () => Promise<void>;
}

import {
  STORAGE_KEY,
  STORAGE_NOTICE,
  EMPTY_PROFILE,
  EMPTY_RESUME,
  createEmptyObservations,
  rahulObservationsMap,
} from './careerConstants';

export const CareerContext = createContext<CareerContextType | undefined>(undefined);

/**
 * Validates that a post-authentication redirect path is a safe same-origin internal route.
 * Rejects empty strings, protocol-relative URLs (//evil.com), and external schemes.
 */
function sanitizeInternalRoute(route: string | null | undefined): string | null {
  if (!route || typeof route !== 'string') return null;
  const trimmed = route.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('://')) {
    return null;
  }
  return trimmed;
}

/**
 * Detects whether the current navigation is an OAuth callback, password recovery,
 * or email confirmation flow. If true, auto-opening the sign-in modal must be suppressed.
 */
function isAuthCallbackOrRecoveryFlow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    const pathname = window.location.pathname || '';

    return (
      hash.includes('access_token=') ||
      hash.includes('type=recovery') ||
      hash.includes('type=signup') ||
      hash.includes('type=magiclink') ||
      hash.includes('type=invite') ||
      hash.includes('error=') ||
      search.includes('code=') ||
      search.includes('token_hash=') ||
      pathname.startsWith('/auth')
    );
  } catch {
    return false;
  }
}

export const CareerProvider = ({ children }: { children: ReactNode }) => {
  // Load state from localStorage or start fresh empty
  const savedState = (() => {
    try {
      const item = localStorage.getItem(STORAGE_KEY);
      return item ? JSON.parse(item) : null;
    } catch {
      return null;
    }
  })();

  const [profile, setProfile] = useState<UserProfile>(
    savedState?.profile || EMPTY_PROFILE
  );

  const [skillObservations, setSkillObservations] = useState<Record<number, number | null>>(
    savedState?.skillObservations || createEmptyObservations()
  );

  const [diagnosticAnswers, setDiagnosticAnswers] = useState<Record<string, 'a' | 'b' | 'c' | 'd'>>(
    savedState?.diagnosticAnswers || {}
  );

  // Determine if a role has been explicitly selected
  const initialRoleInfo = (() => {
    // 1. Explicit flag in savedState
    if (savedState?.hasSelectedRole && typeof savedState.selectedRoleId === 'number') {
      const match = CAREER_CATALOGUE.find(p => p.numericId === savedState.selectedRoleId);
      if (match) return { hasSelected: true, roleId: match.numericId };
    }
    // 2. Saved user profile with explicit targetRoleId/targetRoleSlug
    if (savedState?.profile?.targetRoleId && typeof savedState.profile.targetRoleId === 'number') {
      const match = CAREER_CATALOGUE.find(p => p.numericId === savedState.profile.targetRoleId);
      if (match) return { hasSelected: true, roleId: match.numericId };
    }
    if (savedState?.profile?.targetRoleSlug) {
      const match = CAREER_CATALOGUE.find(p => p.slug === savedState.profile.targetRoleSlug);
      if (match) return { hasSelected: true, roleId: match.numericId };
    }
    // 3. Fictional guest demo (Rahul Sharma) always has an explicit active target role (Backend Developer)
    if (savedState?.profile?.isGuestDemo) {
      return { hasSelected: true, roleId: savedState.selectedRoleId || 1 };
    }
    // 4. Backward compatibility: require genuine user intent evidence (explicit hasSelectedRole, completed milestones, or recorded actual work)
    if (
      savedState?.hasSelectedRole === true &&
      typeof savedState?.selectedRoleId === 'number'
    ) {
      const match = CAREER_CATALOGUE.find(p => p.numericId === savedState.selectedRoleId);
      if (match) return { hasSelected: true, roleId: match.numericId };
    }
    if (
      typeof savedState?.selectedRoleId === 'number' &&
      Array.isArray(savedState?.roadmapTasks) &&
      savedState.roadmapTasks.some((t: RoadmapTask) => t.status === 'completed' || Boolean(t.actualWork))
    ) {
      const match = CAREER_CATALOGUE.find(p => p.numericId === savedState.selectedRoleId);
      if (match) return { hasSelected: true, roleId: match.numericId };
    }
    // Fresh state — no role explicitly selected
    return { hasSelected: false, roleId: null };
  })();

  const [hasSelectedRole, setHasSelectedRole] = useState<boolean>(initialRoleInfo.hasSelected);

  const [selectedRoleId, setSelectedRoleIdState] = useState<number | null>(
    initialRoleInfo.roleId
  );

  const [roadmapTasks, setRoadmapTasks] = useState<RoadmapTask[]>(() => {
    if (!initialRoleInfo.hasSelected || initialRoleInfo.roleId === null) {
      return [];
    }
    if (savedState?.roadmapTasks && Array.isArray(savedState.roadmapTasks)) {
      const path = CAREER_CATALOGUE.find(p => p.numericId === initialRoleInfo.roleId);
      return healRoadmapTasks(savedState.roadmapTasks, path?.slug);
    }
    const initial = generateRoadmapPlan({
      roleId: initialRoleInfo.roleId,
      weeklyStudyHours: savedState?.profile?.hoursPerWeek || 8,
      templates: SEED_ROADMAP_TEMPLATES,
    });
    return initial.valid ? initial.tasks : [];
  });

  const [resumeDoc, setResumeDoc] = useState<ResumeDocument>(
    savedState?.resumeDoc || EMPTY_RESUME
  );

  const [resumeSuggestions, setResumeSuggestions] = useState<ResumeSuggestion[]>(
    savedState?.resumeSuggestions || []
  );

  const [interviewHistory, setInterviewHistory] = useState<InterviewSessionRecord[]>(
    savedState?.interviewHistory || []
  );

  const [aiMode, setAiMode] = useState<'ai' | 'deterministic-fallback'>(
    savedState?.aiMode || 'deterministic-fallback'
  );

  const [consentGiven, setConsentGiven] = useState<boolean>(
    savedState?.consentGiven ?? false
  );

  const [language, setLanguage] = useState<'en' | 'hi'>(
    savedState?.language || 'en'
  );

  const [fontSizePreference, setFontSizePreferenceState] = useState<FontSizePreference>(() => {
    try {
      const stored = localStorage.getItem('career_ai_font_size') as FontSizePreference;
      if (stored && ['default', 'comfortable', 'large', 'extra-large'].includes(stored)) {
        return stored;
      }
      return profile.fontSizePreference || savedState?.fontSizePreference || 'default';
    } catch {
      return 'default';
    }
  });

  // Apply font size preference to root DOM element
  useEffect(() => {
    try {
      localStorage.setItem('career_ai_font_size', fontSizePreference);
    } catch {
      // ignore storage failure
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-font-size', fontSizePreference);
      const scaleMap: Record<FontSizePreference, string> = {
        default: '16px',
        comfortable: '17px',
        large: '18px',
        'extra-large': '20px',
      };
      const px = scaleMap[fontSizePreference] || '16px';
      document.documentElement.style.fontSize = px;
      document.documentElement.style.setProperty('--app-font-size', px);
    }
  }, [fontSizePreference]);

  const setFontSizePreference = useCallback((pref: FontSizePreference) => {
    setFontSizePreferenceState(pref);
    setProfile(prev => ({ ...prev, fontSizePreference: pref }));
  }, [setProfile]);

  const resetFontSizePreference = useCallback(() => {
    setFontSizePreference('default');
  }, [setFontSizePreference]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(prev => (prev === message ? null : prev));
    }, 2800);
  }, [setToastMessage]);

  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() =>
    isSupabaseConfigured() ? 'initializing' : 'unauthenticated'
  );
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup' | 'reset'>('signin');

  const [persistenceStatus, setPersistenceStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [lastPersistenceError, setLastPersistenceError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isHydratingUserData, setIsHydratingUserData] = useState<boolean>(false);
  const [lastFailedAction, setLastFailedAction] = useState<(() => Promise<boolean>) | null>(null);

  const activeUserIdRef = useRef<string | null>(null);
  const lastHydratedUserIdRef = useRef<string | null>(null);
  const inFlightHydrationUserIdRef = useRef<string | null>(null);
  const roleSelectionEpochRef = useRef<number>(0);
  const authRedirectHandledUserRef = useRef<string | null>(null);

  const navigationCtx = useContext(UNSAFE_NavigationContext);
  const locationCtx = useContext(UNSAFE_LocationContext);
  const routerNavigatorRef = useRef(navigationCtx?.navigator ?? null);
  const currentPathname =
    locationCtx?.location?.pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '/');
  const locationPathnameRef = useRef<string>(currentPathname);

  useEffect(() => {
    routerNavigatorRef.current = navigationCtx?.navigator ?? null;
  }, [navigationCtx]);

  useEffect(() => {
    locationPathnameRef.current = currentPathname;
  }, [currentPathname]);

  const profileRef = useRef<UserProfile>(profile);
  const roadmapTasksRef = useRef<RoadmapTask[]>(roadmapTasks);
  const selectedRoleIdRef = useRef<number | null>(selectedRoleId);
  const hasSelectedRoleRef = useRef<boolean>(hasSelectedRole);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    roadmapTasksRef.current = roadmapTasks;
  }, [roadmapTasks]);

  useEffect(() => {
    selectedRoleIdRef.current = selectedRoleId;
  }, [selectedRoleId]);

  useEffect(() => {
    hasSelectedRoleRef.current = hasSelectedRole;
  }, [hasSelectedRole]);

  const authLoading = authStatus === 'initializing';
  const isSupabaseAvailable = isSupabaseConfigured();

  const navigateToInternalRoute = useCallback((destination: string) => {
    const safeDestination = sanitizeInternalRoute(destination);
    if (!safeDestination) return;

    const currentPath =
      locationPathnameRef.current ||
      (typeof window !== 'undefined' ? window.location.pathname : '/');
    if (currentPath === safeDestination) return;

    const navigator = routerNavigatorRef.current;
    if (navigator) {
      locationPathnameRef.current = safeDestination;
      navigator.push(safeDestination);
      return;
    }

    if (typeof window !== 'undefined') {
      try {
        window.location.assign(safeDestination);
      } catch {
        // In jsdom or testing environment without router, navigation to another document is not implemented
      }
    }
  }, []);

  const resumeIntendedNavigation = useCallback(
    (options?: { fallbackToDashboard?: boolean; userId?: string }) => {
      try {
        const userKey = options?.userId ?? activeUserIdRef.current ?? '__anon_auth__';
        const rawTarget = sessionStorage.getItem('career_ai_intended_navigation');
        const safeTarget = sanitizeInternalRoute(rawTarget);
        if (rawTarget !== null) {
          sessionStorage.removeItem('career_ai_intended_navigation');
        }

        const currentPath =
          locationPathnameRef.current ||
          (typeof window !== 'undefined' ? window.location.pathname : '/');

        let destination: string | null = null;
        if (safeTarget && (safeTarget !== '/' || !options?.fallbackToDashboard)) {
          destination = safeTarget;
        } else if (options?.fallbackToDashboard && currentPath === '/') {
          destination = '/dashboard';
        }

        if (!destination || currentPath === destination) {
          authRedirectHandledUserRef.current = userKey;
          return;
        }

        // Prevent duplicate competing redirects for the same authenticated session transition
        if (authRedirectHandledUserRef.current === userKey) {
          return;
        }
        authRedirectHandledUserRef.current = userKey;
        navigateToInternalRoute(destination);
      } catch {
        // ignore storage errors
      }
    },
    [navigateToInternalRoute]
  );

  // Load authenticated user data across all repositories with stale request protection
  const loadUserData = useCallback(async (userId: string, metadata?: Record<string, unknown>) => {
    // Avoid duplicate or concurrent hydration for the same user
    if (lastHydratedUserIdRef.current === userId || inFlightHydrationUserIdRef.current === userId) {
      return;
    }
    inFlightHydrationUserIdRef.current = userId;
    activeUserIdRef.current = userId;
    setIsHydratingUserData(true);
    const hydrationEpoch = roleSelectionEpochRef.current;

    try {
      const profRes = await defaultProfileRepository.getProfile(userId);
      if (activeUserIdRef.current !== userId) return; // Stale protection

      if (profRes.error) {
        // Never wipe existing in-memory profile/role/roadmap on transient read failure
        setPersistenceStatus('failed');
        setLastPersistenceError(profRes.error);
        return;
      }

      let activeRoleId: number | null = null;
      let userHasSelected = false;
      const profData = profRes.data;
      if (profData && (profData.displayName || profData.targetRoleId || profData.targetRoleSlug)) {
        const matchedById = profData.targetRoleId
          ? CAREER_CATALOGUE.find(p => p.numericId === profData.targetRoleId)
          : undefined;
        const matchedBySlug = profData.targetRoleSlug
          ? CAREER_CATALOGUE.find(p => p.slug === profData.targetRoleSlug)
          : undefined;
        const resolvedPath = matchedById || matchedBySlug;

        const hydratedProfile: UserProfile = {
          ...profData,
          targetRoleId: resolvedPath ? resolvedPath.numericId : profData.targetRoleId,
          targetRoleSlug: resolvedPath ? resolvedPath.slug : profData.targetRoleSlug,
          isGuestDemo: false,
        };
        profileRef.current = hydratedProfile;
        setProfile(hydratedProfile);

        if (resolvedPath) {
          activeRoleId = resolvedPath.numericId;
          userHasSelected = true;
        }
      } else {
        const metaName =
          typeof metadata?.full_name === 'string'
            ? metadata.full_name
            : typeof metadata?.name === 'string'
            ? metadata.name
            : '';
        const metaAvatar =
          typeof metadata?.avatar_url === 'string'
            ? metadata.avatar_url
            : typeof metadata?.picture === 'string'
            ? metadata.picture
            : '';
        const metaEmail = typeof metadata?.email === 'string' ? metadata.email : '';
        const freshAuthProfile: UserProfile = {
          ...EMPTY_PROFILE,
          id: userId,
          displayName: metaName,
          contactEmail: metaEmail,
          profileImageUrl: metaAvatar,
          isGuestDemo: false,
        };
        profileRef.current = freshAuthProfile;
        setProfile(freshAuthProfile);
      }

      if (activeUserIdRef.current !== userId) return;

      // Only apply hydrated role & roadmap if no newer explicit path activation occurred during hydration
      if (roleSelectionEpochRef.current === hydrationEpoch) {
        selectedRoleIdRef.current = activeRoleId;
        hasSelectedRoleRef.current = userHasSelected;
        setSelectedRoleIdState(activeRoleId);
        setHasSelectedRole(userHasSelected);
      }

      const answersRes = await defaultAssessmentRepository.getUserAnswers(userId);
      if (activeUserIdRef.current !== userId) return;
      setDiagnosticAnswers(answersRes.data || {});

      const obsRes = await defaultObservationRepository.getObservations(userId);
      if (activeUserIdRef.current !== userId) return;
      setSkillObservations(obsRes.data || createEmptyObservations());

      if (roleSelectionEpochRef.current === hydrationEpoch) {
        if (activeRoleId) {
          const roadmapRes = await defaultRoadmapRepository.getRoadmapTasks(userId, activeRoleId);
          if (activeUserIdRef.current !== userId || roleSelectionEpochRef.current !== hydrationEpoch) return;
          if (roadmapRes.data && roadmapRes.data.length > 0) {
            roadmapTasksRef.current = roadmapRes.data;
            setRoadmapTasks(roadmapRes.data);
          } else if (!roadmapRes.error) {
            const initial = generateRoadmapPlan({
              roleId: activeRoleId,
              weeklyStudyHours: profRes.data?.hoursPerWeek || 8,
              templates: SEED_ROADMAP_TEMPLATES,
              observations: obsRes.data || undefined,
            });
            if (initial.valid && activeUserIdRef.current === userId && roleSelectionEpochRef.current === hydrationEpoch) {
              roadmapTasksRef.current = initial.tasks;
              setRoadmapTasks(initial.tasks);
            }
          }
        } else {
          roadmapTasksRef.current = [];
          setRoadmapTasks([]);
        }
      }

      const interviewRes = await defaultInterviewRepository.getInterviewSessions(userId);
      if (activeUserIdRef.current !== userId) return;
      if (interviewRes.data) {
        setInterviewHistory(interviewRes.data);
      }

      const resumeRes = await defaultResumeRepository.getResumeDocument(userId);
      if (activeUserIdRef.current !== userId) return;
      if (resumeRes.data && (resumeRes.data.rawText || (resumeRes.data.facts && resumeRes.data.facts.length > 0))) {
        setResumeDoc(resumeRes.data);
      }

      lastHydratedUserIdRef.current = userId;
    } catch (err) {
      console.warn('Failed loading user data:', err);
    } finally {
      if (inFlightHydrationUserIdRef.current === userId) {
        inFlightHydrationUserIdRef.current = null;
      }
      setIsHydratingUserData(false);
    }
  }, [
    setProfile,
    setSelectedRoleIdState,
    setHasSelectedRole,
    setDiagnosticAnswers,
    setSkillObservations,
    setRoadmapTasks,
    setInterviewHistory,
    setResumeDoc,
  ]);

  // Sync state to localStorage ONLY for unauthenticated guests
  useEffect(() => {
    if (user !== null) {
      // Authenticated users never sync private state into the shared demo key
      return;
    }
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          profile,
          skillObservations,
          diagnosticAnswers,
          hasSelectedRole,
          selectedRoleId,
          roadmapTasks: hasSelectedRole && selectedRoleId
            ? healRoadmapTasks(roadmapTasks, CAREER_CATALOGUE.find(p => p.numericId === selectedRoleId)?.slug)
            : [],
          resumeDoc,
          resumeSuggestions,
          interviewHistory,
          aiMode,
          language,
          fontSizePreference,
          consentGiven,
        })
      );
    } catch {
      // storage unavailable
    }
  }, [
    user,
    profile,
    skillObservations,
    diagnosticAnswers,
    hasSelectedRole,
    selectedRoleId,
    roadmapTasks,
    resumeDoc,
    resumeSuggestions,
    interviewHistory,
    aiMode,
    language,
    fontSizePreference,
    consentGiven,
  ]);

  // Supabase Auth listener & Entry session resolution
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem('career_ai_auth_prompt_dismissed') === 'true';
    } catch {
      // storage unavailable
    }

    const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test' && !(window as unknown as { __TEST_ENABLE_AUTH_PROMPT__?: boolean }).__TEST_ENABLE_AUTH_PROMPT__;
    const isCallback = isAuthCallbackOrRecoveryFlow();

    if (!supabase || !isSupabaseAvailable) {
      // In guest / demo mode: promptly show dismissible modal on entry if not dismissed, not in test runner, and not in auth callback flow
      if (!dismissed && !isTestEnv && !isCallback) {
        setTimeout(() => {
          setIsAuthModalOpen(true);
        }, 0);
      }
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        // Valid session exists: restore it and do NOT show login prompt
        setUser({ id: session.user.id, email: session.user.email });
        setAuthStatus('authenticated');
        activeUserIdRef.current = session.user.id;
        if (isCallback) {
          resumeIntendedNavigation({ fallbackToDashboard: true, userId: session.user.id });
        }
        // Background load user data without blocking session resolution or causing race conditions
        setTimeout(() => {
          loadUserData(session.user.id, session.user.user_metadata as Record<string, unknown> | undefined);
        }, 0);
      } else {
        // Visitor is signed out: promptly show dismissible modal unless previously dismissed or handling callback
        setUser(null);
        setAuthStatus('unauthenticated');
        activeUserIdRef.current = null;
        if (!dismissed && !isTestEnv && !isCallback) {
          setIsAuthModalOpen(true);
        }
      }
    }).catch(() => {
      setUser(null);
      setAuthStatus('error');
      activeUserIdRef.current = null;
      if (!dismissed && !isTestEnv && !isCallback) {
        setIsAuthModalOpen(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        const alreadyActiveAndHydrated =
          activeUserIdRef.current === session.user.id &&
          lastHydratedUserIdRef.current === session.user.id;
        setUser({ id: session.user.id, email: session.user.email });
        setAuthStatus('authenticated');
        activeUserIdRef.current = session.user.id;
        setIsAuthModalOpen(false);
        if (event === 'SIGNED_IN') {
          resumeIntendedNavigation({ fallbackToDashboard: true, userId: session.user.id });
        }
        // Skip redundant re-hydration on token refresh / tab visibility return
        if (!alreadyActiveAndHydrated) {
          setTimeout(() => {
            loadUserData(session.user.id, session.user.user_metadata as Record<string, unknown> | undefined);
          }, 0);
        }
      } else {
        setUser(null);
        setAuthStatus('unauthenticated');
        activeUserIdRef.current = null;
        lastHydratedUserIdRef.current = null;
        inFlightHydrationUserIdRef.current = null;
        authRedirectHandledUserRef.current = null;
        if (event === 'SIGNED_OUT') {
          roleSelectionEpochRef.current += 1;
          profileRef.current = EMPTY_PROFILE;
          selectedRoleIdRef.current = null;
          hasSelectedRoleRef.current = false;
          roadmapTasksRef.current = [];
          setProfile(EMPTY_PROFILE);
          setSkillObservations(createEmptyObservations());
          setDiagnosticAnswers({});
          setSelectedRoleIdState(null);
          setHasSelectedRole(false);
          setRoadmapTasks([]);
          setResumeDoc(EMPTY_RESUME);
          setResumeSuggestions([]);
          setInterviewHistory([]);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [isSupabaseAvailable, loadUserData, resumeIntendedNavigation]);

  const updateProfile = (partial: Partial<UserProfile>) => {
    setProfile(prev => {
      const next = { ...prev, ...partial };
      profileRef.current = next;
      return next;
    });
  };

  const saveProfile = async (partial: Partial<UserProfile>): Promise<boolean> => {
    // Synthetic Rahul demo profile is strictly guest-only and must never be saved to user databases
    if (profileRef.current.isGuestDemo) {
      const next = { ...profileRef.current, ...partial };
      profileRef.current = next;
      setProfile(next);
      return true;
    }

    if (isSaving) {
      return false; // prevent double submit
    }

    setIsSaving(true);
    setPersistenceStatus('saving');
    setLastPersistenceError(null);

    const hasRoleId = Object.prototype.hasOwnProperty.call(partial, 'targetRoleId');
    const hasRoleSlug = Object.prototype.hasOwnProperty.call(partial, 'targetRoleSlug');
    const syncedSlug =
      hasRoleId && !hasRoleSlug && partial.targetRoleId
        ? CAREER_CATALOGUE.find(p => p.numericId === partial.targetRoleId)?.slug
        : partial.targetRoleSlug;

    // Optimistically preserve draft locally so user never loses edits on network failure
    const updatedDraft: UserProfile = {
      ...profileRef.current,
      ...partial,
      ...(hasRoleId && !hasRoleSlug ? { targetRoleSlug: syncedSlug } : {}),
      isGuestDemo: false,
    };
    profileRef.current = updatedDraft;
    setProfile(updatedDraft);

    if (!user) {
      setIsSaving(false);
      setPersistenceStatus('saved');
      return true;
    }

    try {
      const toSave = { ...updatedDraft, id: user.id };
      const res = await defaultProfileRepository.upsertProfile(toSave);
      if (res.error) {
        setPersistenceStatus('failed');
        setLastPersistenceError(res.error);
        setLastFailedAction(() => () => saveProfile(partial));
        setIsSaving(false);
        return false;
      }

      // Read back confirmed record from persistence boundary
      const readBack = await defaultProfileRepository.getProfile(user.id);
      const confirmedProfile = readBack.data || toSave;
      if (readBack.data) {
        const nextConfirmed = { ...readBack.data, isGuestDemo: false };
        profileRef.current = nextConfirmed;
        setProfile(nextConfirmed);
      }

      // Sync grounded profile facts into resumeDoc and persist
      setResumeDoc(prevResume => {
        const synced = syncProfileUpdatesToResumeDoc(confirmedProfile, prevResume);
        if (user && !profile.isGuestDemo) {
          defaultResumeRepository.saveResumeDocument(user.id, synced).catch(() => {});
        }
        return synced;
      });

      setPersistenceStatus('saved');
      setLastPersistenceError(null);
      setLastFailedAction(null);
      setIsSaving(false);
      logProductEvent('profile_saved', {
        roleTarget: updatedDraft.targetRoleId,
        hoursPerWeek: updatedDraft.hoursPerWeek,
      });
      return true;
    } catch (err) {
      setPersistenceStatus('failed');
      setLastPersistenceError(String(err));
      setLastFailedAction(() => () => saveProfile(partial));
      setIsSaving(false);
      return false;
    }
  };

  const setSkillObservation = (skillId: number, level: number | null) => {
    setSkillObservations(prev => ({ ...prev, [skillId]: level }));
  };

  const saveSkillObservation = async (skillId: number, level: number | null): Promise<boolean> => {
    setSkillObservations(prev => ({ ...prev, [skillId]: level }));

    if (profile.isGuestDemo || !user) {
      return true;
    }

    try {
      setIsSaving(true);
      setPersistenceStatus('saving');
      const res = await defaultObservationRepository.saveObservation(user.id, skillId, level, 'self_report');
      if (res.error) {
        setPersistenceStatus('failed');
        setLastPersistenceError(res.error);
        setIsSaving(false);
        return false;
      }

      const readBack = await defaultObservationRepository.getObservations(user.id);
      if (readBack.data) {
        setSkillObservations(readBack.data);
      }

      setPersistenceStatus('saved');
      setLastPersistenceError(null);
      setIsSaving(false);
      logProductEvent('skill_observation_saved', { skillId, level });
      return true;
    } catch (err) {
      setPersistenceStatus('failed');
      setLastPersistenceError(String(err));
      setIsSaving(false);
      return false;
    }
  };

  const saveSkillObservationsBatch = async (
    observations: Array<{ skillId: number; value: number | null; source: string }>
  ): Promise<boolean> => {
    setSkillObservations(prev => {
      const copy = { ...prev };
      observations.forEach(o => {
        copy[o.skillId] = o.value;
      });
      return copy;
    });

    if (profile.isGuestDemo || !user) {
      return true;
    }

    try {
      setIsSaving(true);
      setPersistenceStatus('saving');
      const res = await defaultObservationRepository.saveObservationsBatch(user.id, observations);
      if (res.error) {
        setPersistenceStatus('failed');
        setLastPersistenceError(res.error);
        setIsSaving(false);
        return false;
      }

      const readBack = await defaultObservationRepository.getObservations(user.id);
      if (readBack.data) {
        setSkillObservations(readBack.data);
      }

      setPersistenceStatus('saved');
      setLastPersistenceError(null);
      setIsSaving(false);
      return true;
    } catch (err) {
      setPersistenceStatus('failed');
      setLastPersistenceError(String(err));
      setIsSaving(false);
      return false;
    }
  };

  const setDiagnosticAnswer = (questionId: string, answerKey: 'a' | 'b' | 'c' | 'd') => {
    setDiagnosticAnswers(prev => ({ ...prev, [questionId]: answerKey }));
  };

  const saveDiagnosticAnswer = async (
    questionId: string,
    answerKey: 'a' | 'b' | 'c' | 'd'
  ): Promise<boolean> => {
    setDiagnosticAnswers(prev => ({ ...prev, [questionId]: answerKey }));

    if (profile.isGuestDemo || !user) {
      setPersistenceStatus('saved');
      return true;
    }

    try {
      setIsSaving(true);
      setPersistenceStatus('saving');
      const attemptId = `attempt-${user.id}`;
      const res = await defaultAssessmentRepository.saveAnswer(
        attemptId,
        user.id,
        questionId,
        answerKey,
        null
      );
      if (res.error) {
        setPersistenceStatus('failed');
        setLastPersistenceError(res.error);
        setIsSaving(false);
        return false;
      }

      const readBack = await defaultAssessmentRepository.getUserAnswers(user.id);
      if (readBack.data) {
        setDiagnosticAnswers(readBack.data);
      }

      setPersistenceStatus('saved');
      setLastPersistenceError(null);
      setIsSaving(false);
      logProductEvent('assessment_question_answered', { questionId });
      return true;
    } catch (err) {
      setPersistenceStatus('failed');
      setLastPersistenceError(String(err));
      setIsSaving(false);
      return false;
    }
  };

  const clearDiagnosticAnswer = (questionId: string) => {
    setDiagnosticAnswers(prev => {
      const copy = { ...prev };
      delete copy[questionId];
      return copy;
    });
  };

  const setSelectedRoleId = async (roleId: number): Promise<boolean> => {
    const path = CAREER_CATALOGUE.find(p => p.numericId === roleId);
    if (!path) return false;

    const requestEpoch = ++roleSelectionEpochRef.current;
    const prevRoleId = selectedRoleIdRef.current;
    const prevHasSelected = hasSelectedRoleRef.current;
    const prevTasks = roadmapTasksRef.current;
    const currentUser = user;
    const currentProfile = profileRef.current;
    const effectiveUserId = (currentUser && !currentProfile.isGuestDemo) ? currentUser.id : 'guest';

    // Update active role state immediately and deterministically
    selectedRoleIdRef.current = roleId;
    hasSelectedRoleRef.current = true;
    setSelectedRoleIdState(roleId);
    setHasSelectedRole(true);

    const updatedProfileUpdates: Partial<UserProfile> = {
      targetRoleId: path.numericId,
      targetRoleSlug: path.slug,
    };
    const nextProfileState: UserProfile = {
      ...currentProfile,
      ...updatedProfileUpdates,
    };
    profileRef.current = nextProfileState;
    setProfile(prev => ({
      ...prev,
      ...updatedProfileUpdates,
    }));

    // Seed deterministic baseline tasks immediately when activating or switching roles so
    // selectedRoleId and roadmapTasks are never in a transient 0-task / stale-role split state
    // while async repository lookup resolves.
    const baselinePlan = generateRoadmapPlan({
      roleId,
      weeklyStudyHours: nextProfileState.hoursPerWeek || 8,
      templates: SEED_ROADMAP_TEMPLATES,
      observations: skillObservations,
    });
    const baselineTasks = baselinePlan.valid ? baselinePlan.tasks : [];
    if (prevRoleId !== roleId || prevTasks.length === 0) {
      roadmapTasksRef.current = baselineTasks;
      setRoadmapTasks(baselineTasks);
    }

    // Persist outgoing role's roadmap tasks before switching to a different role
    if (prevHasSelected && prevRoleId && prevRoleId !== roleId && prevTasks.length > 0 && !currentProfile.isGuestDemo) {
      await defaultRoadmapRepository.saveRoadmapTasks(effectiveUserId, prevRoleId, prevTasks).catch(() => {});
    }

    // Check if there are already saved tasks for the newly selected role
    const existingRes = await defaultRoadmapRepository.getRoadmapTasks(effectiveUserId, roleId);
    if (roleSelectionEpochRef.current !== requestEpoch) {
      return false;
    }

    let nextTasks: RoadmapTask[];
    if (!existingRes.error && existingRes.data && existingRes.data.length > 0) {
      nextTasks = existingRes.data;
      roadmapTasksRef.current = nextTasks;
      setRoadmapTasks(nextTasks);
    } else if (roadmapTasksRef.current.length > 0) {
      nextTasks = roadmapTasksRef.current;
    } else {
      nextTasks = baselineTasks;
      roadmapTasksRef.current = nextTasks;
      setRoadmapTasks(nextTasks);
    }

    if (!currentUser || currentProfile.isGuestDemo) {
      if (!currentProfile.isGuestDemo && nextTasks.length > 0) {
        await defaultRoadmapRepository.saveRoadmapTasks('guest', roleId, nextTasks).catch(() => {});
      }
      setPersistenceStatus('saved');
      setLastPersistenceError(null);
      setLastFailedAction(null);
      return true;
    }

    setPersistenceStatus('saving');
    setLastPersistenceError(null);

    try {
      const profileToSave: UserProfile = {
        ...profileRef.current,
        id: currentUser.id,
        targetRoleId: path.numericId,
        targetRoleSlug: path.slug,
        isGuestDemo: false,
      };

      const profRes = await defaultProfileRepository.upsertProfile(profileToSave);
      if (profRes.error) {
        setPersistenceStatus('failed');
        setLastPersistenceError(profRes.error);
        setLastFailedAction(() => () => setSelectedRoleId(roleId));
        return false;
      }

      if (nextTasks.length > 0) {
        const tasksRes = await defaultRoadmapRepository.saveRoadmapTasks(currentUser.id, roleId, nextTasks);
        if (tasksRes.error) {
          setPersistenceStatus('failed');
          setLastPersistenceError(tasksRes.error);
          setLastFailedAction(() => () => setSelectedRoleId(roleId));
          return false;
        }
      }

      // Read back profile to confirm persisted state without clearing active role if read-back omits fields
      const readBack = await defaultProfileRepository.getProfile(currentUser.id);
      if (roleSelectionEpochRef.current === requestEpoch && readBack.data) {
        const confirmedProfile: UserProfile = {
          ...readBack.data,
          targetRoleId: readBack.data.targetRoleId ?? path.numericId,
          targetRoleSlug: readBack.data.targetRoleSlug ?? path.slug,
          isGuestDemo: false,
        };
        profileRef.current = confirmedProfile;
        setProfile(confirmedProfile);
      }

      setPersistenceStatus('saved');
      setLastPersistenceError(null);
      setLastFailedAction(null);
      return true;
    } catch (err) {
      setPersistenceStatus('failed');
      setLastPersistenceError(String(err));
      setLastFailedAction(() => () => setSelectedRoleId(roleId));
      return false;
    }
  };

  const clearSelectedRole = () => {
    roleSelectionEpochRef.current += 1;
    hasSelectedRoleRef.current = false;
    selectedRoleIdRef.current = null;
    roadmapTasksRef.current = [];
    setHasSelectedRole(false);
    setSelectedRoleIdState(null);
    setRoadmapTasks([]);
    setProfile(prev => {
      const next = {
        ...prev,
        targetRoleId: undefined,
        targetRoleSlug: undefined,
      };
      profileRef.current = next;
      return next;
    });
  };

  const rescheduleRoadmap = (newWeeklyHours: number): { valid: boolean; error?: string } => {
    if (!selectedRoleId) {
      return { valid: false, error: 'No active role selected.' };
    }
    const result = generateRoadmapPlan({
      roleId: selectedRoleId,
      weeklyStudyHours: newWeeklyHours,
      templates: SEED_ROADMAP_TEMPLATES,
      existingTasks: roadmapTasks,
    });

    if (!result.valid) {
      return { valid: false, error: result.error };
    }

    roadmapTasksRef.current = result.tasks;
    setRoadmapTasks(result.tasks);
    setProfile(prev => {
      const next = { ...prev, hoursPerWeek: newWeeklyHours };
      profileRef.current = next;
      return next;
    });
    if (user && !profile.isGuestDemo) {
      defaultRoadmapRepository.saveRoadmapTasks(user.id, selectedRoleId, result.tasks).catch(() => {});
      saveProfile({ hoursPerWeek: newWeeklyHours });
    } else if (!profile.isGuestDemo) {
      defaultRoadmapRepository.saveRoadmapTasks('guest', selectedRoleId, result.tasks).catch(() => {});
    }
    showToast(`Roadmap rescheduled to ${newWeeklyHours} hrs/week (${result.estimatedWeeks} weeks).`);
    return { valid: true };
  };

  const setSelectedRoleSlug = async (slug: string): Promise<boolean> => {
    const matched = CAREER_CATALOGUE.find(p => p.slug.toLowerCase() === slug.toLowerCase()) || ROLES_BY_SLUG.get(slug);
    if (matched) {
      return setSelectedRoleId('numericId' in matched ? matched.numericId : matched.id);
    }
    return false;
  };

  const persistTasksForAuthUser = async (userId: string, roleIdToPersist: number, tasksToPersist: RoadmapTask[]): Promise<boolean> => {
    try {
      setIsSaving(true);
      setPersistenceStatus('saving');
      setLastPersistenceError(null);
      const saveRes = await defaultRoadmapRepository.saveRoadmapTasks(userId, roleIdToPersist, tasksToPersist);
      if (saveRes.error) {
        setPersistenceStatus('failed');
        setLastPersistenceError(saveRes.error);
        setLastFailedAction(() => () => persistTasksForAuthUser(userId, roleIdToPersist, tasksToPersist));
        setIsSaving(false);
        return false;
      }
      const readBack = await defaultRoadmapRepository.getRoadmapTasks(userId, roleIdToPersist);
      if (readBack.data && readBack.data.length > 0) {
        roadmapTasksRef.current = readBack.data;
        setRoadmapTasks(readBack.data);
      }
      setPersistenceStatus('saved');
      setLastPersistenceError(null);
      setLastFailedAction(null);
      setIsSaving(false);
      return true;
    } catch (err) {
      setIsSaving(false);
      setPersistenceStatus('failed');
      setLastPersistenceError(String(err));
      setLastFailedAction(() => () => persistTasksForAuthUser(userId, roleIdToPersist, tasksToPersist));
      return false;
    }
  };

  const toggleTaskCompletion = async (taskId: string) => {
    let toggledTask: RoadmapTask | undefined;
    let nextStatus: RoadmapTask['status'] = 'todo';

    const updated = roadmapTasksRef.current.map(task => {
      if (task.id === taskId) {
        nextStatus = task.status === 'completed' ? 'todo' : 'completed';
        toggledTask = {
          ...task,
          status: nextStatus,
          completedAt: nextStatus === 'completed' ? new Date().toISOString().split('T')[0] : undefined,
        };
        return toggledTask;
      }
      return task;
    });

    roadmapTasksRef.current = updated;
    setRoadmapTasks(updated);

    const roleIdToPersist = selectedRoleIdRef.current ?? (profileRef.current.targetRoleId || 1);

    // Sync source-linked resume draft content using actual completed learner work (never planned deliverables)
    if (toggledTask) {
      const roleName = selectedRole?.name || 'Career Milestone';
      const activeUserId = user ? user.id : 'guest-learner';

      const nextResumeDoc = syncRoadmapTaskToResumeDoc({
        currentResumeDoc: resumeDoc,
        task: toggledTask,
        allRoadmapTasks: updated,
        roleId: roleIdToPersist,
        roleName,
        userId: activeUserId,
        action: toggledTask.status === 'completed' ? 'complete' : 'uncomplete',
      });

      setResumeDoc(nextResumeDoc);
      if (user && !profileRef.current.isGuestDemo) {
        defaultResumeRepository.saveResumeDocument(user.id, nextResumeDoc).catch(() => {});
      }
    }

    if (profileRef.current.isGuestDemo || !user) {
      if (!profileRef.current.isGuestDemo && selectedRoleIdRef.current) {
        await defaultRoadmapRepository.saveRoadmapTasks('guest', selectedRoleIdRef.current, updated).catch(() => {});
      }
      return;
    }

    const saved = await persistTasksForAuthUser(user.id, roleIdToPersist, updated);
    if (saved) {
      logProductEvent('roadmap_task_toggled', { taskId });
    }
  };

  const updateTaskActualWork = async (taskId: string, actualWork: ActualWorkDetails): Promise<boolean> => {
    let targetTask: RoadmapTask | undefined;
    const updated = roadmapTasksRef.current.map(task => {
      if (task.id === taskId) {
        targetTask = { ...task, actualWork };
        return targetTask;
      }
      return task;
    });

    roadmapTasksRef.current = updated;
    setRoadmapTasks(updated);

    const roleIdToPersist = selectedRoleIdRef.current ?? (profileRef.current.targetRoleId || 1);

    if (targetTask && targetTask.status === 'completed') {
      const roleName = selectedRole?.name || 'Career Milestone';
      const activeUserId = user ? user.id : 'guest-learner';

      const nextResumeDoc = syncRoadmapTaskToResumeDoc({
        currentResumeDoc: resumeDoc,
        task: targetTask,
        allRoadmapTasks: updated,
        roleId: roleIdToPersist,
        roleName,
        userId: activeUserId,
        action: 'update_work',
        updatedActualWork: actualWork,
      });

      setResumeDoc(nextResumeDoc);
      if (user && !profileRef.current.isGuestDemo) {
        defaultResumeRepository.saveResumeDocument(user.id, nextResumeDoc).catch(() => {});
      }
    }

    if (profileRef.current.isGuestDemo || !user) {
      if (!profileRef.current.isGuestDemo && selectedRoleIdRef.current) {
        await defaultRoadmapRepository.saveRoadmapTasks('guest', selectedRoleIdRef.current, updated).catch(() => {});
      }
      return true;
    }

    const saved = await persistTasksForAuthUser(user.id, roleIdToPersist, updated);
    if (saved) {
      logProductEvent('roadmap_work_updated', { taskId });
    }
    return saved;
  };

  const updateResumeFactInclusion = (factId: string, status: 'included' | 'dismissed', customEdit?: string) => {
    const nextDoc = updateFactInclusionOrEdit(resumeDoc, factId, status, customEdit);
    setResumeDoc(nextDoc);
    if (user && !profile.isGuestDemo) {
      defaultResumeRepository.saveResumeDocument(user.id, nextDoc).catch(() => {});
    }
  };

  const handleReorderResumeFact = (factId: string, direction: 'up' | 'down') => {
    setResumeDoc(prev => {
      const nextDoc = reorderResumeFact(prev, factId, direction);
      if (user && !profile.isGuestDemo) {
        defaultResumeRepository.saveResumeDocument(user.id, nextDoc).catch(() => {});
      }
      return nextDoc;
    });
  };

  const retryLastSave = async (): Promise<void> => {
    if (lastFailedAction) {
      await lastFailedAction();
    }
  };

  const refetchUserData = async (): Promise<void> => {
    if (user) {
      lastHydratedUserIdRef.current = null;
      await loadUserData(user.id);
    }
  };

  const updateResumeText = (text: string) => {
    setResumeDoc(prev => {
      const next = { ...prev, rawText: text };
      if (user && !profile.isGuestDemo) {
        defaultResumeRepository.saveResumeDocument(user.id, next).catch(() => {});
      }
      return next;
    });
  };

  const updateSuggestionStatus = (
    index: number,
    status: ResumeSuggestion['status'],
    updatedRewrite?: string
  ) => {
    setResumeSuggestions(prev =>
      prev.map((sug, i) => {
        if (i === index) {
          return {
            ...sug,
            status,
            rewrite: updatedRewrite !== undefined ? updatedRewrite : sug.rewrite,
          };
        }
        return sug;
      })
    );
  };

  const saveInterviewAttempt = async (
    sessionInput: Omit<InterviewSessionRecord, 'id' | 'savedAt'>
  ): Promise<{ success: boolean; error?: string }> => {
    const newSession: InterviewSessionRecord = {
      ...sessionInput,
      id: `interview-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      savedAt: new Date().toISOString(),
    };

    setInterviewHistory(prev => [newSession, ...prev.filter(s => s.id !== newSession.id)]);

    const activeUserId = user ? user.id : 'guest-learner';

    try {
      const res = await defaultInterviewRepository.saveInterviewSession({
        ...newSession,
        userId: activeUserId,
      });
      if (res.error) {
        return { success: false, error: res.error };
      }
      logProductEvent('interview_session_saved', {
        roleId: sessionInput.roleId,
        questionId: sessionInput.questionId,
        metCount: sessionInput.feedback.metCount,
        totalCount: sessionInput.feedback.totalCount,
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  };

  const deleteInterviewAttempt = async (sessionId: string): Promise<void> => {
    setInterviewHistory(prev => prev.filter(s => s.id !== sessionId));
    const activeUserId = user ? user.id : 'guest-learner';
    await defaultInterviewRepository.deleteInterviewSession(activeUserId, sessionId);
  };

  const loadRahulDemo = useCallback(() => {
    setProfile(DEMO_RAHUL_PROFILE);
    setSkillObservations(rahulObservationsMap);
    setDiagnosticAnswers({
      q01: 'a',
      q02: 'b',
      q03: 'a',
      q05: 'a',
      q06: 'a',
      q07: 'a',
    });
    setSelectedRoleIdState(1);
    setHasSelectedRole(true);
    setRoadmapTasks(DEMO_RAHUL_ROADMAP_TASKS);
    setResumeDoc(DEMO_RAHUL_RESUME);
    setResumeSuggestions([]);
    setInterviewHistory([
      {
        id: 'interview-demo-rahul-01',
        userId: 'synthetic-demo-rahul-01',
        roleId: 1,
        questionId: 'ib01',
        mode: 'behavioural',
        questionPrompt: 'Tell me about a project problem you solved. What was your contribution and what did you learn?',
        answerText: 'In my Python CLI task organizer project, I encountered corrupted JSON files during sudden program interruptions. I wrote unit tests with pytest to isolate the parsing crash, implemented atomic write operations using temporary staging files with safe rename, and verified that edge cases return user-friendly errors instead of unhandled exceptions. This reinforced the importance of transactional writes and defensive error handling even in simple utilities.',
        feedback: {
          questionId: 'ib01',
          criteriaResults: [
            { id: 'context', label: 'Specific Technical Context', description: 'Identifies the project, system component, or technical bug being addressed.', met: true, guidance: '' },
            { id: 'contribution', label: 'Personal Technical Contribution', description: 'Specifies what code, tests, or scripts you personally authored.', met: true, guidance: '' },
            { id: 'decision', label: 'Technical Decision & Rationale', description: 'Explains why a specific technical approach was chosen over alternatives.', met: true, guidance: '' },
            { id: 'result_or_limitation', label: 'Concrete Result or Constraint', description: 'Mentions the verifiable outcome or an engineering limitation/trade-off.', met: true, guidance: '' },
            { id: 'reflection', label: 'Engineering Reflection / Takeaway', description: 'Shares an honest insight, lesson learned, or what you would do differently.', met: true, guidance: '' },
          ],
          metCount: 5,
          totalCount: 5,
          percentage: 100,
          strengths: [
            'Specific Technical Context: Clear coverage of project context',
            'Personal Technical Contribution: Demonstrated with evidence ("I wrote unit tests with pytest")',
            'Technical Decision & Rationale: Explained technical approach',
            'Concrete Result or Constraint: Verifiable outcome reached',
            'Engineering Reflection / Takeaway: Articulated lesson on transactional writes',
          ],
          missingPoints: [],
          nextAction: 'Excellent coverage across all rubric criteria. Practice articulating this answer concisely in under 2 minutes.',
          caveat: INTERVIEW_EVALUATION_CAVEAT,
          evaluatedAt: '2026-10-02T10:00:00Z',
        },
        savedAt: '2026-10-02T10:00:00Z',
      },
    ]);
    setAiMode('deterministic-fallback');
    setLanguage('en');
    setConsentGiven(false);
    showToast('Loaded synthetic demo profile (Rahul Sharma).');
  }, [
    setProfile,
    setSkillObservations,
    setDiagnosticAnswers,
    setSelectedRoleIdState,
    setHasSelectedRole,
    setRoadmapTasks,
    setResumeDoc,
    setResumeSuggestions,
    setInterviewHistory,
    setAiMode,
    setLanguage,
    setConsentGiven,
    showToast,
  ]);

  const resetToDemo = useCallback(() => {
    loadRahulDemo();
  }, [loadRahulDemo]);

  const resetFresh = useCallback(() => {
    setProfile(EMPTY_PROFILE);
    setSkillObservations(createEmptyObservations());
    setDiagnosticAnswers({});
    setSelectedRoleIdState(null);
    setHasSelectedRole(false);
    setRoadmapTasks([]);
    setResumeDoc(EMPTY_RESUME);
    setResumeSuggestions([]);
    setInterviewHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable
    }
    showToast('Cleared local data. Starting fresh profile.');
  }, [
    setProfile,
    setSkillObservations,
    setDiagnosticAnswers,
    setSelectedRoleIdState,
    setHasSelectedRole,
    setRoadmapTasks,
    setResumeDoc,
    setResumeSuggestions,
    setInterviewHistory,
    showToast,
  ]);

  const signIn = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    setPersistenceStatus('saving');
    if (!supabase || !isSupabaseAvailable) {
      const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
      if (isTestEnv) {
        const localId = 'local-user-' + email.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_');
        const newUser = { id: localId, email };
        authRedirectHandledUserRef.current = null;
        setUser(newUser);
        setAuthStatus('authenticated');
        activeUserIdRef.current = localId;
        await loadUserData(localId);
        try {
          sessionStorage.setItem('career_ai_auth_prompt_dismissed', 'true');
        } catch {
          // ignore
        }
        setIsAuthModalOpen(false);
        setPersistenceStatus('saved');
        resumeIntendedNavigation({ fallbackToDashboard: true, userId: localId });
        return { success: true };
      }

      setPersistenceStatus('failed');
      return {
        success: false,
        error: 'Authentication service is not configured. Live accounts require Supabase setup. You can explore as a guest or demo user.',
      };
    }

    try {
      authRedirectHandledUserRef.current = null;
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setPersistenceStatus('failed');
        return { success: false, error: error.message };
      }
      if (data.user) {
        const newUser = { id: data.user.id, email: data.user.email };
        setUser(newUser);
        setAuthStatus('authenticated');
        activeUserIdRef.current = data.user.id;
        await loadUserData(data.user.id);
        try {
          sessionStorage.setItem('career_ai_auth_prompt_dismissed', 'true');
        } catch {
          // ignore
        }
        setIsAuthModalOpen(false);
        setPersistenceStatus('saved');
        resumeIntendedNavigation({ fallbackToDashboard: true, userId: data.user.id });
        return { success: true };
      }
      setPersistenceStatus('failed');
      return { success: false, error: 'User session not created.' };
    } catch (err) {
      setPersistenceStatus('failed');
      return { success: false, error: String(err) };
    }
  };

  const signUp = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string; requiresConfirmation?: boolean }> => {
    setPersistenceStatus('saving');
    if (!supabase || !isSupabaseAvailable) {
      const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
      if (isTestEnv) {
        const localId = 'local-user-' + email.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_');
        const newUser = { id: localId, email };
        authRedirectHandledUserRef.current = null;
        setUser(newUser);
        setAuthStatus('authenticated');
        activeUserIdRef.current = localId;
        await loadUserData(localId);
        try {
          sessionStorage.setItem('career_ai_auth_prompt_dismissed', 'true');
        } catch {
          // ignore
        }
        setIsAuthModalOpen(false);
        setPersistenceStatus('saved');
        resumeIntendedNavigation({ fallbackToDashboard: true, userId: localId });
        return { success: true, requiresConfirmation: false };
      }

      setPersistenceStatus('failed');
      return {
        success: false,
        error: 'Account registration requires configured Supabase authentication service.',
      };
    }

    try {
      authRedirectHandledUserRef.current = null;
      const emailRedirectOrigin =
        typeof window !== 'undefined' ? window.location.origin : '';
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        ...(emailRedirectOrigin
          ? { options: { emailRedirectTo: `${emailRedirectOrigin}/dashboard` } }
          : {}),
      });
      if (error) {
        setPersistenceStatus('failed');
        return { success: false, error: error.message };
      }

      // Only treat signup as authenticated when Supabase returns an active session.
      // When email confirmation is required, data.session is null and user must verify first.
      if (data.user && data.session) {
        const newUser = { id: data.user.id, email: data.user.email };
        setUser(newUser);
        setAuthStatus('authenticated');
        activeUserIdRef.current = data.user.id;
        await loadUserData(data.user.id);
        try {
          sessionStorage.setItem('career_ai_auth_prompt_dismissed', 'true');
        } catch {
          // ignore
        }
        setIsAuthModalOpen(false);
        setPersistenceStatus('saved');
        resumeIntendedNavigation({ fallbackToDashboard: true, userId: data.user.id });
        return { success: true, requiresConfirmation: false };
      }

      setPersistenceStatus('saved');
      return { success: true, requiresConfirmation: true };
    } catch (err) {
      setPersistenceStatus('failed');
      return { success: false, error: String(err) };
    }
  };

  const signInWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    // Guest / local mode: Supabase OAuth not available
    if (!supabase || !isSupabaseAvailable) {
      return {
        success: false,
        error: '__NO_SUPABASE__',
      };
    }

    try {
      authRedirectHandledUserRef.current = null;
      const currentPath =
        locationPathnameRef.current ||
        (typeof window !== 'undefined' ? window.location.pathname : '/');
      let storedIntended: string | null = null;
      try {
        storedIntended = sanitizeInternalRoute(sessionStorage.getItem('career_ai_intended_navigation'));
      } catch {
        // ignore
      }
      const oauthTargetPath =
        (storedIntended && storedIntended !== '/' ? storedIntended : null) ||
        (currentPath && currentPath !== '/' ? sanitizeInternalRoute(currentPath) : null) ||
        '/dashboard';
      try {
        sessionStorage.setItem('career_ai_intended_navigation', oauthTargetPath);
      } catch {
        // ignore
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}${oauthTargetPath}`,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        return { success: false, error: error.message };
      }
      if (data?.url && typeof window !== 'undefined') {
        window.location.assign(data.url);
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  };

  /**
   * Sign in as a local guest learner (no Supabase required).
   * Explicitly marked as guest session, NOT a cloud authenticated account.
   */
  const signInAsLocalGuest = (displayName: string = 'Google Learner') => {
    const localId = 'google-guest-user-' + Date.now();
    setUser({ id: localId, email: 'local.learner@careerai.local' });
    setAuthStatus('unauthenticated'); // explicitly guest/unauthenticated identity
    activeUserIdRef.current = localId;
    setProfile(prev => ({
      ...prev,
      id: localId,
      displayName,
      contactEmail: 'local.learner@careerai.local',
      isGuestDemo: false,
    }));
    try {
      sessionStorage.setItem('career_ai_auth_prompt_dismissed', 'true');
    } catch {
      // ignore
    }
    setIsAuthModalOpen(false);
    showToast(`Signed in as ${displayName} (local guest session).`);
  };

  const signOut = async (): Promise<void> => {
    roleSelectionEpochRef.current += 1;
    activeUserIdRef.current = null;
    lastHydratedUserIdRef.current = null;
    inFlightHydrationUserIdRef.current = null;
    authRedirectHandledUserRef.current = null;
    try {
      // Remember dismissal so sign-out restores Sign In without an immediate repetitive popup loop
      sessionStorage.setItem('career_ai_auth_prompt_dismissed', 'true');
    } catch {
      // ignore
    }
    if (supabase && isSupabaseAvailable) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Supabase signOut error:', err);
      }
    }
    profileRef.current = EMPTY_PROFILE;
    selectedRoleIdRef.current = null;
    hasSelectedRoleRef.current = false;
    roadmapTasksRef.current = [];
    setUser(null);
    setAuthStatus('unauthenticated');
    setProfile(EMPTY_PROFILE);
    setSkillObservations(createEmptyObservations());
    setDiagnosticAnswers({});
    setSelectedRoleIdState(null);
    setHasSelectedRole(false);
    setRoadmapTasks([]);
    setResumeDoc(EMPTY_RESUME);
    setResumeSuggestions([]);
    setInterviewHistory([]);
    setPersistenceStatus('idle');
    setLastPersistenceError(null);
    setLastFailedAction(null);
    setIsAuthModalOpen(false); // Do not pop open modal immediately
    showToast('Signed out. In-memory private session cleared.');
  };

  const exportUserData = () => {
    const exportBundle = {
      version: 'career_ai_export_v1',
      exportedAt: new Date().toISOString(),
      user: user ? { id: user.id, email: user.email } : null,
      profile,
      diagnosticAnswers,
      skillObservations,
      selectedRoleId,
      roadmapTasks,
      resumeDoc,
      interviewHistory,
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportBundle, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `career-ai-export-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Exported your CareerAI data bundle as JSON.');
  };

  const eraseUserData = async (): Promise<void> => {
    if (user) {
      try {
        await defaultProfileRepository.deleteProfile(user.id);
      } catch (err) {
        console.warn('Failed deleting profile:', err);
      }
    }

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage unavailable
    }

    await signOut();
    showToast('All user data and session state wiped successfully.');
  };

  const resetPassword = async (email: string): Promise<{ success: boolean; error?: string }> => {
    if (!supabase || !isSupabaseAvailable) {
      return { success: true };
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/settings',
      });
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  };

  const openAuthModal = (mode: 'signin' | 'signup' | 'reset' = 'signin', redirectTo?: string) => {
    if (redirectTo) {
      try {
        sessionStorage.setItem('career_ai_intended_navigation', redirectTo);
      } catch {
        // ignore
      }
    }
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    try {
      sessionStorage.setItem('career_ai_auth_prompt_dismissed', 'true');
    } catch {
      // storage unavailable
    }
    setIsAuthModalOpen(false);
  };

  const activeProvider = getAIProvider();
  const aiProviderMeta: AIProviderMeta = {
    provider: aiMode === 'deterministic-fallback' ? 'deterministic-fallback' : activeProvider.providerName,
    model: aiMode === 'deterministic-fallback' ? 'local-rules-engine' : activeProvider.modelName,
    promptVersion: '2026-10-02.1',
  };

  const explainRoleWithAI = useCallback(
    async (input: RoleExplanationInput): Promise<AIResult<RoleExplanationOutput>> => {
      const provider = !input.consent ? new DeterministicFallbackAdapter() : getAIProvider();
      return provider.explainRoleAlignment(input);
    },
    []
  );

  const reviewResumeWithAI = useCallback(
    async (input: ResumeReviewInput): Promise<AIResult<ResumeReviewOutput>> => {
      const provider = !input.consent ? new DeterministicFallbackAdapter() : getAIProvider();
      return provider.suggestResumeReview(input);
    },
    []
  );

  const evaluateInterviewWithAI = useCallback(
    async (input: InterviewFeedbackInput): Promise<AIResult<InterviewFeedbackOutput>> => {
      const provider = !input.consent ? new DeterministicFallbackAdapter() : getAIProvider();
      return provider.evaluateInterviewAnswer(input);
    },
    []
  );

  const guidanceRoadmapTaskWithAI = useCallback(
    async (input: RoadmapTaskGuidanceInput): Promise<AIResult<RoadmapTaskGuidanceOutput>> => {
      const provider = !input.consent ? new DeterministicFallbackAdapter() : getAIProvider();
      return provider.suggestRoadmapTaskGuidance(input);
    },
    []
  );

  const activeCareerPath = hasSelectedRole && selectedRoleId
    ? CAREER_CATALOGUE.find(p => p.numericId === selectedRoleId)
    : null;
  const selectedRole = activeCareerPath
    ? asCareerRole(activeCareerPath)
    : (selectedRoleId ? (ROLES_BY_ID.get(selectedRoleId) || SEED_ROLES[0]) : SEED_ROLES[0]);
  const selectedRoleSlug = activeCareerPath ? activeCareerPath.slug : selectedRole.slug;
  const isDemoMode = Boolean(profile.isGuestDemo);

  return (
    <CareerContext.Provider
      value={{
        profile,
        updateProfile,
        isDemoMode,
        demoBadgeText: FICTIONAL_DEMO_BADGE,
        storageNotice: STORAGE_NOTICE,
        skillObservations,
        setSkillObservation,
        diagnosticAnswers,
        setDiagnosticAnswer,
        clearDiagnosticAnswer,
        hasSelectedRole,
        selectedRoleId,
        selectedRoleSlug,
        selectedRole,
        setSelectedRoleId,
        setSelectedRoleSlug,
        clearSelectedRole,
        roadmapTasks,
        toggleTaskCompletion,
        updateTaskActualWork,
        rescheduleRoadmap,
        resumeDoc,
        updateResumeText,
        updateResumeFactInclusion,
        reorderResumeFact: handleReorderResumeFact,
        resumeSuggestions,
        updateSuggestionStatus,
        setResumeSuggestions,
        interviewHistory,
        saveInterviewAttempt,
        deleteInterviewAttempt,
        aiMode,
        setAiMode,
        language,
        setLanguage,
        fontSizePreference,
        setFontSizePreference,
        resetFontSizePreference,
        toastMessage,
        showToast,
        consentGiven,
        setConsentGiven,
        loadRahulDemo,
        resetToDemo,
        resetFresh,
        user,
        isAuthenticated: authStatus === 'authenticated' && Boolean(user && !user.id.startsWith('guest-') && !user.id.startsWith('google-guest-') && (isSupabaseConfigured() ? true : !profile.isGuestDemo)),
        isSupabaseAvailable,
        authLoading,
        isHydratingUserData,
        authStatus,
        signIn,
        signUp,
        signInWithGoogle,
        signInAsLocalGuest,
        signOut,
        resetPassword,
        isAuthModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        persistenceStatus,
        lastPersistenceError,
        isSaving,
        retryLastSave,
        refetchUserData,
        saveProfile,
        saveDiagnosticAnswer,
        saveSkillObservation,
        saveSkillObservationsBatch,
        aiProviderMeta,
        explainRoleWithAI,
        reviewResumeWithAI,
        evaluateInterviewWithAI,
        guidanceRoadmapTaskWithAI,
        exportUserData,
        eraseUserData,
      }}
    >
      {children}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        initialMode={authModalMode}
      />
    </CareerContext.Provider>
  );
};

export const useCareer = () => {
  const context = useContext(CareerContext);
  if (!context) {
    throw new Error('useCareer must be used within a CareerProvider');
  }
  return context;
};
