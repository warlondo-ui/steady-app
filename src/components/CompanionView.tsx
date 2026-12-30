import React, { useEffect, useRef } from 'react';
import { MoonStar } from 'lucide-react';
import {
  BreathPhase,
  CompanionButtonOption,
  CompanionMessage,
  GroundingTechnique,
} from '../data/steadyData';

interface CompanionViewProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  messages: CompanionMessage[];
  isTyping: boolean;
  streamingMessageId: string | null;
  choices: CompanionButtonOption[];
  isShowingStartChoices: boolean;
  activeGroundingTechnique: GroundingTechnique | null;
  groundingStepIdx: number;
  inlineBreathActive: boolean;
  inlineBreathPhase: BreathPhase;
  inlineBreathCount: number;
  onSelectChoice: (option: CompanionButtonOption) => void;
  onAdvanceGrounding: () => void;
  onSwapGrounding: () => void;
  onStopInlineBreath: () => void;
  onShowStartChoices: () => void;
  onEnterQuietMode: () => void;
  onResetChat: () => void;
}

function getButtonToneClasses(tone: CompanionButtonOption['tone']): string {
  switch (tone) {
    case 'urgent':
      return 'bg-rose-950/55 border-rose-500/40 text-rose-200 hover:bg-rose-900/55 hover:border-rose-400/60';
    case 'primary':
      return 'bg-teal-400 border-teal-300 text-slate-950 font-semibold hover:bg-teal-300 shadow-sm';
    case 'calm':
      return 'bg-teal-950/50 border-teal-500/35 text-teal-200 hover:bg-teal-900/50 hover:border-teal-400/60';
    default:
      return 'bg-slate-900/95 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-teal-500/45';
  }
}

