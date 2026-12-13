import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { UserProfile, CareerPath } from '../types';
import type { PathRecommendation } from '../lib/pathRecommendations';
import { CAREER_CATALOGUE, getCareerPathById, getCareerPathBySlug } from '../data/careerCatalogue';
import {
  Eyebrow,
  PrimaryButton,
  SecondaryButton,
  DarkCard,
  StatusBadge,
} from './DesignSystem';
import {
  Code2,
  Database,
  Palette,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Compass,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { CareerContext } from '../context/CareerContext';
import type { RoleExplanationOutput } from '../lib/ai-adapter';
import { AIConsentBanner } from './AIConsentBanner';

export interface BranchingPathTreeProps {
  profile?: UserProfile;
  recommendations: PathRecommendation[];
  selectedRoleId?: number | null;
  selectedRoleSlug?: string | null;
  onSelectRole?: (slug: string) => void;
  skillObservations?: Record<number, number | null>;
  onActivateRole?: (roleId: number, roleTitle: string) => void;
  onOpenCustomizer?: () => void;
  applyKey?: number;
}

export const BranchingPathTree: React.FC<BranchingPathTreeProps> = ({
  profile: propProfile,
  recommendations,
  selectedRoleId,
  selectedRoleSlug,
  skillObservations: propSkillObservations,
  onActivateRole,
  onOpenCustomizer,
  applyKey,
}) => {
  const navigate = useNavigate();
  const careerCtx = React.useContext(CareerContext);
  const contextProfile = careerCtx?.profile;
  const contextSkillObservations = careerCtx?.skillObservations;
  const explainRoleWithAI = careerCtx?.explainRoleWithAI;
  const consentGiven = careerCtx?.consentGiven ?? false;
  const setConsentGiven = careerCtx?.setConsentGiven;
  const showToast = careerCtx?.showToast;
  const profile = propProfile || contextProfile || ({} as UserProfile);
  const skillObservations = propSkillObservations || contextSkillObservations || {};

  // Find matching CareerPath objects for recommendations
  const resolvedPaths = useMemo(() => {
    const list: Array<{
      rec: Partial<PathRecommendation> & { id: string; title: string; whySuggested: string };
      path: CareerPath;
    }> = [];

    // 1. Collect all explicit target IDs from profile
    const explicitIds = new Set<number>();
    if (typeof profile?.targetRoleId === 'number' && profile.targetRoleId > 0) {
      explicitIds.add(profile.targetRoleId);
    }
    if (Array.isArray(profile?.preferredRoleIds)) {
      profile.preferredRoleIds.forEach((id) => {
        if (typeof id === 'number' && id > 0) explicitIds.add(id);
      });
    }

    // 2. Ensure explicit target roles from catalogue are included first
    explicitIds.forEach((id) => {
      const explicitPath = getCareerPathById(id);
      if (explicitPath) {
        const matchingRec = recommendations.find(
          (r) => r.cataloguePathId === id || r.cataloguePathSlug === explicitPath.slug
        );
        list.push({
          rec: matchingRec || {
            id: `rec-explicit-${explicitPath.slug}`,
            title: explicitPath.title,
            badge: 'Target Career Path',
            whySuggested: 'Explicitly selected target career direction.',
          },
          path: explicitPath,
        });
      }
    });

    // 3. Add recommendations from matcher (deduplicating by numericId)
    recommendations.forEach((rec) => {
      let matched: CareerPath | undefined;
      if (rec.cataloguePathId) {
        matched = getCareerPathById(rec.cataloguePathId);
      }
      if (!matched && rec.cataloguePathSlug) {
        matched = getCareerPathBySlug(rec.cataloguePathSlug);
      }
      if (!matched) {
        // Fallback matching by role name or title
        matched = CAREER_CATALOGUE.find(
          (p) =>
            p.title.toLowerCase().includes(rec.title.toLowerCase()) ||
            rec.title.toLowerCase().includes(p.title.toLowerCase())
        );
      }
      if (matched && !list.some((item) => item.path.numericId === matched!.numericId)) {
        list.push({ rec, path: matched });
      }
    });

    // 4. Invariant: At most three primary options unless explicit multiple selections need representation.
    // Never hide a user's explicit selected targets.
    const explicitItems = list.filter((item) => explicitIds.has(item.path.numericId));
    const nonExplicitItems = list.filter((item) => !explicitIds.has(item.path.numericId));

    if (explicitItems.length >= 3) {
      // Multiple explicit selections: show all explicit targets
      return explicitItems;
    }

    // At most 3 total (all explicit targets + top recommendations up to 3)
    const needed = 3 - explicitItems.length;
    return [...explicitItems, ...nonExplicitItems.slice(0, needed)];
  }, [profile?.targetRoleId, profile?.preferredRoleIds, recommendations]);

  // Group resolved paths into domains/branches
  const branches = useMemo(() => {
    const map = new Map<string, {
      id: string;
      title: string;
      icon: React.ReactNode;
      items: Array<{ rec: Partial<PathRecommendation> & { id: string; title: string; whySuggested: string }; path: CareerPath }>;
    }>();

    map.set('software_engineering', {
      id: 'software_engineering',
      title: 'Software & Engineering',
      icon: <Code2 size={16} color="var(--color-tangerine)" aria-hidden="true" />,
      items: [],
    });
    map.set('data_ai', {
      id: 'data_ai',
      title: 'Data & AI',
      icon: <Database size={16} color="var(--color-tangerine)" aria-hidden="true" />,
      items: [],
    });
    map.set('design_product', {
      id: 'design_product',
      title: 'Design & Product',
      icon: <Palette size={16} color="var(--color-tangerine)" aria-hidden="true" />,
      items: [],
    });

    resolvedPaths.forEach((item) => {
      const cat = item.path.category;
      if (map.has(cat)) {
        map.get(cat)!.items.push(item);
      } else {
        map.get('software_engineering')!.items.push(item);
      }
    });

    // Filter to branches that have at least one recommended role
    return Array.from(map.values()).filter((b) => b.items.length > 0);
  }, [resolvedPaths]);

  // State for user manually previewing a node
  const [userSelectedSlug, setUserSelectedSlug] = useState<string | null>(null);
  const [prevApplyKey, setPrevApplyKey] = useState(applyKey);
  // Reset manual preview selection upon a new Apply commit
  if (applyKey !== prevApplyKey) {
    setPrevApplyKey(applyKey);
    setUserSelectedSlug(null);
  }

  // Accordion state for compact "Why this direction?"
  const [expandedWhySlug, setExpandedWhySlug] = useState<string | null>(null);

  // Top-to-bottom animation trigger on genuine new Apply
  const [isAnimating, setIsAnimating] = useState(false);
  const prevAnimRef = useRef(applyKey ?? 0);

  useEffect(() => {
    if (applyKey !== undefined && applyKey > 0 && applyKey !== prevAnimRef.current) {
      prevAnimRef.current = applyKey;
      const frame = requestAnimationFrame(() => {
        setIsAnimating(true);
      });
      const timer = setTimeout(() => {
        setIsAnimating(false);
      }, 750);
      return () => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
      };
    }
  }, [applyKey]);

  // Default open behavior:
  // - If an explicit target role exists, open its path by default after Apply.
  // - If only suggestions exist, invite the learner to choose a direction node.
  const targetRoleSlug = useMemo(() => {
    const idToMatch = selectedRoleId || profile?.targetRoleId;
    if (idToMatch) {
      const matched = resolvedPaths.find((p) => p.path.numericId === idToMatch);
      if (matched) return matched.path.slug;
    }
    if (selectedRoleSlug) {
      const matched = resolvedPaths.find((p) => p.path.slug === selectedRoleSlug);
      if (matched) return matched.path.slug;
    }
    return null;
  }, [selectedRoleId, profile?.targetRoleId, selectedRoleSlug, resolvedPaths]);

  const activeRoleSlug = useMemo(() => {
    if (userSelectedSlug && resolvedPaths.some((p) => p.path.slug === userSelectedSlug)) {
      return userSelectedSlug;
    }
    return targetRoleSlug;
  }, [userSelectedSlug, resolvedPaths, targetRoleSlug]);

  const activeItem = useMemo(() => {
    if (!activeRoleSlug) return null;
    return resolvedPaths.find((item) => item.path.slug === activeRoleSlug) || null;
  }, [resolvedPaths, activeRoleSlug]);

  const activePath = activeItem?.path;
  const isSelectedActiveRoadmap = activePath && selectedRoleId === activePath.numericId;

  const [explainingSlug, setExplainingSlug] = useState<string | null>(null);
  const [aiExplanationsBySlug, setAiExplanationsBySlug] = useState<Record<string, RoleExplanationOutput>>({});
  const [aiNoticesBySlug, setAiNoticesBySlug] = useState<Record<string, { message: string; canRetry: boolean }>>({});
  const [showConsentPromptForSlug, setShowConsentPromptForSlug] = useState<string | null>(null);

  const currentPreviewSlugRef = useRef<string | null>(activeRoleSlug);
  useEffect(() => {
    currentPreviewSlugRef.current = activeRoleSlug;
  }, [activeRoleSlug]);

  const handleExplainDirection = async (path: CareerPath, forceConsent?: boolean) => {
    const effectiveConsent = forceConsent ?? consentGiven;
    if (!effectiveConsent) {
      setShowConsentPromptForSlug(path.slug);
      return;
    }
    const requestedSlug = path.slug;
    setExplainingSlug(requestedSlug);
    setAiNoticesBySlug(prev => {
      const copy = { ...prev };
      delete copy[requestedSlug];
      return copy;
    });

    try {
      if (!explainRoleWithAI) return;
      const recWithScore = activeItem?.rec as { matchScore?: number } | undefined;
      const matchScore = typeof recWithScore?.matchScore === 'number' ? recWithScore.matchScore : null;
      const res = await explainRoleWithAI({
        roleId: String(path.numericId),
        roleName: path.title,
        assessedAlignment: matchScore,
        coverage: 0.8,
        evidence: (path.coreSkills || []).slice(0, 3).map((s, idx) => ({
          skill: s,
          observed: Number(skillObservations[idx] ?? 2),
          target: 3,
          source: 'assessment-observations',
        })),
        gaps: (path.prerequisiteSkills || []).map((s, idx) => ({
          skill: s,
          gap: 1,
          importance: 3,
          prerequisiteOrder: idx + 1,
        })),
        timeBudgetHours: profile.hoursPerWeek || 8,
        consent: true,
      });

      // Stale check: ignore response if user navigated to a different direction
      if (currentPreviewSlugRef.current !== requestedSlug) {
        return;
      }

      setAiExplanationsBySlug(prev => ({ ...prev, [requestedSlug]: res.data }));
      if (res.error) {
        const errorNotice = res.error.userNotice;
        const canRetry = Boolean(res.error.canRetry);
        setAiNoticesBySlug(prev => ({
          ...prev,
          [requestedSlug]: { message: errorNotice, canRetry },
        }));
        if (showToast) showToast(errorNotice);
      } else {
        if (showToast) showToast(res.data.mode === 'ai' && !res.data.usedFallback ? 'AI direction explanation ready.' : 'Direction explanation ready.');
      }
    } catch {
      if (currentPreviewSlugRef.current === requestedSlug) {
        setAiNoticesBySlug(prev => ({
          ...prev,
          [requestedSlug]: {
            message: 'AI assistant service encountered an issue. Switched to deterministic breakdown.',
            canRetry: true,
          },
        }));
      }
    } finally {
      if (currentPreviewSlugRef.current === requestedSlug) {
        setExplainingSlug(null);
      }
    }
  };

  // Formatting helper for learner horizon summary
  const stageDisplay = useMemo(() => {
    switch (profile.learnerStage) {
      case 'class_10':
        return 'School (Class 10)';
      case 'class_11_12':
        return `School (${profile.stream ? profile.stream.toUpperCase() : 'Class 11/12'})`;
      case 'diploma':
        return 'Diploma / Polytechnic';
      case 'undergraduate':
        return profile.degree ? `College (${profile.degree})` : 'Undergraduate';
      case 'postgraduate':
        return profile.degree ? `Postgraduate (${profile.degree})` : 'Postgraduate';
      case 'self_taught':
        return 'Self-Taught Career Switcher';
      default:
        return 'Applied Learner Horizon';
    }
  }, [profile.learnerStage, profile.stream, profile.degree]);

  const toggleWhy = (slug: string) => {
    setExpandedWhySlug((prev) => (prev === slug ? null : slug));
  };

  return (
    <section
      aria-labelledby="branching-tree-heading"
      className="branching-path-tree"
      style={{
        marginTop: '16px',
        marginBottom: '48px',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
          <Sparkles size={16} color="var(--color-tangerine)" aria-hidden="true" />
          <Eyebrow text="PERSONALIZED PATH SUGGESTIONS / BRANCHING DIRECTIONS" />
        </div>
        <h2
          id="branching-tree-heading"
          style={{
            margin: '0 0 10px',
            fontSize: '1.6rem',
            fontFamily: 'var(--font-display)',
            color: 'var(--color-linen)',
            letterSpacing: '0.04em',
          }}
        >
          Suggested Directions for You — Branching Path Visualization
        </h2>
        <p className="muted-light" style={{ maxWidth: '680px', margin: '0 auto', fontSize: '0.92rem', lineHeight: 1.55 }}>
          Generated deterministically from your stage, stream, interests, and stated hours. Select any role node below
          to inspect its 5-phase curriculum, verified deliverables, and activate it for your roadmap.
        </p>
      </div>

      {/* TOP-TO-BOTTOM VISUAL TREE CONTAINER */}
      <div
        style={{
          position: 'relative',
          padding: '28px 20px',
          background: 'linear-gradient(180deg, rgba(255, 109, 31, 0.04) 0%, var(--color-black-hole) 100%)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--color-line-dark)',
          marginBottom: '32px',
        }}
      >
        {/* LEVEL 1: ROOT NODE (YOUR APPLIED DIRECTION) */}
        <div
          className={isAnimating ? 'branch-animate-root' : undefined}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', zIndex: 2 }}
        >
          <div
            style={{
              padding: '14px 24px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-black-soft)',
              border: '1px solid var(--color-tangerine)',
              boxShadow: '0 0 20px rgba(255, 109, 31, 0.15)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '14px',
              maxWidth: '92%',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                background: 'var(--color-tangerine)',
                boxShadow: '0 0 10px var(--color-tangerine)',
                flexShrink: 0,
              }}
              aria-hidden="true"
            />
            <div>
              <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: 'var(--color-tangerine)', fontWeight: 700, textTransform: 'uppercase' }}>
                YOUR APPLIED DIRECTION • ROOT HORIZON • {stageDisplay}
              </div>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--color-linen)', marginTop: '2px' }}>
                {profile.stream ? `Stream: ${profile.stream.toUpperCase()}` : profile.degree || 'General Intake'}{' '}
                <span style={{ fontSize: '0.78rem', color: 'var(--color-cotton)', fontWeight: 400 }}>
                  (~{profile.hoursPerWeek || 8} hrs/week)
                </span>
              </div>
            </div>
          </div>

          {/* ROOT-TO-BRANCH VERTICAL STEM */}
          <div
            className={isAnimating ? 'branch-animate-stem' : undefined}
            style={{
              width: '2px',
              height: '32px',
              background: 'linear-gradient(180deg, var(--color-tangerine) 0%, var(--color-line-dark) 100%)',
              margin: '0 auto',
              pointerEvents: 'none',
            }}
            aria-hidden="true"
          />
        </div>

        {resolvedPaths.length === 0 ? (
          <div
            style={{
              padding: '48px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '14px',
              background: 'rgba(255, 255, 255, 0.02)',
              borderRadius: 'var(--radius-md)',
              border: '1px dashed var(--color-line-dark)',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: 'rgba(255, 109, 31, 0.1)',
                border: '1px solid rgba(255, 109, 31, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-tangerine)',
                marginBottom: '4px',
              }}
            >
              <Compass size={24} aria-hidden="true" />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.3rem', color: 'var(--color-linen)', fontFamily: 'var(--font-display)', letterSpacing: '0.04em' }}>
              Choose a Target Role or Add Interests
            </h3>
            <p className="muted-light" style={{ maxWidth: '560px', margin: 0, fontSize: '0.92rem', lineHeight: 1.55 }}>
              No applied direction signals yet. Customize your profile &amp; interests or select a target career role to generate evidence-aligned paths without manufactured suggestions.
            </p>
            <div style={{ display: 'flex', gap: '12px', marginTop: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {onOpenCustomizer && (
                <button
                  type="button"
                  onClick={onOpenCustomizer}
                  className="button button-primary"
                  aria-label="Configure Profile Signals"
                  style={{ fontSize: '0.84rem', padding: '10px 20px' }}
                >
                  <span>Configure Profile Signals</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/paths/builder')}
                className="button button-secondary"
                style={{ fontSize: '0.84rem', padding: '10px 20px' }}
              >
                <span>Browse 33-Career Catalogue →</span>
              </button>
            </div>
          </div>
        ) : (
          <>

            {/* LEVEL 2 & 3: DOMAIN BRANCHES & COMPACT ROLE NODES */}
            <div
              className="tree-branches-grid"
              style={{
                position: 'relative',
                zIndex: 2,
              }}
            >
              {branches.map((branch, bIdx) => (
                <div
                  key={branch.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  {/* Branch Header Node */}
                  <div
                    className={isAnimating ? 'branch-animate-branch-header' : undefined}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--color-black-hole)',
                      border: '1px solid var(--color-line-dark)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '16px',
                      pointerEvents: 'none',
                    }}
                  >
                    {branch.icon}
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-linen)' }}>
                      {branch.title} ({branch.items.length})
                    </span>
                  </div>

                  {/* Branch connector line down to nodes */}
                  <div
                    className={isAnimating ? 'branch-animate-stem' : undefined}
                    style={{
                      width: '2px',
                      height: '16px',
                      background: 'var(--color-line-dark)',
                      marginBottom: '16px',
                      pointerEvents: 'none',
                    }}
                    aria-hidden="true"
                  />

                  {/* Role Leaf Nodes */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
                    {branch.items.map(({ rec, path }, nIdx) => {
                      const isNodeActive = activeRoleSlug === path.slug;
                      const isRoleTarget = selectedRoleId === path.numericId;
                      const isWhyOpen = expandedWhySlug === path.slug;
                      const staggerDelay = `${0.35 + (bIdx * 2 + nIdx) * 0.08}s`;

                      return (
                        <DarkCard
                          key={path.id}
                          className={isAnimating ? 'branch-animate-node' : undefined}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            padding: '20px',
                            border: isNodeActive
                              ? '1px solid var(--color-tangerine)'
                              : isRoleTarget
                              ? '1px solid var(--color-cotton)'
                              : '1px solid var(--color-line-dark)',
                            background: isNodeActive
                              ? 'rgba(255, 109, 31, 0.08)'
                              : undefined,
                            boxShadow: isNodeActive ? '0 0 20px rgba(255, 109, 31, 0.15)' : 'none',
                            transition: 'border 0.2s ease, background 0.2s ease, box-shadow 0.2s ease',
                            pointerEvents: 'auto',
                            '--stagger-delay': staggerDelay,
                          } as React.CSSProperties}
                        >
                          <div>
                            {/* Header badge row */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                              <StatusBadge variant="tangerine" label={rec.badge || `${path.level.toUpperCase()} LEVEL`} />
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {isRoleTarget && (
                                  <span
                                    style={{
                                      fontSize: '0.68rem',
                                      padding: '2px 8px',
                                      borderRadius: 'var(--radius-pill)',
                                      background: 'rgba(255, 109, 31, 0.2)',
                                      color: 'var(--color-tangerine)',
                                      fontWeight: 700,
                                      border: '1px solid var(--color-tangerine)',
                                    }}
                                  >
                                    Active Target
                                  </span>
                                )}
                                {isNodeActive && !isRoleTarget && (
                                  <span
                                    style={{
                                      fontSize: '0.68rem',
                                      padding: '2px 8px',
                                      borderRadius: 'var(--radius-pill)',
                                      background: 'rgba(250, 243, 225, 0.12)',
                                      color: 'var(--color-cotton)',
                                      fontWeight: 600,
                                    }}
                                  >
                                    Previewing
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Role heading & canonical indicator */}
                            <h3 style={{ fontSize: '1.2rem', color: 'var(--color-linen)', margin: '0 0 6px', lineHeight: 1.3 }}>
                              {rec.title || path.title}
                            </h3>
                            {rec.title && rec.title !== path.title && (
                              <div style={{ fontSize: '0.74rem', color: 'var(--color-cotton)', marginBottom: '4px' }}>
                                <span>Canonical Role: </span>
                                <span style={{ fontWeight: 600 }}>{path.title}</span>
                              </div>
                            )}

                            {/* One-line description */}
                            <p
                              style={{
                                margin: '0 0 12px',
                                fontSize: '0.84rem',
                                color: 'var(--color-muted-light)',
                                lineHeight: 1.45,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                              title={path.description}
                            >
                              {path.description}
                            </p>

                            {/* Up to 3 relevant skills */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
                              {path.coreSkills.slice(0, 3).map((skill, sIdx) => (
                                <span
                                  key={sIdx}
                                  style={{
                                    fontSize: '0.70rem',
                                    padding: '2px 8px',
                                    borderRadius: 'var(--radius-pill)',
                                    background: 'rgba(250, 243, 225, 0.06)',
                                    color: 'var(--color-cotton)',
                                    border: '1px solid var(--color-line-dark)',
                                  }}
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>

                            {/* Compact "Why this direction?" Accordion Toggle */}
                            <div style={{ marginBottom: '14px' }}>
                              <button
                                type="button"
                                onClick={() => toggleWhy(path.slug)}
                                className="button-text"
                                style={{
                                  fontSize: '0.76rem',
                                  color: 'var(--color-tangerine)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: 0,
                                }}
                                aria-expanded={isWhyOpen}
                              >
                                <span>Why this direction?</span>
                                {isWhyOpen ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />}
                              </button>
                              {isWhyOpen && (
                                <div
                                  style={{
                                    marginTop: '8px',
                                    padding: '10px 12px',
                                    borderRadius: 'var(--radius-sm)',
                                    background: 'var(--color-black-soft)',
                                    border: '1px solid var(--color-line-dark)',
                                    fontSize: '0.78rem',
                                    color: 'var(--color-linen)',
                                    lineHeight: 1.45,
                                  }}
                                >
                                  <p style={{ margin: 0 }}>{rec.whySuggested || path.description}</p>
                                  {Array.isArray(rec.evidenceFound) && rec.evidenceFound.length > 0 && (
                                    <div style={{ marginTop: '6px', fontSize: '0.72rem', color: 'var(--color-cotton)' }}>
                                      <strong style={{ color: 'var(--color-tangerine)' }}>Evidence found: </strong>
                                      {rec.evidenceFound.join(' • ')}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Accessible open/preview action button & diagnostic link */}
                          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <PrimaryButton
                              onClick={() => setUserSelectedSlug(path.slug)}
                              aria-label={`Inspect 5-Phase Curriculum Breakdown ▼ ${path.title}`}
                              style={{ width: '100%', fontSize: '0.82rem', padding: '9px 14px' }}
                            >
                              Explore this curriculum roadmap {isNodeActive ? '· Viewing Below ↓' : '· Inspect Breakdown ▼'}
                            </PrimaryButton>

                            <SecondaryButton
                              onClick={() => navigate('/assessment')}
                              style={{ width: '100%', fontSize: '0.76rem', padding: '6px 12px' }}
                            >
                              Take diagnostic assessment
                            </SecondaryButton>
                          </div>
                        </DarkCard>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* DETAIL OVERVIEW CONTAINER (OPENS DIRECTLY BELOW THE TREE UPON NODE SELECTION) */}
      {activePath ? (
        <DarkCard
          className={isAnimating ? 'branch-animate-overview' : undefined}
          style={{
            padding: '32px',
            border: '1px solid var(--color-tangerine)',
            background: 'var(--color-black-hole)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.5)',
          }}
        >
          {/* Header Row */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '16px',
              marginBottom: '20px',
              borderBottom: '1px solid var(--color-line-dark)',
              paddingBottom: '20px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <Eyebrow text={`DIRECTION OVERVIEW / ${activePath.category.toUpperCase().replace('_', ' ')}`} />
                <span
                  style={{
                    fontSize: '0.70rem',
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-pill)',
                    background: 'rgba(255, 255, 255, 0.08)',
                    color: 'var(--color-linen)',
                    fontWeight: 600,
                  }}
                >
                  {activePath.level.toUpperCase()}
                </span>
                {isSelectedActiveRoadmap && (
                  <StatusBadge variant="tangerine" label="Active Roadmap Target" />
                )}
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.6rem', color: 'var(--color-linen)', fontWeight: 800 }}>
                <span style={{ color: 'var(--color-tangerine)', fontSize: '0.82rem', display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Selected Direction Overview
                </span>
                {activePath.title} Curriculum Breakdown
              </h3>
              <p className="muted-light" style={{ maxWidth: '720px', margin: 0, fontSize: '0.94rem', lineHeight: 1.5 }}>
                {activePath.description}
              </p>
            </div>

            {/* Explicit Activation Action */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '220px' }}>
              <PrimaryButton
                onClick={() => onActivateRole?.(activePath.numericId, activePath.title)}
                style={{ fontSize: '0.86rem', padding: '10px 18px', minHeight: '44px', width: '100%' }}
              >
                {isSelectedActiveRoadmap ? 'Active Target ✓' : 'Activate for Roadmap →'}
              </PrimaryButton>

              <SecondaryButton
                onClick={() => handleExplainDirection(activePath)}
                disabled={explainingSlug === activePath.slug}
                style={{ fontSize: '0.80rem', padding: '8px 14px', minHeight: '38px', width: '100%' }}
                icon={<Sparkles size={14} />}
              >
                {explainingSlug === activePath.slug ? 'Analyzing Direction...' : 'Explain this direction'}
              </SecondaryButton>

              <SecondaryButton
                onClick={() => navigate('/roadmap')}
                style={{ fontSize: '0.80rem', padding: '8px 14px', minHeight: '38px', width: '100%' }}
              >
                Open Interactive Roadmap
              </SecondaryButton>
            </div>
          </div>

          {/* Informed AI Consent Banner when needed */}
          {showConsentPromptForSlug === activePath.slug && (
            <AIConsentBanner
              featureName={`Direction Explanation for ${activePath.title}`}
              dataDescription="career path title, requirement gaps, and weekly hours budget"
              onGrantConsent={() => {
                if (setConsentGiven) setConsentGiven(true);
                setShowConsentPromptForSlug(null);
                handleExplainDirection(activePath, true);
              }}
              onUseDeterministic={() => {
                setShowConsentPromptForSlug(null);
                handleExplainDirection(activePath, false);
              }}
              onCancel={() => setShowConsentPromptForSlug(null)}
            />
          )}

          {/* Inline AI notice with calm message and retry */}
          {aiNoticesBySlug[activePath.slug] && (
            <div
              style={{
                marginBottom: '20px',
                padding: '12px 16px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(255, 109, 31, 0.12)',
                border: '1px solid var(--color-tangerine)',
                color: 'var(--color-linen)',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
              role="status"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={15} color="var(--color-tangerine)" style={{ flexShrink: 0 }} />
                <span>{aiNoticesBySlug[activePath.slug].message}</span>
              </div>
              {aiNoticesBySlug[activePath.slug].canRetry && (
                <button
                  type="button"
                  onClick={() => handleExplainDirection(activePath)}
                  className="button-text"
                  style={{ fontSize: '0.76rem', color: 'var(--color-tangerine)', fontWeight: 700, flexShrink: 0 }}
                >
                  Retry ↺
                </button>
              )}
            </div>
          )}

          {/* AI Direction Explanation Card */}
          {aiExplanationsBySlug[activePath.slug] && (
            <DarkCard style={{ marginBottom: '24px', padding: '24px', border: '1px solid var(--color-tangerine)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      background: aiExplanationsBySlug[activePath.slug].mode === 'ai' && !aiExplanationsBySlug[activePath.slug].usedFallback ? 'rgba(255, 109, 31, 0.15)' : 'rgba(250, 243, 225, 0.10)',
                      color: aiExplanationsBySlug[activePath.slug].mode === 'ai' && !aiExplanationsBySlug[activePath.slug].usedFallback ? 'var(--color-tangerine)' : 'var(--color-cotton)',
                      border: aiExplanationsBySlug[activePath.slug].mode === 'ai' && !aiExplanationsBySlug[activePath.slug].usedFallback ? '1px solid var(--color-tangerine)' : '1px solid var(--color-line-dark)',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 'var(--radius-pill)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <Sparkles size={11} aria-hidden="true" />
                    {aiExplanationsBySlug[activePath.slug].mode === 'ai' && !aiExplanationsBySlug[activePath.slug].usedFallback ? 'AI suggestion — review before using' : 'Deterministic Checklist / Fallback'}
                  </span>
                  <span style={{ fontSize: '0.74rem', color: 'var(--color-muted-light)' }}>
                    Deterministic match preserved: <strong>{(activeItem?.rec as { matchScore?: number } | undefined)?.matchScore ?? 'N/A'}%</strong>
                  </span>
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--color-cotton)' }}>
                  Confidence: {aiExplanationsBySlug[activePath.slug].confidence}
                </span>
              </div>

              <h4 style={{ margin: '0 0 10px', color: 'var(--color-linen)', fontSize: '1.05rem' }}>
                Why This Direction Fits
              </h4>
              <ul style={{ margin: '0 0 16px', paddingLeft: '20px', color: 'var(--color-muted-light)', fontSize: '0.84rem', lineHeight: 1.55 }}>
                {aiExplanationsBySlug[activePath.slug].whyItMayFit.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                <div>
                  <h5 style={{ margin: '0 0 6px', fontSize: '0.80rem', color: 'var(--color-cotton)', textTransform: 'uppercase' }}>
                    Known Requirement Gaps
                  </h5>
                  <ul style={{ margin: 0, paddingLeft: '18px', color: 'var(--color-muted-light)', fontSize: '0.80rem', lineHeight: 1.5 }}>
                    {aiExplanationsBySlug[activePath.slug].knownGaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h5 style={{ margin: '0 0 6px', fontSize: '0.80rem', color: 'var(--color-cotton)', textTransform: 'uppercase' }}>
                    Unassessed Areas
                  </h5>
                  <ul style={{ margin: 0, paddingLeft: '18px', color: 'var(--color-muted-light)', fontSize: '0.80rem', lineHeight: 1.5 }}>
                    {aiExplanationsBySlug[activePath.slug].unknowns.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div style={{ padding: '12px 14px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-line-dark)' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--color-tangerine)', fontWeight: 700, textTransform: 'uppercase' }}>
                  Recommended Next Action:
                </span>
                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--color-linen)' }}>
                  {aiExplanationsBySlug[activePath.slug].nextAction}
                </p>
              </div>

              <p style={{ margin: '12px 0 0', fontSize: '0.70rem', color: 'var(--color-muted-light)', fontStyle: 'italic' }}>
                {aiExplanationsBySlug[activePath.slug].caveat}
              </p>
            </DarkCard>
          )}

          {/* Key Metrics Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
              gap: '14px',
              marginBottom: '24px',
            }}
          >
            <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', background: 'var(--color-black-soft)', border: '1px solid var(--color-line-dark)' }}>
              <span style={{ fontSize: '0.70rem', color: 'var(--color-cotton)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                Estimated Effort
              </span>
              <strong style={{ fontSize: '1.1rem', color: 'var(--color-linen)' }}>
                ~{activePath.estimatedEffortHours} Hours
              </strong>
            </div>

            <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', background: 'var(--color-black-soft)', border: '1px solid var(--color-line-dark)' }}>
              <span style={{ fontSize: '0.70rem', color: 'var(--color-cotton)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                Curriculum Scope
              </span>
              <strong style={{ fontSize: '1.1rem', color: 'var(--color-linen)' }}>
                5 Progressive Phases
              </strong>
            </div>

            <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', background: 'var(--color-black-soft)', border: '1px solid var(--color-line-dark)' }}>
              <span style={{ fontSize: '0.70rem', color: 'var(--color-cotton)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                Verified Deliverables
              </span>
              <strong style={{ fontSize: '1.1rem', color: 'var(--color-tangerine)' }}>
                Hands-on Project Proof
              </strong>
            </div>
          </div>

          {/* Core Competencies */}
          <div style={{ marginBottom: '24px' }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--color-cotton)', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
              Core Technical Competencies
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {activePath.coreSkills.map((skill, idx) => (
                <span
                  key={idx}
                  style={{
                    fontSize: '0.78rem',
                    padding: '4px 12px',
                    borderRadius: 'var(--radius-pill)',
                    background: 'rgba(250, 243, 225, 0.08)',
                    color: 'var(--color-linen)',
                    border: '1px solid var(--color-line-dark)',
                  }}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* First Hands-on Deliverable */}
          {activePath.firstProjectDeliverable && (
            <div
              style={{
                padding: '14px 18px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(255, 109, 31, 0.06)',
                border: '1px solid rgba(255, 109, 31, 0.25)',
                marginBottom: '28px',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: 'var(--color-tangerine)', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                First Verified Milestone Deliverable
              </span>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--color-linen)', lineHeight: 1.45 }}>
                {activePath.firstProjectDeliverable}
              </p>
            </div>
          )}

          {/* 5-Phase Curriculum Breakdown */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--color-cotton)', fontWeight: 700, textTransform: 'uppercase' }}>
                5-Phase Structured Curriculum Path
              </span>
              <button
                type="button"
                onClick={() => navigate(`/paths/${activePath.slug}`)}
                className="button-text"
                style={{ fontSize: '0.78rem', color: 'var(--color-tangerine)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <span>Full Syllabus &amp; Specs</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>

            <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {activePath.curriculum.map((c, idx) => (
                <li
                  key={c.id || idx}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(0, 0, 0, 0.3)',
                    border: '1px solid var(--color-line-dark)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--color-tangerine)', fontWeight: 700, textTransform: 'uppercase', marginRight: '8px' }}>
                      Phase {idx + 1}: {c.phase}
                    </span>
                    <strong style={{ fontSize: '0.88rem', color: 'var(--color-linen)' }}>
                      {c.title}
                    </strong>
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--color-muted-light)', fontFamily: 'var(--font-mono)' }}>
                    ~{c.estimatedHours} hrs
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </DarkCard>
      ) : (
        resolvedPaths.length > 0 && (
          <DarkCard
            style={{
              padding: '24px',
              textAlign: 'center',
              border: '1px dashed var(--color-line-dark)',
              background: 'var(--color-black-hole)',
            }}
          >
            <Compass size={28} color="var(--color-tangerine)" style={{ margin: '0 auto 10px' }} aria-hidden="true" />
            <h3 style={{ margin: '0 0 6px', fontSize: '1.1rem', color: 'var(--color-linen)' }}>
              Select a Career Direction Above
            </h3>
            <p className="muted-light" style={{ margin: 0, fontSize: '0.88rem', maxWidth: '540px', marginInline: 'auto', lineHeight: 1.5 }}>
              Click or activate any direction node above to inspect its 5-phase structured curriculum, verified milestone deliverables, and activate it for your roadmap.
            </p>
          </DarkCard>
        )
      )}

      {/* SECONDARY INTENTIONAL CATALOGUE / CHANGE-ROLE ACTION */}
      {resolvedPaths.length > 0 && (
        <div
          style={{
            marginTop: '32px',
            padding: '20px 24px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid var(--color-line-dark)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div>
            <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--color-linen)' }}>
              Want to explore beyond these recommended directions?
            </div>
            <div style={{ fontSize: '0.80rem', color: 'var(--color-muted-light)', marginTop: '2px' }}>
              Browse and filter all 33 production career paths across Software, Data &amp; AI, and Design without default starter placeholders.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            {onOpenCustomizer && (
              <SecondaryButton
                onClick={onOpenCustomizer}
                style={{ fontSize: '0.80rem', padding: '8px 14px' }}
              >
                <span>Change Profile Signals</span>
              </SecondaryButton>
            )}
            <button
              type="button"
              onClick={() => navigate('/paths/builder')}
              className="button button-secondary"
              style={{ fontSize: '0.80rem', padding: '8px 14px' }}
            >
              <span>Browse Full 33-Career Catalogue →</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
