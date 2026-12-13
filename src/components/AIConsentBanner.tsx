import React from 'react';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { DarkCard, PrimaryButton, SecondaryButton } from './DesignSystem';

export interface AIConsentBannerProps {
  featureName?: string;
  actionLabel?: string;
  dataDescription: string;
  onGrantConsent?: () => void;
  onConsent?: () => void;
  onUseDeterministic?: () => void;
  onDecline?: () => void;
  onCancel?: () => void;
  style?: React.CSSProperties;
}

export const AIConsentBanner: React.FC<AIConsentBannerProps> = ({
  featureName,
  actionLabel,
  dataDescription,
  onGrantConsent,
  onConsent,
  onUseDeterministic,
  onDecline,
  onCancel,
  style,
}) => {
  const label = featureName || actionLabel || 'AI Feature';
  const handleGrant = onGrantConsent || onConsent || (() => {});
  const handleDeterministic = onUseDeterministic || onDecline || (() => {});
  const handleCancel = onCancel || (() => {});

  return (
    <div role="region" aria-label={`Privacy Consent for ${label}`}>
      <DarkCard
        style={{
          border: '1px solid var(--color-tangerine)',
          background: 'linear-gradient(180deg, rgba(255, 109, 31, 0.08) 0%, rgba(34, 34, 34, 0.95) 100%)',
          padding: '20px',
          borderRadius: 'var(--radius-md)',
          marginBottom: '20px',
          ...style,
        }}
      >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flexWrap: 'wrap' }}>
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(255, 109, 31, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-tangerine)',
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <ShieldCheck size={20} />
        </div>

        <div style={{ flex: 1, minWidth: '240px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span
              style={{
                fontSize: '0.72rem',
                fontFamily: 'var(--font-mono)',
                fontWeight: 700,
                color: 'var(--color-tangerine)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Explicit AI Privacy Consent Required
            </span>
          </div>

          <h4 style={{ margin: '0 0 6px', color: 'var(--color-linen)', fontSize: '1rem', fontWeight: 700 }}>
            Privacy Notice &amp; Consent for {label}
          </h4>

          <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--color-muted-light)', lineHeight: 1.5 }}>
            To generate AI-powered assistance, we send strictly minimized context (<strong>{dataDescription}</strong>) to our serverless Gemini Edge Function.
            No personal identifiers, emails, passwords, college names, or academic grades are ever shared or used for shared AI model training.
          </p>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <PrimaryButton
              onClick={handleGrant}
              icon={<Sparkles size={14} />}
              style={{ fontSize: '0.82rem', padding: '8px 16px' }}
            >
              Grant Consent &amp; Continue ↗
            </PrimaryButton>

            <SecondaryButton
              onClick={handleDeterministic}
              style={{ fontSize: '0.82rem', padding: '8px 16px' }}
            >
              Use Deterministic Engine (Offline)
            </SecondaryButton>

            <button
              type="button"
              onClick={handleCancel}
              className="button-text"
              style={{ fontSize: '0.8rem', color: 'var(--color-muted-light)', padding: '6px 10px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </DarkCard>
  </div>
);
};