export function CompanionView({
  stageRef,
  messages,
  isTyping,
  streamingMessageId,
  choices,
  isShowingStartChoices,
  activeGroundingTechnique,
  groundingStepIdx,
  inlineBreathActive,
  inlineBreathPhase,
  inlineBreathCount,
  onSelectChoice,
  onAdvanceGrounding,
  onSwapGrounding,
  onStopInlineBreath,
  onShowStartChoices,
  onEnterQuietMode,
  onResetChat,
}: CompanionViewProps) {
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isBusy = isTyping || streamingMessageId !== null;
  const lastMsgText = messages.length > 0 ? messages[messages.length - 1].text : '';

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length, lastMsgText, isTyping, activeGroundingTechnique, groundingStepIdx, inlineBreathActive]);

  const activeGroundingStep =
    activeGroundingTechnique && groundingStepIdx < activeGroundingTechnique.steps.length
      ? activeGroundingTechnique.steps[groundingStepIdx]
      : null;

  const breathLabel =
    inlineBreathPhase === 'inhale'
      ? 'Breathe In'
      : inlineBreathPhase === 'hold'
        ? 'Hold Steady'
        : 'Breathe Out';

  const breathPillAccent =
    inlineBreathPhase === 'inhale'
      ? 'border-teal-300/80 bg-teal-500/20 text-teal-100'
      : inlineBreathPhase === 'hold'
        ? 'border-cyan-300/85 bg-cyan-500/20 text-cyan-100'
        : 'border-teal-500/40 bg-slate-900/90 text-teal-200';

  return (
    <section id="view-companion" className="flex-1 flex flex-col space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-100">Sit With Me</h2>
          <p className="text-xs text-slate-400">Private &amp; tap-only. No judgment, just someone in your corner.</p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onEnterQuietMode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-teal-950/60 hover:bg-teal-900/60 border border-teal-500/35 text-[11px] font-medium text-teal-200 transition cursor-pointer whitespace-nowrap"
          >
            <MoonStar className="w-3.5 h-3.5" />
            <span>Outside view</span>
          </button>
          <button
            type="button"
            onClick={onResetChat}
            className="text-xs text-slate-400 hover:text-teal-300 transition cursor-pointer whitespace-nowrap"
          >
            Fresh start
          </button>
        </div>
      </div>

      <div
        id="companion-bot-stage"
        ref={stageRef}
        className="relative h-20 rounded-2xl bg-gradient-to-b from-slate-900/70 to-slate-950/75 backdrop-blur-sm border border-teal-500/20 flex items-center justify-center px-3 overflow-visible shadow-[inset_0_0_24px_rgba(20,184,166,0.08)]"
      />

      {inlineBreathActive && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border transition-colors duration-700 ${breathPillAccent}`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full bg-teal-300 transition-transform duration-1000 ${
                inlineBreathPhase === 'exhale' ? 'scale-75 opacity-60' : 'scale-125 opacity-100'
              }`}
            />
            <span className="text-xs font-bold tracking-wide">{breathLabel}</span>
            <span className="text-xs font-mono font-bold opacity-90">{inlineBreathCount}s</span>
          </div>
          <button
            type="button"
            onClick={onStopInlineBreath}
            className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-950/60 border border-slate-700/80 text-slate-200 hover:text-white transition cursor-pointer"
          >
            Pause breath
          </button>
        </div>
      )}

      <div
        id="companion-messages"
        ref={messagesContainerRef}
        className="flex-1 min-h-[210px] max-h-[300px] overflow-y-auto space-y-2.5 p-3 rounded-2xl bg-slate-900/65 backdrop-blur-sm border border-slate-800/90"
      >
        {messages.map((msg) => (
          <div key={msg.id} className={msg.sender === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div
              className={
                msg.sender === 'user'
                  ? 'max-w-[85%] px-3.5 py-2 rounded-2xl bg-teal-500 text-slate-950 font-medium text-xs leading-relaxed shadow-sm'
                  : 'max-w-[85%] px-3.5 py-2 rounded-2xl bg-slate-800 border border-slate-700/80 text-slate-100 font-normal text-xs leading-relaxed shadow-sm whitespace-pre-line'
              }
            >
              {msg.text}
              {msg.id === streamingMessageId && (
                <span className="inline-block w-1.5 h-3 ml-0.5 bg-teal-300/85 align-middle animate-pulse rounded-[1px]" />
              )}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2.5 rounded-2xl bg-slate-800 border border-slate-700/80 text-slate-400 text-xs flex items-center gap-1.5">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
      </div>

      {/* Tap-only dynamic branching response area */}
      <div className="space-y-2 pt-0.5">
        {activeGroundingTechnique && activeGroundingStep ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] uppercase tracking-wider text-teal-400 font-semibold truncate">
                {activeGroundingTechnique.title} &bull; Step {groundingStepIdx + 1} of{' '}
                {activeGroundingTechnique.steps.length}
              </span>
              <span className="text-[11px] text-slate-400 shrink-0">No rush</span>
            </div>
            <button
              type="button"
              disabled={isBusy}
              onClick={onAdvanceGrounding}
              className="w-full py-3 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 disabled:opacity-45 text-slate-950 font-bold text-xs transition cursor-pointer shadow-sm"
            >
              {activeGroundingStep.doneLabel}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={onSwapGrounding}
                className="text-left px-3 py-2 rounded-xl border text-xs leading-snug transition active:scale-[0.98] disabled:opacity-45 cursor-pointer bg-teal-950/45 border-teal-500/30 text-teal-200 hover:bg-teal-900/50 hover:border-teal-400/55"
              >
                Try another grounding
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onSelectChoice({ id: 'breathe_inline', label: 'Breathe with me (4-4-4)', tone: 'default' })}
                className="text-left px-3 py-2 rounded-xl border text-xs leading-snug transition active:scale-[0.98] disabled:opacity-45 cursor-pointer bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-teal-500/45"
              >
                Breathe with me
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onSelectChoice({ id: 'stay_quiet', label: 'Just sit quietly with me', tone: 'calm' })}
                className="text-left px-3 py-2 rounded-xl border text-xs leading-snug transition active:scale-[0.98] disabled:opacity-45 cursor-pointer bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-teal-500/45"
              >
                Just sit quietly
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onShowStartChoices}
                className="text-left px-3 py-2 rounded-xl border text-xs leading-snug transition active:scale-[0.98] disabled:opacity-45 cursor-pointer bg-slate-900/90 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:border-teal-500/45"
              >
                Try something else
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                {isShowingStartChoices ? 'What’s loudest right now?' : 'Next move'}
              </span>
              {!isShowingStartChoices && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onShowStartChoices}
                  className="text-[11px] text-slate-400 hover:text-teal-300 disabled:opacity-45 transition cursor-pointer"
                >
                  All topics
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {choices.map((option) => (
                <button
                  key={`${option.id}-${option.label}`}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectChoice(option)}
                  className={`text-left px-3.5 py-2.5 rounded-xl border text-xs leading-snug transition active:scale-[0.98] disabled:opacity-45 cursor-pointer ${getButtonToneClasses(
                    option.tone,
                  )}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
