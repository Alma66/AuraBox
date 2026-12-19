import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LegalSection } from '../../types/legalSection';

interface LegalContentModalProps {
  title: string;
  sections: LegalSection[];
  onClose: () => void;
}

interface Block {
  key: string;
  heading: string | null;
  items: LegalSection[];
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const buildBlocks = (sections: LegalSection[], title: string): Block[] => {
  const list = [...sections];
  if (
    list.length > 0 &&
    list[0].type === 'title' &&
    typeof list[0].content === 'string' &&
    normalize(title).includes(normalize(list[0].content))
  ) {
    list.shift();
  }
  const blocks: Block[] = [];
  let current: Block = { key: 'intro', heading: null, items: [] };
  list.forEach((section) => {
    if (section.type === 'title') {
      if (current.heading !== null || current.items.length > 0) blocks.push(current);
      current = { key: `block-${section.id}`, heading: String(section.content), items: [] };
    } else {
      current.items.push(section);
    }
  });
  if (current.heading !== null || current.items.length > 0) blocks.push(current);
  return blocks;
};

const LegalContentModal: React.FC<LegalContentModalProps> = ({ title, sections, onClose }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const blocks = useMemo(() => buildBlocks(sections, title), [sections, title]);
  const navBlocks = blocks.filter((block) => block.heading);
  const [activeKey, setActiveKey] = useState<string | null>(navBlocks[0]?.key ?? null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;
    const top = container.getBoundingClientRect().top;
    let found: string | null = navBlocks[0]?.key ?? null;
    navBlocks.forEach((block) => {
      const node = document.getElementById(`legal-${block.key}`);
      if (node && node.getBoundingClientRect().top - top <= 80) found = block.key;
    });
    setActiveKey(found);
  };

  const goTo = (key: string) => {
    const node = document.getElementById(`legal-${key}`);
    const container = scrollRef.current;
    if (!node || !container) return;
    const offset = node.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 16;
    container.scrollTo({ top: offset, behavior: 'smooth' });
  };

  const renderItem = (section: LegalSection) => {
    if (section.type === 'paragraph') {
      return (
        <p key={section.id} className="text-[15px] leading-7 text-aurora-navy/80">
          {section.content}
        </p>
      );
    }
    if (section.type === 'list') {
      return (
        <ul key={section.id} className="space-y-2">
          {(section.content as string[]).map((item, index) => (
            <li key={index} className="flex gap-3 text-[15px] leading-7 text-aurora-navy/80">
              <span className="mt-2.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-aurora-terracotta" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    }
    if (section.type === 'image') {
      return (
        <img
          key={section.id}
          src={section.content as string}
          alt=""
          className="max-h-80 rounded-xl object-contain ring-1 ring-aurora-navy/10"
        />
      );
    }
    return null;
  };

  const modal = (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-aurora-navy/60 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-shrink-0 items-center justify-between gap-4 border-b border-aurora-navy/10 bg-aurora-cream px-5 py-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-aurora-terracotta/15 text-aurora-terracotta">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-aurora-terracotta">Documento del club</p>
              <h2 className="truncate font-display text-lg font-medium text-aurora-navy sm:text-xl">{title}</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="flex-shrink-0 rounded-full p-2 text-aurora-navy/50 transition-colors hover:bg-white hover:text-aurora-navy"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1">
          {navBlocks.length > 1 && (
            <nav className="hidden w-64 flex-shrink-0 overflow-y-auto border-r border-aurora-navy/10 bg-aurora-cream/50 p-5 md:block">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-aurora-navy/50">Contenido</p>
              <ul className="space-y-1">
                {navBlocks.map((block) => (
                  <li key={block.key}>
                    <button
                      onClick={() => goTo(block.key)}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        activeKey === block.key
                          ? 'bg-aurora-navy font-medium text-white'
                          : 'text-aurora-navy/70 hover:bg-white hover:text-aurora-navy'
                      }`}
                    >
                      {block.heading}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div ref={scrollRef} onScroll={handleScroll} className="min-w-0 flex-1 overflow-y-auto px-5 py-6 sm:px-10 sm:py-8">
            {blocks.length === 0 ? (
              <p className="text-center text-aurora-navy/50">Este contenido todavía no fue cargado.</p>
            ) : (
              <div className="space-y-8">
                {blocks.map((block) => (
                  <section
                    key={block.key}
                    id={`legal-${block.key}`}
                    className={
                      block.heading
                        ? 'rounded-2xl border border-aurora-navy/10 bg-white p-5 shadow-sm sm:p-6'
                        : 'rounded-2xl bg-aurora-cream/60 p-5 sm:p-6'
                    }
                  >
                    {block.heading && (
                      <h3 className="mb-4 border-b-2 border-aurora-terracotta/40 pb-2 font-display text-xl font-medium text-aurora-navy">
                        {block.heading}
                      </h3>
                    )}
                    <div className="space-y-4">{block.items.map(renderItem)}</div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center justify-between gap-3 border-t border-aurora-navy/10 bg-white px-5 py-3 sm:px-8">
          <p className="text-xs text-aurora-navy/50">Leé el documento completo antes de suscribirte.</p>
          <button onClick={onClose} className="btn-primary px-6 py-2 text-sm">
            Entendido
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default LegalContentModal;