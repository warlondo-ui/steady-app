import React, { useEffect } from 'react';
import { X, ShieldAlert, HeartHandshake } from 'lucide-react';

interface SupportDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SupportDrawer({ isOpen, onClose }: SupportDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-drawer-title"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#0c131d]/95 border-t sm:border border-stone-500/35 shadow-[0_-12px_48px_rgba(3,7,14,0.8)] p-5 sm:p-6 space-y-4 text-left">
        {/* Subtle drag handle affordance on mobile */}
        <div className="w-10 h-1 rounded-full bg-stone-600/60 mx-auto sm:hidden -mt-1 mb-2" />

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2
              id="support-drawer-title"
              className="text-lg font-semibold text-stone-100 tracking-tight"
            >
              Support &amp; Safety
            </h2>
            <p className="text-xs text-stone-400">
              Real human help is always available—day or night.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support drawer"
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-1 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-100 hover:bg-stone-800/70 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Plain-language disclaimer */}
        <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-stone-700/50 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-200">
            <HeartHandshake className="w-4 h-4 text-teal-300/85 shrink-0" />
            <span>About Steady</span>
          </div>
          <p className="text-xs text-stone-300/90 leading-relaxed">
            Steady is a self-help grounding and mindfulness companion—not a doctor, licensed therapist,
            or medical treatment. It cannot diagnose, treat, or cure addiction or substance use
            disorders.
          </p>
        </div>

        {/* Withdrawal safety note */}
        <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/25 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-200/95">
            <ShieldAlert className="w-4 h-4 text-amber-300/85 shrink-0" />
            <span>Withdrawal Safety Note</span>
          </div>
          <p className="text-xs text-amber-100/85 leading-relaxed">
            Alcohol withdrawal can be medically serious. Please consult a healthcare professional
            before making sudden changes to heavy drinking.
          </p>
        </div>

        {/* Crisis & support numbers — STRICTLY PLAIN TEXT ONLY (no tel: links) */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-stone-300 px-0.5">
            Crisis &amp; Support Resources
          </div>

          <div className="divide-y divide-stone-800/80 rounded-2xl bg-slate-900/65 border border-stone-700/50 overflow-hidden select-text">
            <div className="p-3.5 space-y-0.5">
              <div className="text-xs font-semibold text-stone-100">
                988 Suicide &amp; Crisis Lifeline
              </div>
              <p className="text-sm font-mono font-semibold text-teal-200 tabular-nums">
                Call or text 988
              </p>
              <p className="text-[11px] text-stone-400">24/7, free, confidential</p>
            </div>

            <div className="p-3.5 space-y-0.5">
              <div className="text-xs font-semibold text-stone-100">
                SAMHSA’s National Helpline
              </div>
              <p className="text-sm font-mono font-semibold text-teal-200 tabular-nums">
                1-800-662-4357
              </p>
              <p className="text-[11px] text-stone-400">24/7, free, confidential</p>
            </div>

            <div className="p-3.5 space-y-0.5">
              <div className="text-xs font-semibold text-stone-100">Emergency</div>
              <p className="text-sm font-mono font-semibold text-amber-200 tabular-nums">911</p>
              <p className="text-[11px] text-stone-400">
                For severe physical withdrawal symptoms or medical emergencies
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 px-4 rounded-full bg-teal-400/90 hover:bg-teal-300 text-slate-950 font-semibold text-sm transition cursor-pointer shadow-sm"
        >
          Close
        </button>
      </div>
    </div>
  );
}
