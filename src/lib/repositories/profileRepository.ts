import type { UserProfile } from '../../types';
import type { IProfileRepository, RepositoryResult } from './types';
import { supabase, isSupabaseConfigured } from '../supabaseClient';
import { STORAGE_KEY, EMPTY_PROFILE } from '../../context/careerConstants';
import { getCareerPathBySlug, getCareerPathById } from '../../data/careerCatalogue';

export class LocalProfileRepository implements IProfileRepository {
  private storageKey: string;

  constructor(storageKey: string = STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  async getProfile(userId: string): Promise<RepositoryResult<UserProfile>> {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return { data: EMPTY_PROFILE, error: null };
      }
      const isUserScoped = Boolean(userId && !userId.startsWith('guest'));
      const key = isUserScoped ? `career_ai_profile_${userId}` : this.storageKey;
      const raw = window.localStorage.getItem(key);
      if (!raw) return { data: EMPTY_PROFILE, error: null };
      const parsed = JSON.parse(raw);
      const loaded = isUserScoped ? parsed : parsed.profile;
      return { data: loaded ? { ...EMPTY_PROFILE, ...loaded } : EMPTY_PROFILE, error: null };
    } catch (err) {
      return { data: EMPTY_PROFILE, error: String(err) };
    }
  }

  async upsertProfile(profile: UserProfile): Promise<RepositoryResult<UserProfile>> {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return { data: profile, error: null };
      }
      const isUserScoped = Boolean(profile.id && !profile.id.startsWith('guest'));
      if (isUserScoped) {
        const key = `career_ai_profile_${profile.id}`;
        const raw = window.localStorage.getItem(key);
        const existing = raw ? JSON.parse(raw) : {};
        const merged = { ...EMPTY_PROFILE, ...existing, ...profile };
        window.localStorage.setItem(key, JSON.stringify(merged));
        return { data: merged, error: null };
      } else {
        const raw = window.localStorage.getItem(this.storageKey);
        const state = raw ? JSON.parse(raw) : {};
        const existing = state.profile || {};
        const merged = { ...EMPTY_PROFILE, ...existing, ...profile };
        state.profile = merged;
        window.localStorage.setItem(this.storageKey, JSON.stringify(state));
        return { data: merged, error: null };
      }
    } catch (err) {
      return { data: null, error: String(err) };
    }
  }

  async deleteProfile(userId: string): Promise<RepositoryResult<void>> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(`career_ai_profile_${userId}`);
      }
      return { data: undefined, error: null };
    } catch (err) {
      return { data: null, error: String(err) };
    }
  }
}

function isUuid(val: string | null | undefined): boolean {
  return Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
}

