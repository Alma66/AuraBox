import React, { useEffect, useState, useCallback } from 'react';

interface WelcomeModalProps {
  name?: string;
  onClose: () => void;
}

const WelcomeModal: React.FC<WelcomeModalProps> = ({ name, onClose }) => {
  const [closing, setClosing] = useState(false);

  const handleClose = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, 200);
  }, [onClose]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleClose();
    }, 3000);
    return () => clearTimeout(timer);
  }, [handleClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-aurora-navy backdrop-blur-sm transition-opacity duration-200 ${closing ? 'opacity-0' : 'bg-opacity-60 opacity-100'}`}
      onClick={handleClose}
    >
      <div
        className="relative bg-white rounded-3xl shadow-aurora-lg ring-1 ring-aurora-navy/5 p-8 max-w-sm w-full mx-4 flex flex-col items-center text-center animate-fadeInUp"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={handleClose}
          aria-label="Cerrar"
          className="absolute top-3 right-3 text-aurora-navy/40 hover:text-aurora-navy/70 p-1 rounded-full hover:bg-aurora-cream transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <img src="/aurabox-mark.svg" alt="AuraBox" className="h-12 w-12 rounded-xl mb-4" />
        <h2 id="welcome-title" className="font-display text-3xl font-medium leading-tight text-aurora-navy mb-2">
          ¡Bienvenido de nuevo{name ? `, ${name}` : ''}!
        </h2>
        <p className="text-aurora-navy/60 text-sm">Nos alegra tenerte otra vez en AuraBox.</p>
      </div>
    </div>
  );
};

export default WelcomeModal;