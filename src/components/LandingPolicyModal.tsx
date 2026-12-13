import React, { useEffect, useRef } from 'react';
import { X, ArrowLeft } from 'lucide-react';
import {
  HowWeUseYourDataCard,
  LegalDocumentContent,
  type LandingPolicyType,
} from './PolicyContent';
import { BrandMark, Eyebrow } from './DesignSystem';

interface LandingPolicyModalProps {
  activePolicy: LandingPolicyType | null;
  onClose: () => void;
}

const POLICY_META: Record<LandingPolicyType, { title: string; subtitle: string; eyebrow: string }> = {
  'data-usage': {
    eyebrow: 'TRUST & PRIVACY BOUNDARIES',
    title: 'How We Use Your Data',
    subtitle: 'Local-first storage, user-isolated RLS, and explicit consent requirements.',
  },
  terms: {
    eyebrow: 'TRUST, TRANSPARENCY & ETHICAL AI BOUNDARIES',
    title: 'Terms of Use',
    subtitle: 'Version 1.0 (MVP)',
  },
  privacy: {
    eyebrow: 'TRUST, TRANSPARENCY & ETHICAL AI BOUNDARIES',
    title: 'Privacy & Data Policy',
    subtitle: 'Version 1.0 (MVP)',
  },
  'ai-safety': {
    eyebrow: 'TRUST, TRANSPARENCY & ETHICAL AI BOUNDARIES',
    title: 'AI Safety & Ethical Contract',
    subtitle: 'Version 1.0 (MVP)',
  },
};

export const LandingPolicyModal: React.FC<LandingPolicyModalProps> = ({
  activePolicy,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const triggerElementRef = useRef<HTMLElement | null>(null);
  const isOpen = activePolicy !== null;

  // Reset internal scroll offset when switching or opening a policy
  useEffect(() => {
    if (activePolicy && bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activePolicy]);

  // Capture trigger focus, lock background scrolling, preserve scroll position, and trap keyboard focus
  useEffect(() => {
    if (!isOpen) return;

    triggerElementRef.current = document.activeElement as HTMLElement | null;
    const savedScrollY = window.scrollY;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyWidth = document.body.style.width;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevHtmlScrollBehavior = document.documentElement.style.scrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = savedScrollY ? `-${savedScrollY}px` : '0px';
    document.body.style.width = '100%';

    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !modalRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !modalRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.width = prevBodyWidth;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.documentElement.style.scrollBehavior = 'auto';
      if (typeof window.scrollTo === 'function') {
        try {
          window.scrollTo({ top: savedScrollY, behavior: 'auto' });
        } catch {
          // jsdom scrollTo without options fallback
        }
      }
      document.documentElement.style.scrollBehavior = prevHtmlScrollBehavior;
      triggerElementRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!activePolicy) return null;

  const meta = POLICY_META[activePolicy];

  return (
    <div
      className="policy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landing-policy-modal-title"
      data-policy-type={activePolicy}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div ref={modalRef} className="policy-modal-glass">
        {/* Modal Header */}
        <div className="policy-modal-header">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <BrandMark />
              <Eyebrow text={meta.eyebrow} className="policy-modal-eyebrow" />
            </div>
            <h2 id="landing-policy-modal-title" className="policy-modal-title">
              {meta.title}
            </h2>
            <p className="policy-modal-subtitle">{meta.subtitle}</p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="policy-modal-close-btn"
            onClick={onClose}
            aria-label="Close policy modal"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Complete Policy Content */}
        <div ref={bodyRef} className="policy-modal-body" tabIndex={0} aria-label={`${meta.title} details`}>
          {activePolicy === 'data-usage' ? (
            <HowWeUseYourDataCard headingId="landing-modal-data-heading" asHeading="h3" />
          ) : (
            <LegalDocumentContent activeTab={activePolicy} onNavigate={onClose} />
          )}
        </div>

        {/* Modal Footer */}
        <div className="policy-modal-footer">
          <span className="policy-modal-footer-note">
            CareerAI · Evidence-first preparation
          </span>
          <button
            type="button"
            className="button button-primary policy-modal-back-btn"
            onClick={onClose}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to website</span>
          </button>
        </div>
      </div>
    </div>
  );
};
