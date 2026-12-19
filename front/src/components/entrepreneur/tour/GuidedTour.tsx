import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TOUR_STEPS } from './tourSteps';
import { createPortal } from 'react-dom';

interface GuidedTourProps {
  clubId: string;
  userId: number | undefined;
  startSignal: number;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 8;
const CARD_MAX_WIDTH = 380;
const CARD_HEIGHT_GUESS = 260;
const MISSING_AFTER_MS = 1500;
const AUTO_START_DELAY_MS = 900;

const storageKey = (userId: number) => `aurabox_tour_v1_${userId}`;

const readState = (userId: number): string | null => {
  try {
    return localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
};

const writeState = (userId: number, value: 'done' | 'skipped') => {
  try {
    localStorage.setItem(storageKey(userId), value);
  } catch {}
};

const findTarget = (name: string): HTMLElement | null => {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return node;
  }
  return null;
};

const sameBox = (a: Box | null, b: Box) =>
  !!a && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

const GuidedTour: React.FC<GuidedTourProps> = ({ clubId, userId, startSignal }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [notice, setNotice] = useState(false);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const autoStarted = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const step = active ? TOUR_STEPS[index] : null;
  const isLast = index === TOUR_STEPS.length - 1;

  const finish = useCallback(
    (kind: 'done' | 'skipped') => {
      if (userId !== undefined) writeState(userId, kind);
      setActive(false);
      setBox(null);
      if (kind === 'skipped') setNotice(true);
    },
    [userId],
  );

  const goNext = useCallback(() => {
    if (index >= TOUR_STEPS.length - 1) {
      finish('done');
    } else {
      setIndex(index + 1);
    }
  }, [index, finish]);

  useEffect(() => {
    if (startSignal > 0) {
      setNotice(false);
      setIndex(0);
      setBox(null);
      setActive(true);
    }
  }, [startSignal]);

  useEffect(() => {
    if (autoStarted.current || userId === undefined || !clubId) return;
    if (!pathname.startsWith('/entrepreneur')) return;
    if (readState(userId) !== null) {
      autoStarted.current = true;
      return;
    }
    const timer = setTimeout(() => {
      autoStarted.current = true;
      setIndex(0);
      setActive(true);
    }, AUTO_START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, clubId, pathname]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(false), 7000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!step || step.advance !== 'next' || !step.route || !step.match) return;
    if (!step.match(pathname, clubId)) navigate(step.route(clubId));
  }, [step, pathname, clubId, navigate]);

  useEffect(() => {
    if (!step || step.advance !== 'route' || !step.match) return;
    if (step.match(pathname, clubId)) goNext();
  }, [step, pathname, clubId, goNext]);

  useEffect(() => {
    if (!step || !step.target) {
      setBox(null);
      return;
    }
    const targetName = step.target;
    let scrolled = false;
    let waited = 0;
    setBox(null);

    const measure = (): boolean => {
      const element = findTarget(targetName);
      if (!element) return false;
      if (!scrolled) {
        scrolled = true;
        element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
      }
      const rect = element.getBoundingClientRect();
      const next = { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
      setBox((current) => (sameBox(current, next) ? current : next));
      return true;
    };

    measure();

    const timer = setInterval(() => {
      if (measure()) {
        waited = 0;
      } else {
        waited += 200;
        if (waited >= MISSING_AFTER_MS) setBox(null);
      }
    }, 200);

    const handleChange = () => {
      measure();
      setViewport((current) =>
        current.width === window.innerWidth && current.height === window.innerHeight
          ? current
          : { width: window.innerWidth, height: window.innerHeight },
      );
    };
    window.addEventListener('resize', handleChange);
    window.addEventListener('scroll', handleChange, true);

    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', handleChange);
      window.removeEventListener('scroll', handleChange, true);
    };
  }, [step]);

  useEffect(() => {
    if (!active) return;
    cardRef.current?.focus();
  }, [active, index]);

