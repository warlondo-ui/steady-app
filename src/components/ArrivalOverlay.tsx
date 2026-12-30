import React, { useEffect, useRef, useState } from 'react';

interface ArrivalOverlayProps {
  onDismiss: () => void;
  onOpenSupport?: () => void;
}

const DRAG_RELEASE_THRESHOLD_PX = 75;
const DRAG_AUTO_ENTER_THRESHOLD_PX = 165;
const FADE_DURATION_MS = 850;

export function ArrivalOverlay({ onDismiss, onOpenSupport }: ArrivalOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const isTouchingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const dragDistanceRef = useRef(0);
  const lastDropTimeRef = useRef(0);
  const dismissTimerRef = useRef<number | null>(null);
  const isDismissingRef = useRef(false);

  const [teaseRunning, setTeaseRunning] = useState(false);
  const [dragProgress, setDragProgress] = useState(0);
  const [isDismissing, setIsDismissing] = useState(false);

  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      setTeaseRunning(true);
    }, 220);

    const endTimer = window.setTimeout(() => {
      setTeaseRunning(false);
    }, 4420);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  const beginCalmDismiss = () => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;
    isTouchingRef.current = false;
    setIsDismissing(true);
    if (cursorRef.current) {
      cursorRef.current.classList.remove('is-active');
    }
    dismissTimerRef.current = window.setTimeout(() => {
      onDismiss();
    }, FADE_DURATION_MS);
  };

  const spawnWaterDrop = (x: number, y: number) => {
    const arrival = containerRef.current;
    if (!arrival) return;
    const drop = document.createElement('div');
    drop.className = 'water-drop-ripple';
    const randomSize = Math.floor(Math.random() * 26) + 32;
    drop.style.width = `${randomSize}px`;
    drop.style.height = `${randomSize}px`;
    drop.style.left = `${x}px`;
    drop.style.top = `${y}px`;
    arrival.appendChild(drop);
    window.setTimeout(() => drop.remove(), 1400);
  };

  const spawnSplashFlare = (x: number, y: number) => {
    const arrival = containerRef.current;
    if (!arrival) return;
    const flare = document.createElement('div');
    flare.className = 'splash-flare';
    const flareSize = Math.floor(Math.random() * 32) + 40;
    flare.style.width = `${flareSize}px`;
    flare.style.height = `${flareSize}px`;
    flare.style.left = `${x}px`;
    flare.style.top = `${y}px`;
    arrival.appendChild(flare);
    window.setTimeout(() => flare.remove(), 1000);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDismissingRef.current) return;
    isTouchingRef.current = true;
    dragDistanceRef.current = 0;
    lastPointRef.current = { x: e.clientX, y: e.clientY };
    setDragProgress(0);

    const cursor = cursorRef.current;
    if (cursor) {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
      cursor.classList.add('is-active');
    }
    spawnWaterDrop(e.clientX, e.clientY);
    spawnSplashFlare(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTouchingRef.current || isDismissingRef.current) return;

    const cursor = cursorRef.current;
    if (cursor) {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
    }

    if (lastPointRef.current) {
      const step = Math.hypot(
        e.clientX - lastPointRef.current.x,
        e.clientY - lastPointRef.current.y,
      );
      dragDistanceRef.current += step;
    }
    lastPointRef.current = { x: e.clientX, y: e.clientY };

    const now = Date.now();
    if (now - lastDropTimeRef.current > 75) {
      spawnWaterDrop(e.clientX, e.clientY);
      spawnSplashFlare(e.clientX, e.clientY);
      lastDropTimeRef.current = now;
    }

    // Gently soften the veil as the user glides across the water
    const progress = Math.max(
      0,
      Math.min(1, (dragDistanceRef.current - 18) / (DRAG_AUTO_ENTER_THRESHOLD_PX - 18)),
    );
    setDragProgress(progress);

    if (dragDistanceRef.current >= DRAG_AUTO_ENTER_THRESHOLD_PX) {
      beginCalmDismiss();
    }
  };

  const handlePointerUp = () => {
    if (!isTouchingRef.current || isDismissingRef.current) return;
    isTouchingRef.current = false;
    lastPointRef.current = null;

    const cursor = cursorRef.current;
    if (cursor) {
      cursor.classList.remove('is-active');
    }

    if (dragDistanceRef.current >= DRAG_RELEASE_THRESHOLD_PX) {
      beginCalmDismiss();
    } else {
      // Quick tap or tiny nudge: stay calm on arrival so the user can linger with the ripples
      dragDistanceRef.current = 0;
      setDragProgress(0);
    }
  };

  const overlayOpacity = isDismissing ? 0 : Math.max(0.28, 1 - dragProgress * 0.62);

  return (
    <div
      id="view-arrival"
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        opacity: overlayOpacity,
        transition: isDismissing
          ? `opacity ${FADE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${FADE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
          : isTouchingRef.current
            ? 'opacity 140ms ease-out'
            : 'opacity 520ms ease-out',
        transform: isDismissing ? 'scale(1.02)' : 'scale(1)',
      }}
      className={`fixed inset-0 z-50 bg-midnight flex flex-col items-center justify-center px-6 text-center select-none overflow-hidden touch-none ${
        isDismissing ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      {onOpenSupport && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onOpenSupport();
          }}
          className="fixed top-4 right-4 z-[60] px-2.5 py-1 rounded-full bg-slate-900/55 hover:bg-slate-800/75 backdrop-blur-md border border-stone-600/45 text-[11px] font-medium text-stone-300 hover:text-teal-200 transition cursor-pointer whitespace-nowrap"
        >
          Support
        </button>
      )}
      <div id="touch-glow-cursor" ref={cursorRef} className="touch-glow-cursor" />

      <div
        id="arrival-tease-bot"
        aria-hidden="true"
        className={`arrival-tease-bot ${teaseRunning ? 'arrival-tease-running' : ''}`}
      >
        <svg
          className="w-14 h-14 text-teal-300 drop-shadow-[0_0_18px_rgba(94,234,212,0.85)]"
          viewBox="0 0 36 36"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
        >
          <g className="stroke-none">
            <circle cx="5.2" cy="27.2" r="2.1" className="fill-slate-400/50 arrival-dirt-puff-1" />
            <circle cx="2.6" cy="25.5" r="1.5" className="fill-teal-200/40 arrival-dirt-puff-2" />
            <circle cx="7.4" cy="28.2" r="1.2" className="fill-slate-300/45 arrival-dirt-puff-3" />
          </g>
          <g transform="translate(6, 2)">
            <line x1="14" y1="5" x2="15" y2="1.5" className="stroke-teal-300" strokeLinecap="round" />
            <circle cx="15" cy="1.2" r="1.5" className="fill-teal-200" />
            <rect x="4.5" y="8" width="2" height="4" rx="1" className="fill-teal-400/70 stroke-teal-200" />
            <rect x="21.5" y="8" width="2" height="4" rx="1" className="fill-teal-400/70 stroke-teal-200" />
            <rect x="6.5" y="5" width="15" height="10" rx="4.5" className="fill-slate-950 stroke-teal-300" />
            <circle cx="11.5" cy="9.5" r="1.5" className="fill-teal-100" />
            <circle cx="17.5" cy="9.5" r="1.5" className="fill-teal-100" />
            <path d="M12.5 12.6c1.2 1.2 3 1.2 4.2 0" strokeLinecap="round" className="stroke-teal-200" />
            <rect x="8.5" y="16" width="11" height="8.5" rx="3.5" className="fill-slate-950/95 stroke-teal-300" />
            <circle cx="14" cy="20.2" r="2" className="fill-teal-300" />
            <path d="M8.5 18L4.5 20.5" strokeLinecap="round" className="stroke-teal-200" />
            <path d="M19.5 18L24 16" strokeLinecap="round" className="stroke-teal-200" />
            <circle cx="10.5" cy="27.2" r="2.3" className="fill-slate-900 stroke-teal-200" strokeWidth="1.6" />
            <circle cx="17.5" cy="27.2" r="2.3" className="fill-slate-900 stroke-teal-200" strokeWidth="1.6" />
          </g>
        </svg>
      </div>

      <div className="relative z-50 flex items-center justify-center w-48 h-48 mb-6 pointer-events-none">
        <div className="absolute inset-0 rounded-full border-2 border-teal-400/60 breathe-ring shadow-[0_0_90px_rgba(20,184,166,0.7)]" />
        <div className="absolute inset-4 rounded-full border border-teal-300/70 breathe-ring-inner shadow-[0_0_60px_rgba(94,234,212,0.6)]" />
        <div className="w-28 h-28 rounded-full bg-teal-500/30 border-2 border-teal-400/90 flex items-center justify-center shadow-[0_0_70px_rgba(20,184,166,0.85)] z-10">
          <span className="text-teal-100 text-xs font-bold tracking-widest uppercase drop-shadow-[0_0_10px_rgba(94,234,212,0.8)]">
            Pause
          </span>
        </div>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-slate-100 mb-1.5 drop-shadow-[0_0_20px_rgba(94,234,212,0.3)] pointer-events-none">
        Steady
      </h1>
      <p className="text-sm text-teal-300/90 mb-5 pointer-events-none">Take one slow breath.</p>

      <div className="flex flex-col items-center gap-3 z-20">
        <span className="text-xs text-slate-300 px-4 py-2 rounded-full border border-teal-500/40 bg-slate-900/90 shadow-[0_0_20px_rgba(20,184,166,0.22)] pointer-events-none">
          Drag anywhere to begin
        </span>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            beginCalmDismiss();
          }}
          className="text-[11px] text-slate-400/85 hover:text-teal-200 px-3 py-1 transition cursor-pointer"
        >
          or enter
        </button>
      </div>
    </div>
  );
}
