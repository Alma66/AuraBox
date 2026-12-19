import React from 'react';

interface HelpHintProps {
  children: React.ReactNode;
  className?: string;
}

const HelpHint: React.FC<HelpHintProps> = ({ children, className = '' }) => (
  <p className={`flex items-start gap-1.5 text-xs leading-relaxed text-aurora-navy/55 ${className}`}>
    <svg className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
    <span>{children}</span>
  </p>
);

export default HelpHint;