export class SupabaseProfileRepository implements IProfileRepository {
  async getProfile(userId: string): Promise<RepositoryResult<UserProfile>> {
    if (!supabase || !isSupabaseConfigured() || !isUuid(userId)) {
      return new LocalProfileRepository().getProfile(userId);
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        return { data: null, error: error.message };
      }

      if (!data) {
        return { data: EMPTY_PROFILE, error: null };
      }

      const profile: UserProfile = {
        id: data.id,
        displayName: data.display_name || '',
        username: data.username || undefined,
        contactEmail: data.contact_email || undefined,
        profileImageUrl: data.profile_image_url || undefined,
        profileImageStorageKey: data.profile_image_storage_key || undefined,
        learnerStage: (data.learner_stage as UserProfile['learnerStage']) || undefined,
        schoolClass: data.school_class || undefined,
        stream: (data.stream as UserProfile['stream']) || undefined,
        degree: data.degree || undefined,
        specialization: data.specialization || undefined,
        institution: data.institution || undefined,
        expectedGraduationYear: data.expected_graduation_year || undefined,
        branch: data.branch || '',
        studyYear: data.learning_status || (data.study_year ? String(data.study_year) : ''),
        learningStatus: data.learning_status || undefined,
        hoursPerWeek: data.hours_per_week ? Number(data.hours_per_week) : 8,
        preferredRoles: data.preferred_roles || [],
        preferredRoleIds: (() => {
          const resolved = data.target_role_id !== null && data.target_role_id !== undefined
            ? Number(data.target_role_id)
            : (data.target_role_slug ? getCareerPathBySlug(data.target_role_slug)?.numericId : undefined);
          return resolved ? [resolved] : (data.target_role_id ? [data.target_role_id] : []);
        })(),
        cgpa: data.cgpa || '',
        locationPreference: data.location_preference || '',
        currentSkills: data.current_skills || [],
        interests: data.interests || [],
        favoriteSubjects: data.favorite_subjects || [],
        preferredWorkDirection: data.preferred_work_direction || undefined,
        projectFacts: data.project_facts || '',
        portfolioUrl: data.portfolio_url || undefined,
        githubUrl: data.github_url || undefined,
        linkedinUrl: data.linkedin_url || undefined,
        isGuestDemo: false,
        targetRoleId: data.target_role_id !== null && data.target_role_id !== undefined
          ? Number(data.target_role_id)
          : (data.target_role_slug ? getCareerPathBySlug(data.target_role_slug)?.numericId : undefined),
        targetRoleSlug: data.target_role_slug || (() => {
          const resolved = data.target_role_id !== null && data.target_role_id !== undefined
            ? Number(data.target_role_id)
            : undefined;
          return resolved ? getCareerPathById(resolved)?.slug : undefined;
        })(),
        fontSizePreference: (data.font_size_preference as UserProfile['fontSizePreference']) || undefined,
      };

      return { data: profile, error: null };
    } catch (err) {
      return { data: null, error: String(err) };
    }
  }

  async upsertProfile(profile: UserProfile): Promise<RepositoryResult<UserProfile>> {
    if (!supabase || !isSupabaseConfigured() || !isUuid(profile.id)) {
      return new LocalProfileRepository().upsertProfile(profile);
    }

    try {
      // 1. Fetch existing profile to merge and prevent erasing unrelated fields during partial updates
      let existingProfile: UserProfile = EMPTY_PROFILE;
      const existingRes = await this.getProfile(profile.id);
      if (existingRes.data && existingRes.data.id) {
        existingProfile = existingRes.data;
      }

      // 2. Merge existing with incoming changes
      const merged: UserProfile = {
        ...existingProfile,
        ...profile,
      };

      const studyYearText = profile.learningStatus || profile.studyYear || existingProfile.learningStatus || existingProfile.studyYear || '';
      const studyYearNum = parseInt(studyYearText, 10);
      const validStudyYear = !isNaN(studyYearNum) && studyYearNum >= 1 && studyYearNum <= 8 ? studyYearNum : null;

      const hoursNum = typeof merged.hoursPerWeek === 'number' && !isNaN(merged.hoursPerWeek) ? merged.hoursPerWeek : 8;
      const hasIncomingRoleId = Object.prototype.hasOwnProperty.call(profile, 'targetRoleId');
      const hasIncomingRoleSlug = Object.prototype.hasOwnProperty.call(profile, 'targetRoleSlug');
      const targetRoleId = hasIncomingRoleId ? profile.targetRoleId : existingProfile.targetRoleId;
      const resolvedTargetRoleSlug = hasIncomingRoleSlug
        ? profile.targetRoleSlug || null
        : hasIncomingRoleId
        ? (targetRoleId ? getCareerPathById(targetRoleId)?.slug || null : null)
        : (existingProfile.targetRoleSlug || (targetRoleId ? getCareerPathById(targetRoleId)?.slug || null : null));

      const payload = {
        id: merged.id,
        display_name: merged.displayName || null,
        username: merged.username || null,
        contact_email: merged.contactEmail || null,
        profile_image_url: merged.profileImageUrl || null,
        profile_image_storage_key: merged.profileImageStorageKey || null,
        learner_stage: merged.learnerStage || null,
        school_class: merged.schoolClass || null,
        stream: merged.stream || null,
        degree: merged.degree || null,
        specialization: merged.specialization || null,
        institution: merged.institution || null,
        expected_graduation_year: merged.expectedGraduationYear || null,
        branch: merged.branch || null,
        study_year: validStudyYear,
        learning_status: studyYearText || null,
        hours_per_week: hoursNum,
        preferred_roles: merged.preferredRoles || [],
        location_preference: merged.locationPreference || null,
        cgpa: merged.cgpa || null,
        current_skills: merged.currentSkills || [],
        interests: merged.interests || [],
        favorite_subjects: merged.favoriteSubjects || [],
        preferred_work_direction: merged.preferredWorkDirection || null,
        project_facts: merged.projectFacts || null,
        target_role_id: targetRoleId !== undefined ? targetRoleId : null,
        target_role_slug: resolvedTargetRoleSlug,
        portfolio_url: merged.portfolioUrl || null,
        github_url: merged.githubUrl || null,
        linkedin_url: merged.linkedinUrl || null,
        font_size_preference: merged.fontSizePreference || null,
        updated_at: new Date().toISOString(),
      };

      let activePayload: Record<string, unknown> = payload;
      let { error } = await supabase
        .from('profiles')
        .upsert(activePayload)
        .select('*')
        .single();

      // Handle unapplied migration 0005 where profiles.learning_status does not yet exist
      if (
        error &&
        (error.message.includes('learning_status') ||
          error.code === 'PGRST204' ||
          error.code === '42703')
      ) {
        console.warn('Remote profiles table missing learning_status column. Retrying without learning_status:', error.message);
        const { learning_status: _omitted, ...withoutLearningStatus } = activePayload;
        void _omitted;
        activePayload = withoutLearningStatus;
        const retrySchemaRes = await supabase
          .from('profiles')
          .upsert(activePayload)
          .select('*')
          .single();
        error = retrySchemaRes.error;
      }

      // Gracefully handle foreign key constraint violation on target_role_id:
      // If the remote Supabase career_roles table only has starter roles seeded (e.g. 1, 2, 3)
      // and does not yet have expanded roles (e.g. 19 AI Engineer), retry saving with target_role_id: null
      // while preserving target_role_slug so the user's profile is saved with 100% success.
      if (error && (error.message.includes('profiles_target_role_id_fkey') || error.message.includes('target_role_id') || error.message.includes('foreign key constraint'))) {
        console.warn('Remote career_roles FK violation on target_role_id. Retrying with target_role_slug anchor:', error.message);
        const fallbackPayload = {
          ...activePayload,
          target_role_id: null,
          target_role_slug: resolvedTargetRoleSlug,
        };
        const retryRes = await supabase
          .from('profiles')
          .upsert(fallbackPayload)
          .select('*')
          .single();

        error = retryRes.error;
      }

      if (error) {
        return { data: null, error: error.message };
      }

      return {
        data: {
          ...merged,
          targetRoleId,
          targetRoleSlug: resolvedTargetRoleSlug || undefined,
        },
        error: null,
      };
    } catch (err) {
      return { data: null, error: String(err) };
    }
  }

  async deleteProfile(userId: string): Promise<RepositoryResult<void>> {
    if (!supabase || !isSupabaseConfigured() || !isUuid(userId)) {
      return new LocalProfileRepository().deleteProfile(userId);
    }

    try {
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      if (error) {
        return { data: null, error: error.message };
      }

      return { data: undefined, error: null };
    } catch (err) {
      return { data: null, error: String(err) };
    }
  }
}

export const defaultProfileRepository: IProfileRepository = new SupabaseProfileRepository();
