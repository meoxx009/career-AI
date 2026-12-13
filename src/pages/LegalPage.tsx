import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  DisplayHeading,
  Eyebrow,
} from '../components/DesignSystem';
import {
  FileText,
  Lock,
  Cpu,
  ArrowLeft,
} from 'lucide-react';
import { LegalDocumentContent, type LegalTab } from '../components/PolicyContent';

export type { LegalTab };

interface LegalPageProps {
  initialTab?: LegalTab;
}

export const LegalPage: React.FC<LegalPageProps> = ({ initialTab }) => {
  const location = useLocation();

  const activeTab: LegalTab = initialTab || (() => {
    if (location.pathname.includes('/privacy')) return 'privacy';
    if (location.pathname.includes('/ai-safety') || location.pathname.includes('/safety')) return 'ai-safety';
    return 'terms';
  })();

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', paddingBottom: '60px' }}>
      {/* Navigation Header & Back Link */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <Link
          to="/settings"
          className="button-text"
          style={{ fontSize: '0.84rem', color: 'var(--color-cotton)' }}
        >
          <ArrowLeft size={15} aria-hidden="true" style={{ marginRight: '6px' }} />
          Return to Settings
        </Link>
        <span style={{ fontSize: '0.78rem', color: 'var(--color-muted-light)' }}>
          Version 1.0 (MVP)
        </span>
      </div>

      <header style={{ marginBottom: '32px' }}>
        <Eyebrow text="TRUST, TRANSPARENCY & ETHICAL AI BOUNDARIES" />
        <DisplayHeading level={1}>
          {activeTab === 'terms' && 'TERMS OF SERVICE'}
          {activeTab === 'privacy' && 'PRIVACY & DATA POLICY'}
          {activeTab === 'ai-safety' && 'AI SAFETY & ETHICAL CONTRACT'}
        </DisplayHeading>
        <p className="muted-light" style={{ maxWidth: '640px', marginTop: '12px', fontSize: '0.94rem', lineHeight: 1.6 }}>
          CareerAI is an evidence-first, open-syllabus career preparation assistant. We operate under explicit trust, user data ownership, and strict non-fabrication rules.
        </p>

        {/* Tab Navigation */}
        <nav
          aria-label="Legal sections navigation"
          style={{
            display: 'flex',
            gap: '8px',
            marginTop: '24px',
            borderBottom: '1px solid var(--color-line-dark)',
            paddingBottom: '12px',
            flexWrap: 'wrap',
          }}
        >
          <Link
            to="/terms"
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-pill)',
              background: activeTab === 'terms' ? 'rgba(255, 109, 31, 0.16)' : 'transparent',
              color: activeTab === 'terms' ? 'var(--color-tangerine)' : 'var(--color-muted-light)',
              border: activeTab === 'terms' ? '1px solid var(--color-tangerine)' : '1px solid transparent',
              fontWeight: activeTab === 'terms' ? 700 : 500,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              textDecoration: 'none',
              minHeight: '44px',
            }}
          >
            <FileText size={15} aria-hidden="true" />
            Terms of Use
          </Link>

          <Link
            to="/privacy"
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-pill)',
              background: activeTab === 'privacy' ? 'rgba(255, 109, 31, 0.16)' : 'transparent',
              color: activeTab === 'privacy' ? 'var(--color-tangerine)' : 'var(--color-muted-light)',
              border: activeTab === 'privacy' ? '1px solid var(--color-tangerine)' : '1px solid transparent',
              fontWeight: activeTab === 'privacy' ? 700 : 500,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              textDecoration: 'none',
              minHeight: '44px',
            }}
          >
            <Lock size={15} aria-hidden="true" />
            Privacy &amp; Data
          </Link>

          <Link
            to="/ai-safety"
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-pill)',
              background: activeTab === 'ai-safety' ? 'rgba(255, 109, 31, 0.16)' : 'transparent',
              color: activeTab === 'ai-safety' ? 'var(--color-tangerine)' : 'var(--color-muted-light)',
              border: activeTab === 'ai-safety' ? '1px solid var(--color-tangerine)' : '1px solid transparent',
              fontWeight: activeTab === 'ai-safety' ? 700 : 500,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              textDecoration: 'none',
              minHeight: '44px',
            }}
          >
            <Cpu size={15} aria-hidden="true" />
            AI Safety &amp; Ethics
          </Link>
        </nav>
      </header>

      <LegalDocumentContent activeTab={activeTab} />

      {/* Footer Back Link */}
      <div style={{ marginTop: '36px', textAlign: 'center' }}>
        <Link
          to="/settings"
          className="button button-secondary"
          style={{ minHeight: '44px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to Settings &amp; Preferences</span>
        </Link>
      </div>
    </div>
  );
};

export const Terms: React.FC = () => <LegalPage initialTab="terms" />;
export const Privacy: React.FC = () => <LegalPage initialTab="privacy" />;
export const AiSafety: React.FC = () => <LegalPage initialTab="ai-safety" />;
