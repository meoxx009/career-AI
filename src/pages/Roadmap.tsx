import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCareer } from '../context/CareerContext';
import {
  DisplayHeading,
  Eyebrow,
  PrimaryButton,
  SecondaryButton,
  DarkCard,
  CottonCard,
  ScoreRing,
  StatusBadge,
  SourceLabel,
  ProgressPill,
  EmptyState,
  LoadingState,
} from '../components/DesignSystem';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Clock,
  ArrowRight,
  Lock,
  Calendar,
  AlertCircle,
  X,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Lightbulb,
} from 'lucide-react';
import { AIConsentBanner } from '../components/AIConsentBanner';
import { DeterministicFallbackAdapter, type RoadmapTaskGuidanceOutput } from '../lib/ai-adapter';
import {
  isTaskBlocked,
  sanitizeResourceUrl,
  validateWeeklyStudyHours,
  generateRoadmapPlan,
} from '../lib/roadmapGenerator';
import { resolveTaskResource } from '../lib/resourceResolver';
import {
  calculatePlanProgress,
  getCurrentActiveWeek,
} from '../lib/roadmapRepository';
import { CAREER_CATALOGUE } from '../data/careerCatalogue';
import { calculatePathGapAnalysis } from '../lib/gapAnalysis';

export const Roadmap: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    selectedRole,
    selectedRoleId,
    hasSelectedRole,
    skillObservations,
    roadmapTasks,
    toggleTaskCompletion,
    updateTaskActualWork,
    rescheduleRoadmap,
    showToast,
    persistenceStatus,
    retryLastSave,
    authLoading,
    isHydratingUserData,
    guidanceRoadmapTaskWithAI,
    consentGiven,
    setConsentGiven,
  } = useCareer();

  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [editingWorkTaskId, setEditingWorkTaskId] = useState<string | null>(null);
  const [loadingGuidanceTaskId, setLoadingGuidanceTaskId] = useState<string | null>(null);
  const [taskGuidanceMap, setTaskGuidanceMap] = useState<Record<string, RoadmapTaskGuidanceOutput>>({});
  const [consentPromptTaskId, setConsentPromptTaskId] = useState<string | null>(null);
  const [guidanceExpandedMap, setGuidanceExpandedMap] = useState<Record<string, boolean>>({});
  const [guidanceNoticeMap, setGuidanceNoticeMap] = useState<Record<string, string | null>>({});

  const [workForm, setWorkForm] = useState({
    whatLearnerDid: '',
    ownContribution: '',
    technologiesUsed: '',
    outcomeOrLimitation: '',
    projectUrl: '',
  });

  const handleRequestGuidance = async (
    task: typeof roadmapTasks[0],
    overrideConsent?: boolean,
    forceDeterministic = false
  ) => {
    const effectiveConsent = overrideConsent ?? consentGiven;
    if (!forceDeterministic && !effectiveConsent) {
      setConsentPromptTaskId(task.id);
      return;
    }
    setConsentPromptTaskId(null);

    // If already loaded, toggle expansion
    if (taskGuidanceMap[task.id]) {
      setGuidanceExpandedMap(prev => ({ ...prev, [task.id]: !prev[task.id] }));
      return;
    }

    setLoadingGuidanceTaskId(task.id);
    setGuidanceNoticeMap(prev => ({ ...prev, [task.id]: null }));

    try {
      const roleId = selectedRoleId || 1;
      const roleName = selectedRole?.name || 'Target Role';
      const guidanceInput = {
        taskId: task.id,
        taskTitle: task.title,
        taskDeliverable: task.deliverable,
        roleId,
        roleName,
        timeBudgetHours: task.scheduledHours || task.estimatedHours || 4,
        consent: true as const,
      };
      const res = forceDeterministic
        ? await new DeterministicFallbackAdapter().suggestRoadmapTaskGuidance(guidanceInput)
        : await guidanceRoadmapTaskWithAI(guidanceInput);

      if (res.data) {
        setTaskGuidanceMap(prev => ({ ...prev, [task.id]: res.data }));
        setGuidanceExpandedMap(prev => ({ ...prev, [task.id]: true }));
      }

      if (res.error) {
        setGuidanceNoticeMap(prev => ({ ...prev, [task.id]: res.error?.userNotice || 'Guidance notice' }));
        showToast(res.error.userNotice);
      } else if (res.usedFallback) {
        showToast('Deterministic task checklist loaded (offline fallback).');
      } else {
        showToast(`AI implementation guidance loaded for "${task.title}".`);
      }
    } catch {
      setGuidanceNoticeMap(prev => ({ ...prev, [task.id]: 'AI assistant offline; showing deterministic baseline.' }));
    } finally {
      setLoadingGuidanceTaskId(null);
    }
  };

  const handleOpenWorkForm = (task: typeof roadmapTasks[0]) => {
    setEditingWorkTaskId(task.id);
    setWorkForm({
      whatLearnerDid: task.actualWork?.whatLearnerDid || '',
      ownContribution: task.actualWork?.ownContribution || '',
      technologiesUsed: task.actualWork?.technologiesUsed || '',
      outcomeOrLimitation: task.actualWork?.outcomeOrLimitation || '',
      projectUrl: task.actualWork?.projectUrl || '',
    });
  };

  const handleSaveWork = async (taskId: string) => {
    if (!workForm.whatLearnerDid.trim()) {
      showToast('Please describe what you actually did, or skip to keep learning record only.');
      return;
    }
    const success = await updateTaskActualWork(taskId, {
      whatLearnerDid: workForm.whatLearnerDid.trim(),
      ownContribution: workForm.ownContribution.trim() || undefined,
      technologiesUsed: workForm.technologiesUsed.trim() || undefined,
      outcomeOrLimitation: workForm.outcomeOrLimitation.trim() || undefined,
      projectUrl: workForm.projectUrl.trim() || undefined,
      recordedAt: new Date().toISOString().split('T')[0],
    });
    if (success) {
      setEditingWorkTaskId(null);
      showToast('Actual work accomplishment synced to Resume Lab!');
    }
  };

  const currentPath = React.useMemo(() => {
    return CAREER_CATALOGUE.find(p => p.numericId === selectedRoleId);
  }, [selectedRoleId]);

  const gapAnalysis = React.useMemo(() => {
    if (!currentPath) return null;
    return calculatePathGapAnalysis(currentPath, skillObservations);
  }, [currentPath, skillObservations]);

  // Reschedule modal state
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [hoursInput, setHoursInput] = useState<string>(String(profile.hoursPerWeek || 8));
  const [hoursError, setHoursError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Calculate plan metrics
  const progress = calculatePlanProgress(roadmapTasks);
  const activeWeek = getCurrentActiveWeek(roadmapTasks);

  // Group tasks by weekNumber
  const tasksByWeek: Record<number, typeof roadmapTasks> = {};
  roadmapTasks.forEach(task => {
    if (!tasksByWeek[task.weekNumber]) {
      tasksByWeek[task.weekNumber] = [];
    }
    tasksByWeek[task.weekNumber].push(task);
  });
  const weeks = Object.keys(tasksByWeek)
    .map(Number)
    .sort((a, b) => a - b);

  const nextPendingTask = roadmapTasks.find(t => t.status !== 'completed' && !isTaskBlocked(t, roadmapTasks).blocked);

  // Preview week count for reschedule modal (pure computation, no side-effects)
  const parsedHoursPreview = Number(hoursInput);
  const previewWeeks = (() => {
    if (!validateWeeklyStudyHours(parsedHoursPreview).valid) return null;
    const preview = generateRoadmapPlan({ roleId: selectedRoleId || 1, weeklyStudyHours: parsedHoursPreview });
    return preview.valid ? preview.estimatedWeeks : null;
  })();

  // Handle hours input change in reschedule modal
  const handleHoursChange = (val: string) => {
    setHoursInput(val);
    const parsed = Number(val);
    const validation = validateWeeklyStudyHours(parsed);
    if (!validation.valid) {
      setHoursError(validation.error || 'Invalid study hours.');
    } else {
      setHoursError(null);
    }
  };

  // Submit reschedule — single submit guard
  const handleConfirmReschedule = () => {
    if (isSubmitting) return;
    const parsed = Number(hoursInput);
    const validation = validateWeeklyStudyHours(parsed);
    if (!validation.valid) {
      setHoursError(validation.error || 'Invalid study hours.');
      return;
    }

    setIsSubmitting(true);
    const res = rescheduleRoadmap(parsed);
    setIsSubmitting(false);
    if (res.valid) {
      setIsRescheduleOpen(false);
    } else {
      setHoursError(res.error || 'Failed to reschedule. Your previous plan is still active.');
    }
  };

  // Loading Guard during authenticated session/profile hydration
  if ((authLoading || isHydratingUserData) && (!hasSelectedRole || !selectedRoleId)) {
    return (
      <div style={{ maxWidth: '800px', margin: '40px auto 80px', padding: '0 16px' }}>
        <LoadingState
          title="Loading your roadmap..."
          message="Restoring your active career direction and milestone progress."
        />
      </div>
    );
  }

  // State A: No explicit role selected
  if (!hasSelectedRole || !selectedRoleId) {
    return (
      <div style={{ maxWidth: '800px', margin: '40px auto 80px', padding: '0 16px' }}>
        <header className="roadmap-head" style={{ marginBottom: '32px' }}>
          <div>
            <Eyebrow text="ROADMAP EXECUTION / REAL PROOF" />
            <DisplayHeading level={1} className="editorial-heading">
              Small steps.<br />
              <i style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontWeight: 500, color: 'var(--color-linen)' }}>
                Real proof.
              </i>
            </DisplayHeading>
          </div>
        </header>

        <DarkCard
          style={{
            padding: '48px 32px',
            textAlign: 'center',
            border: '1px solid var(--color-line-dark)',
            borderRadius: 'var(--radius-lg)',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'rgba(255, 109, 31, 0.12)',
              border: '1px solid rgba(255, 109, 31, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 20px',
            }}
          >
            <Clock size={28} color="var(--color-tangerine)" aria-hidden="true" />
          </div>

          <h2 style={{ fontSize: '1.6rem', color: 'var(--color-linen)', marginBottom: '12px', fontWeight: 600 }}>
            Choose a career direction to see your path.
          </h2>

          <p
            className="muted-light"
            style={{
              fontSize: '0.95rem',
              lineHeight: 1.5,
              maxWidth: '520px',
              margin: '0 auto 28px',
              color: 'var(--color-cotton)',
            }}
          >
            Select a role in the Path Builder to generate your personalized step-by-step roadmap.
          </p>

          <PrimaryButton
            onClick={() => navigate('/paths/builder')}
            style={{ padding: '12px 24px', fontSize: '0.9rem' }}
          >
            <span>Go to Path Builder →</span>
          </PrimaryButton>
        </DarkCard>
      </div>
    );
  }

  const totalEffortWeeks = weeks.length > 0 ? `${weeks.length} Weeks` : '12-16 Weeks';

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
      {/* Header & Editorial Heading */}
      <header className="roadmap-head" style={{ marginBottom: '32px' }}>
        <div>
          <Eyebrow text={`TARGET PATH / ${selectedRole.name.toUpperCase()}`} />
          <DisplayHeading level={1} className="editorial-heading">
            Small steps.<br />
            <i style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontWeight: 500, color: 'var(--color-linen)' }}>
              Real proof.
            </i>
          </DisplayHeading>
        </div>

        <div className="plan-meta" style={{ textAlign: 'right' }}>
          <span>{selectedRole.name.toUpperCase()} / {totalEffortWeeks.toUpperCase()} (ESTIMATE)</span>
          <strong style={{ fontSize: '1.25rem', color: 'var(--color-tangerine)', display: 'block', margin: '4px 0' }}>
            {profile.hoursPerWeek} HRS / WEEK
          </strong>
          <button
            type="button"
            onClick={() => {
              setHoursInput(String(profile.hoursPerWeek || 8));
              setHoursError(null);
              setIsRescheduleOpen(true);
            }}
            className="button button-secondary"
            style={{ padding: '6px 14px', fontSize: '0.74rem', minHeight: '32px', marginTop: '6px' }}
            aria-label="Reschedule or re-budget study plan"
          >
            <Calendar size={13} aria-hidden="true" style={{ marginRight: '6px' }} />
            <span>Reschedule Plan</span>
          </button>
        </div>
      </header>

      {/* Cloud Save Pending Notice with Retry */}
      {persistenceStatus === 'failed' && (
        <div
          role="alert"
          style={{
            padding: '12px 18px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(255, 139, 125, 0.12)',
            border: '1px solid var(--color-danger)',
            marginBottom: '24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--color-linen)' }}>
            <span style={{ color: 'var(--color-danger)', fontWeight: 700 }}>● Save Pending:</span>
            <span>Cloud sync encountered an issue. Your progress is held locally and can be retried.</span>
          </div>
          <button
            type="button"
            onClick={() => retryLastSave()}
            className="button button-secondary"
            style={{ fontSize: '0.76rem', padding: '4px 12px', minHeight: '30px' }}
          >
            Retry Save ↻
          </button>
        </div>
      )}

      {/* Detailed Diagnostics Accessible On Demand */}
      {gapAnalysis && (
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={() => setIsDiagnosticsOpen(prev => !prev)}
              className="button button-secondary"
              style={{
                fontSize: '0.78rem',
                padding: '6px 14px',
                minHeight: '32px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--color-linen)',
                borderColor: isDiagnosticsOpen ? 'var(--color-tangerine)' : 'var(--color-line-dark)',
              }}
              aria-expanded={isDiagnosticsOpen}
              aria-label="Toggle detailed skill diagnostics and prerequisite gaps"
            >
              <span>{isDiagnosticsOpen ? '▴ Hide Detailed Diagnostics' : '▾ View Detailed Diagnostics & Gaps'}</span>
              <span
                style={{
                  fontSize: '0.7rem',
                  padding: '2px 7px',
                  borderRadius: '999px',
                  background: gapAnalysis.assessedGapsCount > 0 ? 'rgba(255, 109, 31, 0.2)' : 'rgba(255, 255, 255, 0.1)',
                  color: gapAnalysis.assessedGapsCount > 0 ? 'var(--color-tangerine)' : 'var(--color-cotton)',
                  fontWeight: 600,
                }}
              >
                {gapAnalysis.assessedGapsCount} {gapAnalysis.assessedGapsCount === 1 ? 'gap' : 'gaps'}
              </span>
            </button>
          </div>

          {isDiagnosticsOpen && (
            <DarkCard
              style={{
                marginTop: '12px',
                padding: '20px 24px',
                border: '1px solid var(--color-line-dark)',
                background: 'linear-gradient(135deg, rgba(255, 109, 31, 0.08) 0%, var(--color-black-hole) 100%)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-tangerine)' }} />
                  <Eyebrow text={`GAP ANALYSIS SUMMARY / ${currentPath?.title.toUpperCase() || selectedRole.name.toUpperCase()}`} />
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/paths/${currentPath?.slug || selectedRole.slug}`)}
                  className="button-text"
                  style={{ fontSize: '0.8rem', color: 'var(--color-tangerine)', fontWeight: 700 }}
                >
                  View Full Gap Analysis ↗
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
                  gap: '16px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-muted-light)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
                    Top Prerequisite Gap
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-linen)', marginTop: '4px' }}>
                    {gapAnalysis.topPrerequisiteGap ? gapAnalysis.topPrerequisiteGap.skillName : 'None detected'}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-muted-light)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
                    Assessed Gaps
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-tangerine)', marginTop: '4px' }}>
                    {gapAnalysis.assessedGapsCount}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-muted-light)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
                    Unassessed Requirements
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-cotton)', marginTop: '4px' }}>
                    {gapAnalysis.unassessedRequirementsCount}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-muted-light)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
                    Evidenced Requirements
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-success)', marginTop: '4px' }}>
                    {gapAnalysis.evidencedRequirementsCount}
                  </div>
                </div>
              </div>

              {/* Unassessed diagnostic notice if diagnostic assessment was never completed */}
              {!gapAnalysis.hasDiagnosticEvidence && (
                <div
                  style={{
                    marginTop: '16px',
                    paddingTop: '12px',
                    borderTop: '1px solid var(--color-line-dark)',
                    fontSize: '0.78rem',
                    color: 'var(--color-cotton)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <span>{gapAnalysis.noDiagnosticMessage}</span>
                  <button
                    type="button"
                    onClick={() => navigate('/assessment')}
                    className="button button-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.72rem', minHeight: '28px' }}
                  >
                    Take Diagnostic ↗
                  </button>
                </div>
              )}
            </DarkCard>
          )}
        </div>
      )}

      {/* Progress Metric Banner — Separated Plan Completion vs Skill Evidence */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
          gap: '20px',
          marginBottom: '36px',
        }}
      >
        {/* Metric 1: Estimated Plan Completion */}
        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <ScoreRing score={progress.percent} size={64} strokeWidth={6} />
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted-light)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
                Estimated Plan Completion
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--color-linen)', marginTop: '2px' }}>
                {progress.percent}% Plan Completed
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-muted-light)', marginTop: '2px' }}>
                {progress.completedTasks} of {progress.totalTasks} milestones completed ({progress.completedHours}/{progress.totalHours}h)
              </div>
            </div>
          </div>
        </DarkCard>

        {/* Metric 2: Verified Skill Evidence */}
        <DarkCard>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-muted-light)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
              COMPETENCY VERIFICATION
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--color-linen)', marginTop: '2px' }}>
              {gapAnalysis ? `${gapAnalysis.evidencedRequirementsCount} / ${gapAnalysis.totalRequirements}` : '0 / 0'} Verified Skill Evidence
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-muted-light)', marginTop: '4px' }}>
              {gapAnalysis
                ? `${gapAnalysis.partiallyEvidencedCount} partial · ${gapAnalysis.assessedGapsCount} assessed gaps · ${gapAnalysis.unassessedRequirementsCount} unassessed`
                : 'Diagnostic assessment data'}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-cotton)', marginTop: '6px', fontStyle: 'italic' }}>
              Based on diagnostic & deliverable evidence only. Not a claim of mastery.
            </div>
          </div>
        </DarkCard>

        {/* Metric 3: Target Effort & Curation */}
        <CottonCard>
          <Eyebrow text="STUDY BUDGET PACING" />
          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink)', margin: '4px 0' }}>
            {profile.hoursPerWeek} Hours / Week
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-muted-dark)' }}>
            ~{weeks.length} estimated weeks to complete verified deliverables.
          </div>
          <div style={{ marginTop: '8px' }}>
            <SourceLabel source="Curated Public Repositories & MDN" date="October 2026" />
          </div>
        </CottonCard>
      </div>

      {/* Disclaimer / Trust contract banner */}
      <div
        style={{
          background: 'rgba(255, 109, 31, 0.06)',
          border: '1px solid rgba(255, 109, 31, 0.25)',
          borderRadius: 'var(--radius-md)',
          padding: '12px 18px',
          marginBottom: '32px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          fontSize: '0.82rem',
          color: 'var(--color-linen)',
        }}
      >
        <span style={{ color: 'var(--color-tangerine)', display: 'flex' }} aria-hidden="true">
          <Clock size={16} />
        </span>
        <span>
          <strong>Estimate only:</strong> All milestone dates, hours and durations are estimated study targets based on {profile.hoursPerWeek} hrs/week. Not a guarantee of employment, mastery, or hiring outcome.
        </span>
      </div>

      {/* Empty State Guard */}
      {progress.totalTasks === 0 ? (
        <EmptyState
          title="No Roadmap Generated Yet"
          message="Select a target role or take the assessment to generate a milestone plan."
          action={
            <PrimaryButton onClick={() => navigate('/paths')}>
              Select a Career Path ↗
            </PrimaryButton>
          }
        />
      ) : (
        /* Milestone Weeks Timeline */
        <div style={{ display: 'grid', gap: '28px' }}>
          {nextPendingTask && (
            <div
              style={{
                padding: '16px 20px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(255, 109, 31, 0.08)',
                border: '1px solid rgba(255, 109, 31, 0.3)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <StatusBadge variant="tangerine" label={`ACTIVE MILESTONE / WEEK ${String(nextPendingTask.weekNumber).padStart(2, '0')}`} />
                <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-linen)' }}>
                  {nextPendingTask.title}
                </span>
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-cotton)' }}>
                Target: {nextPendingTask.deliverable} · {nextPendingTask.scheduledHours ?? nextPendingTask.estimatedHours}h
              </span>
            </div>
          )}
          {weeks.map(weekNum => {
            const weekTasks = tasksByWeek[weekNum];
            const isWeekAllComplete = weekTasks.every(t => t.status === 'completed');
            const isCurrentWeek = weekNum === activeWeek && !isWeekAllComplete;
            const weekHours = weekTasks.reduce((acc, t) => acc + (t.scheduledHours ?? t.estimatedHours), 0);

            return (
              <DarkCard
                key={weekNum}
                className={isCurrentWeek ? 'active-week' : ''}
                style={{
                  borderLeft: isWeekAllComplete
                    ? '4px solid var(--color-success)'
                    : isCurrentWeek
                    ? '4px solid var(--color-tangerine)'
                    : '4px solid var(--color-line-dark)',
                  background: isCurrentWeek
                    ? 'linear-gradient(90deg, rgba(255, 109, 31, 0.08), rgba(26, 29, 30, 0.95) 45%)'
                    : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '20px',
                    flexWrap: 'wrap',
                    gap: '12px',
                    borderBottom: '1px solid var(--color-line-dark)',
                    paddingBottom: '14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '2rem',
                        color: isCurrentWeek ? 'var(--color-tangerine)' : 'var(--color-cotton)',
                        lineHeight: 1,
                      }}
                    >
                      WEEK {String(weekNum).padStart(2, '0')}
                    </span>
                    {isCurrentWeek && (
                      <StatusBadge variant="tangerine" label="CURRENT WEEK" />
                    )}
                    {isWeekAllComplete && (
                      <StatusBadge variant="success" label="WEEK COMPLETE" />
                    )}
                    {!isCurrentWeek && !isWeekAllComplete && (
                      <StatusBadge variant="dark" label={`WEEK ${weekNum}`} />
                    )}
                  </div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-muted-light)' }}>
                    Target Budget: ~{weekHours} hours (estimate)
                  </span>
                </div>

                <div style={{ display: 'grid', gap: '18px' }}>
                  {weekTasks.map(task => {
                    const isDone = task.status === 'completed';
                    const { blocked: isBlocked, prerequisiteTitle } = isTaskBlocked(task, roadmapTasks);
                    const safeUrl = sanitizeResourceUrl(resolveTaskResource(task, currentPath?.slug));

                    return (
                      <div
                        key={task.id}
                        style={{
                          background: isBlocked ? 'rgba(16, 17, 17, 0.6)' : 'var(--color-black-soft)',
                          padding: '18px 20px',
                          borderRadius: 'var(--radius-md)',
                          border: isBlocked
                            ? '1px dashed rgba(255, 109, 31, 0.3)'
                            : isDone
                            ? '1px solid rgba(46, 204, 113, 0.3)'
                            : '1px solid var(--color-line-dark)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '16px',
                          flexWrap: 'wrap',
                          opacity: isBlocked ? 0.75 : 1,
                        }}
                      >
                        <div style={{ flex: 1, minWidth: '260px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
                            <h3 style={{ margin: 0, fontSize: '1.1rem', color: isDone ? 'var(--color-cotton)' : 'var(--color-linen)', textDecoration: isDone ? 'line-through' : 'none' }}>
                              {task.title}
                            </h3>
                            <ProgressPill label={task.segmentCount && task.segmentCount > 1 ? `~${task.scheduledHours}h this week` : `~${task.estimatedHours}h est.`} />
                            {isBlocked && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontSize: '0.72rem',
                                  color: 'var(--color-tangerine)',
                                  background: 'rgba(255, 109, 31, 0.1)',
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                }}
                              >
                                <Lock size={12} aria-hidden="true" />
                                <span>Prerequisite Required</span>
                              </span>
                            )}
                          </div>

                          {/* Linked skill & Evidence State Badges */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                            {task.phase && (
                              <StatusBadge variant="linen" label={task.phase} />
                            )}
                            {task.skillName && (
                              <span
                                style={{
                                  fontSize: '0.74rem',
                                  fontFamily: 'var(--font-mono)',
                                  padding: '2px 8px',
                                  borderRadius: 'var(--radius-pill)',
                                  background: 'rgba(255, 255, 255, 0.07)',
                                  color: 'var(--color-cotton)',
                                }}
                              >
                                Skill: {task.skillName}
                              </span>
                            )}
                            {task.evidenceState === 'evidenced' && (
                              <StatusBadge variant="success" label="Evidenced (Target Met)" />
                            )}
                            {task.evidenceState === 'partially_evidenced' && (
                              <StatusBadge variant="tangerine" label="Partially Evidenced" />
                            )}
                            {task.evidenceState === 'assessed_gap' && (
                              <StatusBadge variant="warning" label="Assessed Gap" />
                            )}
                            {task.evidenceState === 'unassessed' && (
                              <StatusBadge variant="dark" label="Unassessed Requirement" />
                            )}
                            {task.targetLevel && (
                              <span style={{ fontSize: '0.72rem', color: 'var(--color-muted-light)' }}>
                                Target: Level {task.targetLevel}/4
                              </span>
                            )}
                          </div>

                          <p className="muted-light" style={{ fontSize: '0.86rem', margin: '0 0 10px', lineHeight: 1.5 }}>
                            <strong>Why it matters:</strong> {task.description}
                          </p>

                          {/* Evidence Source */}
                          <div style={{ fontSize: '0.74rem', color: 'var(--color-muted-light)', marginBottom: '10px' }}>
                            <strong>Evidence Source: </strong>
                            <span>{task.evidenceSource || 'Diagnostic assessment / Project fact'}</span>
                          </div>

                          {/* Deliverable Box */}
                          <div
                            style={{
                              background: 'rgba(8, 11, 12, 0.5)',
                              padding: '10px 14px',
                              borderRadius: 'var(--radius-sm)',
                              border: '1px solid var(--color-line-dark)',
                              marginBottom: '10px',
                            }}
                          >
                            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--color-cotton)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                              Verifiable Deliverable Proof
                            </div>
                            <div style={{ fontSize: '0.82rem', color: 'var(--color-linen)', marginTop: '3px' }}>
                              {task.deliverable}
                            </div>
                          </div>

                          {/* Next Action */}
                          {task.nextAction && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--color-cotton)', marginBottom: '10px' }}>
                              <strong style={{ color: 'var(--color-tangerine)' }}>Next Action: </strong>
                              <span>{task.nextAction}</span>
                            </div>
                          )}

                          {/* Blocked explanation banner if prerequisite not complete */}
                          {isBlocked && prerequisiteTitle && (
                            <div
                              style={{
                                fontSize: '0.76rem',
                                color: 'var(--color-warning)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                marginBottom: '10px',
                              }}
                            >
                              <Lock size={13} aria-hidden="true" />
                              <span>Locked until prerequisite milestone <strong>"{prerequisiteTitle}"</strong> is verified.</span>
                            </div>
                          )}

                          {/* Safe Resource URL handling */}
                          {safeUrl ? (
                            <div>
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="button-text"
                                style={{ fontSize: '0.78rem', color: 'var(--color-tangerine)' }}
                              >
                                <span>Curated Resource</span>
                                <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.74rem', color: 'var(--color-muted-light)' }}>
                              Verifiable deliverable · Official offline/course notes
                            </div>
                          )}

                          {/* Help with this task action */}
                          <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => handleRequestGuidance(task)}
                              disabled={loadingGuidanceTaskId === task.id}
                              className="button-text"
                              style={{
                                fontSize: '0.78rem',
                                color: 'var(--color-tangerine)',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                background: 'rgba(255, 109, 31, 0.08)',
                                padding: '5px 12px',
                                borderRadius: 'var(--radius-pill)',
                                border: '1px solid rgba(255, 109, 31, 0.25)',
                                cursor: 'pointer',
                              }}
                            >
                              <Sparkles size={13} aria-hidden="true" />
                              <span>
                                {loadingGuidanceTaskId === task.id
                                  ? 'Generating guidance...'
                                  : taskGuidanceMap[task.id]
                                  ? (guidanceExpandedMap[task.id] ? 'Hide Task Guidance' : 'View Task Guidance')
                                  : 'Help with this task ↗'}
                              </span>
                              {taskGuidanceMap[task.id] && (
                                guidanceExpandedMap[task.id] ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                              )}
                            </button>
                          </div>

                          {/* Inline Consent Banner for Roadmap Task Guidance */}
                          {consentPromptTaskId === task.id && (
                            <div style={{ marginTop: '10px', marginBottom: '10px' }}>
                              <AIConsentBanner
                                featureName="Roadmap Task Guidance"
                                dataDescription={`Sends milestone title ("${task.title}"), deliverable requirement ("${task.deliverable}"), and target role name. No source code, personal identity, or private resume data is ever sent.`}
                                onGrantConsent={() => {
                                  setConsentGiven(true);
                                  handleRequestGuidance(task, true);
                                }}
                                onUseDeterministic={() => {
                                  setConsentPromptTaskId(null);
                                  handleRequestGuidance(task, false, true);
                                }}
                                onCancel={() => {
                                  setConsentPromptTaskId(null);
                                }}
                              />
                            </div>
                          )}

                          {/* Guidance Notice if available */}
                          {guidanceNoticeMap[task.id] && (
                            <div
                              style={{
                                marginTop: '10px',
                                padding: '8px 12px',
                                background: 'rgba(255, 109, 31, 0.08)',
                                border: '1px solid rgba(255, 109, 31, 0.25)',
                                borderRadius: 'var(--radius-sm)',
                                fontSize: '0.76rem',
                                color: 'var(--color-cotton)',
                              }}
                            >
                              {guidanceNoticeMap[task.id]}
                            </div>
                          )}

                          {/* Guidance Display Card */}
                          {taskGuidanceMap[task.id] && guidanceExpandedMap[task.id] && (() => {
                            const guidance = taskGuidanceMap[task.id];
                            const isRealAi = guidance.mode === 'ai';
                            return (
                              <div
                                style={{
                                  marginTop: '12px',
                                  background: 'var(--color-black-hole)',
                                  border: '1px solid rgba(255, 109, 31, 0.3)',
                                  borderRadius: 'var(--radius-sm)',
                                  padding: '14px 16px',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <Lightbulb size={14} color="var(--color-tangerine)" />
                                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--color-linen)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                      Implementation Guidance
                                    </span>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: '0.68rem',
                                      padding: '2px 8px',
                                      borderRadius: 'var(--radius-pill)',
                                      background: isRealAi ? 'rgba(255, 109, 31, 0.15)' : 'rgba(250, 243, 225, 0.1)',
                                      color: isRealAi ? 'var(--color-tangerine)' : 'var(--color-cotton)',
                                      border: isRealAi ? '1px solid var(--color-tangerine)' : '1px solid var(--color-line-dark)',
                                      fontWeight: 700,
                                    }}
                                  >
                                    {isRealAi ? 'AI suggestion — review before using' : 'Deterministic Checklist / Fallback'}
                                  </span>
                                 </div>

                                {(() => {
                                  const approachText = guidance.recommendedApproach || (guidance as { approach?: string }).approach || '';
                                  const checklistItems: string[] = guidance.practicalChecklist || (guidance as { checklist?: string[] }).checklist || [];
                                  const pitfallItems: string[] = guidance.pitfallsToAvoid || (guidance as { pitfalls?: string[] }).pitfalls || [];

                                  return (
                                    <>
                                      <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--color-linen)', lineHeight: 1.5 }}>
                                        <strong>Approach: </strong>{approachText}
                                      </p>

                                      {checklistItems.length > 0 && (
                                        <div style={{ marginBottom: '10px' }}>
                                          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-cotton)', textTransform: 'uppercase', marginBottom: '6px' }}>
                                            Practical Checklist:
                                          </div>
                                          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', color: 'var(--color-linen)', lineHeight: 1.5 }}>
                                            {checklistItems.map((step: string, idx: number) => (
                                              <li key={idx} style={{ marginBottom: '3px' }}>{step}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}

                                      {pitfallItems.length > 0 && (
                                        <div style={{ marginBottom: '10px' }}>
                                          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#e67e22', textTransform: 'uppercase', marginBottom: '6px' }}>
                                            Pitfalls & Trade-offs:
                                          </div>
                                          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', color: 'var(--color-muted-light)', lineHeight: 1.5 }}>
                                            {pitfallItems.map((pitfall: string, idx: number) => (
                                              <li key={idx} style={{ marginBottom: '3px' }}>{pitfall}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                    </>
                                  );
                                })()}

                                {guidance.nextAction && (
                                  <div style={{ fontSize: '0.76rem', color: 'var(--color-cotton)', background: 'rgba(255, 255, 255, 0.04)', padding: '6px 10px', borderRadius: '4px' }}>
                                    <strong style={{ color: 'var(--color-tangerine)' }}>Immediate Next Step: </strong>
                                    {guidance.nextAction}
                                  </div>
                                )}

                                <div style={{ marginTop: '8px', fontSize: '0.68rem', color: 'var(--color-muted-light)', fontStyle: 'italic' }}>
                                  Milestone status, schedule, and curated resources are unaffected by AI guidance.
                                </div>
                              </div>
                            );
                          })()}

                          {/* Low-Friction Accomplishment Capture (Prompt 5) */}
                          {isDone && (
                            <div
                              style={{
                                marginTop: '14px',
                                padding: '12px 14px',
                                borderRadius: 'var(--radius-sm)',
                                background: 'rgba(255, 109, 31, 0.05)',
                                border: '1px solid rgba(255, 109, 31, 0.25)',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-tangerine)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span>Accomplishment Evidence (Resume Lab Draft)</span>
                                  {task.actualWork?.whatLearnerDid && (
                                    <StatusBadge variant="success" label="Evidence Recorded" />
                                  )}
                                </div>
                                {editingWorkTaskId !== task.id && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenWorkForm(task)}
                                    className="button-text"
                                    style={{ fontSize: '0.74rem', color: 'var(--color-linen)', fontWeight: 600 }}
                                  >
                                    {task.actualWork?.whatLearnerDid ? 'Edit Accomplishment Details ✎' : '+ Describe What You Actually Built / Did'}
                                  </button>
                                )}
                              </div>

                              {task.actualWork?.whatLearnerDid && editingWorkTaskId !== task.id && (
                                <div style={{ marginTop: '8px', fontSize: '0.78rem', color: 'var(--color-cotton)', lineHeight: 1.45 }}>
                                  <div><strong>What you did:</strong> {task.actualWork.whatLearnerDid}</div>
                                  {task.actualWork.technologiesUsed && (
                                    <div style={{ color: 'var(--color-muted-light)', fontSize: '0.72rem', marginTop: '2px' }}>
                                      <strong>Technologies:</strong> {task.actualWork.technologiesUsed}
                                    </div>
                                  )}
                                  {task.actualWork.outcomeOrLimitation && (
                                    <div style={{ color: 'var(--color-muted-light)', fontSize: '0.72rem', marginTop: '2px' }}>
                                      <strong>Outcome:</strong> {task.actualWork.outcomeOrLimitation}
                                    </div>
                                  )}
                                  {task.actualWork.projectUrl && (
                                    <div style={{ color: 'var(--color-tangerine)', fontSize: '0.72rem', marginTop: '2px' }}>
                                      <strong>Link:</strong> {task.actualWork.projectUrl}
                                    </div>
                                  )}
                                </div>
                              )}

                              {editingWorkTaskId === task.id && (
                                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                  <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--color-muted-light)' }}>
                                    Optional: Ground your resume draft in what you actually executed. Skipping retains a truthful educational record.
                                  </p>

                                  <div>
                                    <label style={{ fontSize: '0.72rem', color: 'var(--color-linen)', display: 'block', marginBottom: '2px' }}>
                                      What you actually did / built:
                                    </label>
                                    <input
                                      type="text"
                                      value={workForm.whatLearnerDid}
                                      onChange={e => setWorkForm(prev => ({ ...prev, whatLearnerDid: e.target.value }))}
                                      placeholder="e.g. Implemented REST user endpoints with bcrypt password hashing"
                                      style={{
                                        width: '100%',
                                        background: 'var(--color-black-hole)',
                                        border: '1px solid var(--color-line-dark)',
                                        borderRadius: 'var(--radius-sm)',
                                        color: 'var(--color-linen)',
                                        padding: '6px 10px',
                                        fontSize: '0.78rem',
                                        boxSizing: 'border-box',
                                      }}
                                    />
                                  </div>

                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                                    <div>
                                      <label style={{ fontSize: '0.72rem', color: 'var(--color-linen)', display: 'block', marginBottom: '2px' }}>
                                        Technologies actually used:
                                      </label>
                                      <input
                                        type="text"
                                        value={workForm.technologiesUsed}
                                        onChange={e => setWorkForm(prev => ({ ...prev, technologiesUsed: e.target.value }))}
                                        placeholder="e.g. Python, FastAPI, SQLite, pytest"
                                        style={{
                                          width: '100%',
                                          background: 'var(--color-black-hole)',
                                          border: '1px solid var(--color-line-dark)',
                                          borderRadius: 'var(--radius-sm)',
                                          color: 'var(--color-linen)',
                                          padding: '6px 10px',
                                          fontSize: '0.78rem',
                                          boxSizing: 'border-box',
                                        }}
                                      />
                                    </div>

                                    <div>
                                      <label style={{ fontSize: '0.72rem', color: 'var(--color-linen)', display: 'block', marginBottom: '2px' }}>
                                        Your individual contribution:
                                      </label>
                                      <input
                                        type="text"
                                        value={workForm.ownContribution}
                                        onChange={e => setWorkForm(prev => ({ ...prev, ownContribution: e.target.value }))}
                                        placeholder="e.g. Sole author; wrote schemas and tests"
                                        style={{
                                          width: '100%',
                                          background: 'var(--color-black-hole)',
                                          border: '1px solid var(--color-line-dark)',
                                          borderRadius: 'var(--radius-sm)',
                                          color: 'var(--color-linen)',
                                          padding: '6px 10px',
                                          fontSize: '0.78rem',
                                          boxSizing: 'border-box',
                                        }}
                                      />
                                    </div>
                                  </div>

                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                                    <div>
                                      <label style={{ fontSize: '0.72rem', color: 'var(--color-linen)', display: 'block', marginBottom: '2px' }}>
                                        Outcome or limitation:
                                      </label>
                                      <input
                                        type="text"
                                        value={workForm.outcomeOrLimitation}
                                        onChange={e => setWorkForm(prev => ({ ...prev, outcomeOrLimitation: e.target.value }))}
                                        placeholder="e.g. Passed 12 unit tests; caching not implemented"
                                        style={{
                                          width: '100%',
                                          background: 'var(--color-black-hole)',
                                          border: '1px solid var(--color-line-dark)',
                                          borderRadius: 'var(--radius-sm)',
                                          color: 'var(--color-linen)',
                                          padding: '6px 10px',
                                          fontSize: '0.78rem',
                                          boxSizing: 'border-box',
                                        }}
                                      />
                                    </div>

                                    <div>
                                      <label style={{ fontSize: '0.72rem', color: 'var(--color-linen)', display: 'block', marginBottom: '2px' }}>
                                        Project / Repo / Demo link (optional):
                                      </label>
                                      <input
                                        type="text"
                                        value={workForm.projectUrl}
                                        onChange={e => setWorkForm(prev => ({ ...prev, projectUrl: e.target.value }))}
                                        placeholder="e.g. https://github.com/myuser/auth-api"
                                        style={{
                                          width: '100%',
                                          background: 'var(--color-black-hole)',
                                          border: '1px solid var(--color-line-dark)',
                                          borderRadius: 'var(--radius-sm)',
                                          color: 'var(--color-linen)',
                                          padding: '6px 10px',
                                          fontSize: '0.78rem',
                                          boxSizing: 'border-box',
                                        }}
                                      />
                                    </div>
                                  </div>

                                  <div style={{ display: 'flex', gap: '8px', marginTop: '6px', alignItems: 'center' }}>
                                    <PrimaryButton
                                      onClick={() => handleSaveWork(task.id)}
                                      style={{ padding: '6px 12px', fontSize: '0.74rem', minHeight: '30px' }}
                                    >
                                      <span>Save & Sync to Resume Lab ↗</span>
                                    </PrimaryButton>
                                    <SecondaryButton
                                      onClick={() => setEditingWorkTaskId(null)}
                                      style={{ padding: '6px 12px', fontSize: '0.74rem', minHeight: '30px' }}
                                    >
                                      <span>Skip / Close</span>
                                    </SecondaryButton>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Complete / Uncomplete Control */}
                        <div style={{ textAlign: 'right', marginTop: '4px' }}>
                          <button
                            type="button"
                            disabled={isBlocked && !isDone}
                            onClick={() => {
                              if (isBlocked && !isDone) {
                                showToast(`Milestone is locked. Complete prerequisite "${prerequisiteTitle}" first.`);
                                return;
                              }
                              toggleTaskCompletion(task.id);
                              if (!isDone) {
                                handleOpenWorkForm(task);
                              } else if (editingWorkTaskId === task.id) {
                                setEditingWorkTaskId(null);
                              }
                              showToast(
                                isDone
                                  ? `Marked "${task.title}" as pending.`
                                  : `Completed milestone "${task.title}"!`
                              );
                            }}
                            className={isDone ? 'button button-secondary' : isBlocked ? 'button button-quiet' : 'button button-primary'}
                            style={{
                              padding: '8px 16px',
                              minHeight: '38px',
                              fontSize: '0.78rem',
                              cursor: isBlocked && !isDone ? 'not-allowed' : 'pointer',
                              opacity: isBlocked && !isDone ? 0.6 : 1,
                            }}
                            aria-label={
                              isDone
                                ? `Mark "${task.title}" as incomplete`
                                : isBlocked
                                ? `Cannot complete "${task.title}": prerequisite incomplete`
                                : `Mark "${task.title}" as completed`
                            }
                          >
                            {isDone ? (
                              <>
                                <CheckCircle2 size={14} color="var(--color-success)" aria-hidden="true" />
                                <span>Completed</span>
                              </>
                            ) : isBlocked ? (
                              <>
                                <Lock size={14} aria-hidden="true" />
                                <span>Locked</span>
                              </>
                            ) : (
                              <>
                                <Circle size={14} aria-hidden="true" />
                                <span>Mark Complete</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </DarkCard>
            );
          })}
        </div>
      )}

      {/* Primary Action / Practice link */}
      <div style={{ textAlign: 'center', marginTop: '48px', marginBottom: '32px' }}>
        <PrimaryButton
          onClick={() => {
            if (nextPendingTask) {
              showToast(`Next milestone: ${nextPendingTask.title}`);
            }
            navigate('/practice');
          }}
          icon={<ArrowRight size={16} />}
        >
          Practise Interview Questions for {selectedRole.name} ↗
        </PrimaryButton>
      </div>

      {/* Reschedule / Replan Modal Dialog */}
      {isRescheduleOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(8, 11, 12, 0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div
            style={{
              background: 'var(--color-black-soft)',
              border: '1px solid var(--color-line-dark)',
              borderRadius: 'var(--radius-lg)',
              maxWidth: '480px',
              width: '100%',
              padding: '28px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
              position: 'relative',
            }}
          >
            <button
              type="button"
              onClick={() => setIsRescheduleOpen(false)}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                background: 'transparent',
                border: 0,
                color: 'var(--color-muted-light)',
                cursor: 'pointer',
              }}
              aria-label="Close reschedule dialog"
            >
              <X size={20} />
            </button>

            <Eyebrow text="RE-BUDGET STUDY PLAN" />
            <h2 id="reschedule-modal-title" style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', margin: '4px 0 12px' }}>
              Reschedule Roadmap
            </h2>

            <p className="muted-light" style={{ fontSize: '0.86rem', marginBottom: '20px', lineHeight: 1.5 }}>
              Enter your new weekly available hours. Tasks are re-budgeted sequentially, in prerequisite order.
              Tasks whose hours exceed your budget are split into consecutive study segments.
              All completed milestone progress is preserved.
            </p>

            {/* Current → New preview */}
            <div
              style={{
                display: 'flex',
                gap: '12px',
                marginBottom: '20px',
                padding: '12px 14px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid var(--color-line-dark)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.84rem',
                color: 'var(--color-linen)',
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ color: 'var(--color-muted-light)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>Current</div>
                <div><strong>{profile.hoursPerWeek} hrs/week</strong> · ~{weeks.length} {weeks.length === 1 ? 'week' : 'weeks'} (estimate)</div>
              </div>
              <div style={{ color: 'var(--color-line-dark)', display: 'flex', alignItems: 'center' }}>→</div>
              <div style={{ flex: 1 }}>
                <div style={{ color: 'var(--color-muted-light)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>New</div>
                {previewWeeks !== null ? (
                  <div><strong>{parsedHoursPreview} hrs/week</strong> · ~{previewWeeks} {previewWeeks === 1 ? 'week' : 'weeks'} (estimate)</div>
                ) : (
                  <div style={{ color: 'var(--color-muted-light)' }}>Enter valid hours to preview</div>
                )}
              </div>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label
                htmlFor="study-hours-input"
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'var(--color-linen)',
                  marginBottom: '8px',
                }}
              >
                Weekly Study Hours (1 to 168)
              </label>
              <input
                id="study-hours-input"
                type="number"
                min="1"
                max="168"
                step="1"
                value={hoursInput}
                onChange={e => handleHoursChange(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--color-void)',
                  border: hoursError ? '1px solid var(--color-danger)' : '1px solid var(--color-line-dark)',
                  color: 'var(--color-linen)',
                  fontSize: '1rem',
                  fontFamily: 'inherit',
                }}
                aria-invalid={Boolean(hoursError)}
                aria-describedby={hoursError ? 'study-hours-error' : undefined}
              />

              {hoursError && (
                <div
                  id="study-hours-error"
                  role="alert"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.78rem',
                    color: 'var(--color-danger)',
                    marginTop: '8px',
                  }}
                >
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{hoursError}</span>
                </div>
              )}
            </div>

            <p style={{ fontSize: '0.74rem', color: 'var(--color-muted-light)', marginBottom: '20px', lineHeight: 1.5 }}>
              All dates and week counts are estimated study targets. Not a guarantee of employment, mastery or hiring outcome.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
              <SecondaryButton onClick={() => setIsRescheduleOpen(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton
                disabled={Boolean(hoursError) || isSubmitting}
                onClick={handleConfirmReschedule}
              >
                {isSubmitting ? 'Rescheduling…' : 'Confirm Reschedule'}
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