  useEffect(() => {
    if (!active) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish('skipped');
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [active, finish]);

  const noticeToast = notice ? (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-[1001] w-[min(92vw,420px)] -translate-x-1/2 rounded-2xl bg-aurora-navy px-4 py-3 text-center text-sm text-aurora-cream shadow-aurora-lg lg:bottom-8"
    >
      Tutorial omitido. Podés volver a verlo cuando quieras desde el menú de tu usuario, en Ver tutorial.
    </div>
  ) : null;

  if (!active || !step) return noticeToast;

  const hole: Box | null = box
    ? {
        top: box.top - PADDING,
        left: box.left - PADDING,
        width: box.width + PADDING * 2,
        height: box.height + PADDING * 2,
      }
    : null;

  const cardWidth = Math.min(CARD_MAX_WIDTH, viewport.width - 24);
  const isRouteStep = step.advance === 'route';
  const dim = 'pointer-events-auto fixed bg-aurora-navyDark/70';

  let cardStyle: React.CSSProperties;
  if (hole) {
    const holeBottom = hole.top + hole.height;
    const holeRight = hole.left + hole.width;
    const spaceBelow = viewport.height - holeBottom;
    const spaceAbove = hole.top;
    const spaceRight = viewport.width - holeRight;
    const spaceLeft = hole.left;
    const leftAligned = clamp(hole.left, 12, viewport.width - cardWidth - 12);

    if (hole.left < 300 && hole.width < 320 && spaceRight >= cardWidth + 24) {
      cardStyle = { left: holeRight + 16, top: clamp(hole.top, 12, viewport.height - CARD_HEIGHT_GUESS - 12) };
    } else if (spaceBelow >= CARD_HEIGHT_GUESS) {
      cardStyle = { left: leftAligned, top: holeBottom + 16 };
    } else if (spaceAbove >= CARD_HEIGHT_GUESS) {
      cardStyle = { left: leftAligned, bottom: viewport.height - hole.top + 16 };
    } else if (spaceRight >= cardWidth + 24) {
      cardStyle = { left: holeRight + 16, top: clamp(hole.top, 12, viewport.height - CARD_HEIGHT_GUESS - 12) };
    } else if (spaceLeft >= cardWidth + 24) {
      cardStyle = { left: hole.left - cardWidth - 16, top: clamp(hole.top, 12, viewport.height - CARD_HEIGHT_GUESS - 12) };
    } else {
      cardStyle = { left: clamp((viewport.width - cardWidth) / 2, 12, viewport.width), bottom: 12 };
    }
  } else {
    cardStyle = {
      left: clamp((viewport.width - cardWidth) / 2, 12, viewport.width),
      top: '50%',
      transform: 'translateY(-50%)',
    };
  }

  const primaryLabel = index === 0 ? 'Empezar' : isLast ? 'Terminar' : 'Siguiente';
  const showPrimary = !isRouteStep;
  const progress = ((index + 1) / TOUR_STEPS.length) * 100;

  const handleGoThere = () => {
    if (step.route) navigate(step.route(clubId));
  };

  return createPortal(
    <>
      <div className="pointer-events-none fixed inset-0 z-[1000]">
        {hole ? (
          <>
            <div className={dim} style={{ top: 0, left: 0, right: 0, height: Math.max(hole.top, 0) }} />
            <div className={dim} style={{ top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }} />
            <div className={dim} style={{ top: hole.top, left: 0, width: Math.max(hole.left, 0), height: hole.height }} />
            <div className={dim} style={{ top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height }} />
            {!isRouteStep && (
              <div className="pointer-events-auto fixed" style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }} />
            )}
            <div
              className="pointer-events-none fixed rounded-2xl ring-4 ring-aurora-gold motion-safe:animate-pulse"
              style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
            />
          </>
        ) : (
          <div className={`${dim} inset-0`} />
        )}

        <div
          ref={cardRef}
          tabIndex={-1}
          role="dialog"
          aria-labelledby="tour-title"
          aria-describedby="tour-body"
          className="pointer-events-auto fixed rounded-3xl bg-white p-5 shadow-aurora-lg ring-1 ring-aurora-navy/5 focus:outline-none"
          style={{ width: cardWidth, ...cardStyle }}
        >
          <div className="mb-3 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-aurora-navy/10">
              <div className="h-full rounded-full bg-aurora-terracotta transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-xs font-semibold text-aurora-navy/50">
              {index + 1} de {TOUR_STEPS.length}
            </span>
          </div>
          <h2 id="tour-title" className="font-display text-2xl font-medium leading-tight text-aurora-navy">
            {step.title}
          </h2>
          <p id="tour-body" className="mt-2 text-sm leading-relaxed text-aurora-navy/70">
            {step.body}
          </p>
          {isRouteStep && (
            <p className="mt-3 rounded-xl bg-aurora-gold/15 px-3 py-2 text-xs font-semibold text-aurora-navy">
              {hole ? 'Tocá el botón resaltado para continuar.' : 'Tocá la sección en el menú para continuar.'}
            </p>
          )}
          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => finish('skipped')}
              className="min-h-[44px] rounded-xl px-2 text-sm font-semibold text-aurora-navy/60 hover:text-aurora-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-aurora-terracotta"
            >
              Saltar tutorial
            </button>
            {showPrimary ? (
              <button
                type="button"
                onClick={goNext}
                className="min-h-[44px] rounded-xl bg-aurora-terracotta px-5 text-sm font-semibold text-white shadow-aurora-sm transition-colors hover:bg-aurora-terracottaDark focus:outline-none focus-visible:ring-2 focus-visible:ring-aurora-gold"
              >
                {primaryLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoThere}
                className="min-h-[44px] rounded-xl border border-aurora-navy/15 px-4 text-sm font-semibold text-aurora-navy hover:bg-aurora-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-aurora-terracotta"
              >
                Llevame ahí
              </button>
            )}
          </div>
        </div>
      </div>
      {noticeToast}
    </>,
    document.body
  );
};

export default GuidedTour;