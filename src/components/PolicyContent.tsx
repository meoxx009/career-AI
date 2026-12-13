import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, Info } from 'lucide-react';
import { DarkCard, CottonCard } from './DesignSystem';

export type LegalTab = 'terms' | 'privacy' | 'ai-safety';
export type LandingPolicyType = 'data-usage' | LegalTab;

interface HowWeUseYourDataCardProps {
  headingId?: string;
  asHeading?: 'h2' | 'h3';
}

export const HowWeUseYourDataCard: React.FC<HowWeUseYourDataCardProps> = ({
  headingId = 'how-we-use-data-heading',
  asHeading: HeadingTag = 'h2',
}) => {
  return (
    <DarkCard style={{ border: '1px solid rgba(250, 243, 225, 0.2)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <Lock size={20} color="var(--color-tangerine)" aria-hidden="true" />
        <HeadingTag id={headingId} style={{ margin: 0, color: 'var(--color-linen)', fontSize: '1.25rem', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
          How We Use Your Data
        </HeadingTag>
      </div>
      <p className="muted-light" style={{ margin: '0 0 20px', fontSize: '0.86rem', lineHeight: 1.6 }}>
        CareerAI is built around a non-negotiable trust contract. We do not monetize user data, sell student lead lists to recruiters, or expose private learning records.
      </p>

      <div style={{ display: 'grid', gap: '14px' }}>
        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>1. Local-First Guest Storage: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            In unauthenticated guest mode, all diagnostic answers, roadmap tasks, and resume drafts are stored strictly in local browser storage (<code style={{ color: 'var(--color-tangerine)' }}>career_ai_state_v3</code>). No remote server session is initiated.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>2. User-Scoped Persistence: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            For signed-in accounts, records are persisted into user-isolated tables. Your progress is tied strictly to your authenticated session.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>3. Row-Level Security (RLS): </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            Supabase database policies guarantee that each row can only be queried or mutated by its authenticated owner (<code style={{ color: 'var(--color-tangerine)' }}>auth.uid()</code>). Anonymous requests are denied access to user-owned tables.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>4. Telemetry Privacy Sanitization: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            Product analytics capture only coarse feature interaction timestamps. Raw resume text, interview answer bodies, and private payload data are explicitly stripped before event logging.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>5. Optional AI &amp; Explicit Consent: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            External AI assistance is strictly opt-in and requires prior user consent. When disabled or disconnected, CareerAI operates seamlessly via pure deterministic engines.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>6. Mandatory Review of AI Output: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            Every AI-assisted recommendation is tagged with &ldquo;AI suggestion — review before using&rdquo; and requires candidate confirmation. We never auto-apply unverified metrics.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>7. No Placement or Admission Guarantees: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            CareerAI provides structured educational diagnostic guidance. We do not promise employment, salaries, university admission, or job placement.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>8. Data Portability &amp; Export: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            You have the right to download your entire learning history, observations, and resume drafts in machine-readable JSON format at any time.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>9. Self-Serve Data Erasure: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            You can immediately wipe all your profile, assessment, roadmap, and interview records with a single click in this Settings console.
          </span>
        </div>

        <div style={{ padding: '12px 16px', background: 'var(--color-black-soft)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--color-tangerine)' }}>
          <strong style={{ color: 'var(--color-linen)', fontSize: '0.88rem' }}>10. Disclosed P1 Boundary: </strong>
          <span style={{ color: 'var(--color-muted-light)', fontSize: '0.84rem' }}>
            Complete administrative erasure of the Supabase <code style={{ color: 'var(--color-tangerine)' }}>auth.users</code> authentication credential record requires a service-role function that is intentionally withheld from the client for security.
          </span>
        </div>
      </div>
    </DarkCard>
  );
};

interface LegalDocumentContentProps {
  activeTab: LegalTab;
  onNavigate?: () => void;
}

export const LegalDocumentContent: React.FC<LegalDocumentContentProps> = ({
  activeTab,
  onNavigate,
}) => {
  return (
    <>
      {/* Plain-Language Summary Box */}
      <CottonCard style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          <Info size={20} color="var(--color-ink)" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--color-ink)', fontWeight: 700, fontFamily: 'var(--font-body)' }}>
              Plain-Language Summary
            </h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--color-muted-dark)', lineHeight: 1.55 }}>
              {activeTab === 'terms' && (
                <>
                  CareerAI provides educational diagnostics and self-paced career roadmaps. It does not promise jobs, salaries, admission, or certification. You own your resume drafts and answers. We never sell your data or fabricate resume achievements.
                </>
              )}
              {activeTab === 'privacy' && (
                <>
                  By default, all your answers and progress remain entirely in your browser&apos;s local storage. When you sign in, your data is isolated using PostgreSQL Row-Level Security (RLS). We never include private resume text or interview recordings in telemetry analytics.
                </>
              )}
              {activeTab === 'ai-safety' && (
                <>
                  All core features function completely offline using pure deterministic algorithms. AI features are optional, require prior explicit consent, use secure server-side keys (never in client bundles), and strictly prohibit hallucinating metrics or claims.
                </>
              )}
            </p>
          </div>
        </div>
      </CottonCard>

      {/* 9 Professional Sections */}
      <div style={{ display: 'grid', gap: '20px' }}>
        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>01.</span>
              What CareerAI Provides
            </h3>
          </div>
          <p className="muted-light" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6 }}>
            CareerAI provides diagnostic skill assessment, benchmark career curricula, time-budgeted study roadmaps, text-based technical and behavioural interview practice, and grounded resume keyword alignment feedback. All benchmarks are derived from public technical syllabi and standard industry job descriptions.
          </p>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>02.</span>
              What CareerAI Does Not Provide
            </h3>
          </div>
          <p className="muted-light" style={{ margin: '0 0 10px', fontSize: '0.86rem', lineHeight: 1.6 }}>
            CareerAI is strictly an educational preparation tool. CareerAI does <strong>not</strong> provide:
          </p>
          <ul style={{ margin: 0, paddingLeft: '20px', color: 'var(--color-muted-light)', fontSize: '0.84rem', lineHeight: 1.6 }}>
            <li>Guaranteed employment, job placement, campus recruitment offers, or interview invitations;</li>
            <li>Salary predictions, compensation promises, or economic guarantees;</li>
            <li>Accredited academic degrees, formal certificates of competency, or government exam credentials;</li>
            <li>Proprietary Applicant Tracking System (ATS) bypass mechanisms or pass rate promises;</li>
            <li>Automated hiring decisions, candidate ranking for recruiters, or pass/fail determinations.</li>
          </ul>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>03.</span>
              User-Provided Content
            </h3>
          </div>
          <p className="muted-light" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6 }}>
            You retain 100% intellectual property ownership of your resume drafts, project notes, and interview answers. CareerAI does not license, resell, or distribute your private content to recruitment agencies, data brokers, or third-party foundation model trainers.
          </p>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>04.</span>
              Local Storage and Account Persistence
            </h3>
          </div>
          <p className="muted-light" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6 }}>
            In Guest Mode, all application state (diagnostic answers, study roadmap, and resume edits) is stored solely in your client browser via HTML5 localStorage (<code style={{ color: 'var(--color-tangerine)' }}>career_ai_state_v3</code>). When you choose to create an authenticated account, records are synchronized to Supabase with PostgreSQL Row-Level Security (RLS) policies scoped strictly to <code style={{ color: 'var(--color-tangerine)' }}>auth.uid()</code>. Anonymous callers cannot access authenticated user tables.
          </p>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>05.</span>
              Optional AI Processing and Consent
            </h3>
          </div>
          <p className="muted-light" style={{ margin: '0 0 10px', fontSize: '0.86rem', lineHeight: 1.6 }}>
            External AI processing is entirely optional. When disabled or when network connectivity is lost, the platform falls back seamlessly to offline, deterministic keyword rubrics and math scoring.
          </p>
          <p className="muted-light" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6 }}>
            External AI calls require your explicit consent in Settings. AI API keys are never stored in client code or browser storage. All AI responses undergo strict schema validation and carry mandatory &ldquo;AI suggestion — review before using&rdquo; warning tags.
          </p>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>06.</span>
              Resume Truthfulness
            </h3>
          </div>
          <p className="muted-light" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6 }}>
            CareerAI enforces a strict non-negotiable anti-hallucination contract. The Resume Lab will never invent employers, degrees, dates, responsibilities, or unverified quantitative claims (such as &ldquo;1,000 concurrent users&rdquo; or &ldquo;99.9% uptime&rdquo;). Rewrites transform passive wording into active technical action statements, anchored solely to candidate-attested facts.
          </p>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>07.</span>
              Educational Recommendations and Eligibility Caveat
            </h3>
          </div>
          <p className="muted-light" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6 }}>
            Path recommendations and readiness percentages are deterministic heuristics comparing observed skills against entry benchmark definitions. They do not constitute statutory eligibility checks for civil services, regulated engineering licensure, or formal academic degree prerequisites. Learners are advised to verify statutory eligibility requirements with respective institutions.
          </p>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>08.</span>
              Data Export and Deletion
            </h3>
          </div>
          <p className="muted-light" style={{ margin: '0 0 10px', fontSize: '0.86rem', lineHeight: 1.6 }}>
            In accordance with digital privacy principles, you have complete self-serve access to your data:
          </p>
          <ul style={{ margin: '0 0 10px', paddingLeft: '20px', color: 'var(--color-muted-light)', fontSize: '0.84rem', lineHeight: 1.6 }}>
            <li><strong>Data Export:</strong> Download a full, machine-readable JSON archive of your profile, assessments, roadmap tasks, and interview records directly from Settings;</li>
            <li><strong>Data Erasure:</strong> Purge all user-owned rows from application tables at any time;</li>
            <li><strong>Auth Identity Disclosure:</strong> Permanent deletion of the underlying Supabase Auth credential record requires an administrative service-role edge function, as disclosed in Settings.</li>
          </ul>
        </DarkCard>

        <DarkCard>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-linen)', fontFamily: 'var(--font-body)', fontWeight: 700 }}>
              <span style={{ color: 'var(--color-tangerine)', fontWeight: 800, fontSize: '0.9rem', fontFamily: 'var(--font-mono)', marginRight: '8px' }}>09.</span>
              Changes and Contact/Support
            </h3>
          </div>
          <p className="muted-light" style={{ margin: '0 0 12px', fontSize: '0.86rem', lineHeight: 1.6 }}>
            We update these terms and safety policies when new architectural boundaries or assessment tracks are introduced. Revisions will be reflected on this page with a revised timestamp.
          </p>
          <p className="muted-light" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6 }}>
            For privacy inquiries, security reports, or questions regarding our deterministic rubrics, visit the <Link to="/settings" onClick={onNavigate} style={{ color: 'var(--color-tangerine)', textDecoration: 'underline' }}>Settings &amp; Privacy Console</Link> or inspect our verifiable open-source data schemas.
          </p>
        </DarkCard>
      </div>
    </>
  );
};
