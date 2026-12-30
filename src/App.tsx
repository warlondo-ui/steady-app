import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrivalOverlay } from './components/ArrivalOverlay';
import { SteadyBot, CompanionBotSignal } from './components/SteadyBot';
import { CompanionView } from './components/CompanionView';
import { AnchorView } from './components/AnchorView';
import { NightDesertBackdrop } from './components/NightDesertBackdrop';
import { SupportDrawer } from './components/SupportDrawer';
import {
  BreathPhase,
  CircuitSubView,
  COMPANION_NEXT_MOVES,
  COMPANION_OPENING,
  COMPANION_REPLIES_BY_PROMPT,
  COMPANION_START_CHOICES,
  CompanionButtonOption,
  CompanionMessage,
  CompanionPromptId,
  CompanionTopicId,
  DRINKING_LANE_CHOICES,
  DRINKING_LANE_CONTENT,
  DrinkingLaneKey,
  GROUNDING_TECHNIQUES,
  GroundingTechnique,
  HistoryItem,
  HOLD_DISTRACTIONS,
  MainView,
  OpenSession,
  REALITY_CHECKS,
  STORAGE_KEYS,
  STRAIGHT_TALK_BY_CONTEXT,
  STRAIGHT_TALK_GENERAL,
  TRIGGER_ACTIONS,
  TriggerKey,
} from './data/steadyData';

const HOLD_TOTAL_MS = 15 * 60 * 1000;

function readInitialAnchor(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.ANCHOR_TEXT) || '';
  } catch {
    return '';
  }
}

function readInitialWins(): number {
  try {
    return parseInt(localStorage.getItem(STORAGE_KEYS.WIN_COUNT) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

function readInitialHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]';
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readOpenSession(): OpenSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.OPEN_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.type === '15min_pact' && typeof parsed.targetTime === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function readInitialHoldRemainingMs(): number {
  const session = readOpenSession();
  if (!session) return HOLD_TOTAL_MS;
  return Math.max(0, session.targetTime - Date.now());
}

export default function App() {
  const [showArrival, setShowArrival] = useState(true);
  const [showSupportDrawer, setShowSupportDrawer] = useState(false);
  const [mainView, setMainView] = useState<MainView>('circuit');
  const [circuitSubView, setCircuitSubView] = useState<CircuitSubView>('status-gate');

  const [anchorText, setAnchorText] = useState<string>(readInitialAnchor);
  const [winCount, setWinCount] = useState<number>(readInitialWins);
  const [history, setHistory] = useState<HistoryItem[]>(readInitialHistory);
  const [openSession, setOpenSession] = useState<OpenSession | null>(readOpenSession);

  // Sober flow state
  const [soberStep, setSoberStep] = useState<1 | 2 | 3>(1);
  const [triggerKey, setTriggerKey] = useState<TriggerKey>('fuckits');
  const [realityIdx, setRealityIdx] = useState(0);

  // 60s Breath Timer state
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathSeconds, setBreathSeconds] = useState(60);

  // 15-Minute Hold state
  const [holdDistractionIdx, setHoldDistractionIdx] = useState(0);
  const [holdRemainingMs, setHoldRemainingMs] = useState<number>(readInitialHoldRemainingMs);
  const [holdCompletedNotified, setHoldCompletedNotified] = useState(false);

  // Drinking / "I've had a few" multi-lane check-in state
  const [drinkingStep, setDrinkingStep] = useState<1 | 2>(1);
  const [drinkingLane, setDrinkingLane] = useState<DrinkingLaneKey>('stop_here');
  const [drinkingTakeIdx, setDrinkingTakeIdx] = useState(0);
  const [drinkingChecks, setDrinkingChecks] = useState<[boolean, boolean, boolean]>([false, false, false]);

  // Win celebration & Standby copy
  const [winCopy, setWinCopy] = useState({
    title: 'Win Logged Successfully',
    sub: 'Stopping the cycle right here takes immense courage. Your future self thanks you for protecting tomorrow.',
  });
  const [standbyCopy, setStandbyCopy] = useState({
    title: 'OK, I’ll check back on you soon.',
    body: 'No pressure and no lecture. Keep some water nearby, take it easy, and tap back in whenever you’re ready.',
  });

  // Companion tap-only branching state
  const [companionMessages, setCompanionMessages] = useState<CompanionMessage[]>([]);
  const [isCompanionTyping, setIsCompanionTyping] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [companionBranchId, setCompanionBranchId] = useState<CompanionPromptId | null>(null);
  const [activeGroundingId, setActiveGroundingId] = useState<GroundingTechnique['id'] | null>(null);
  const [groundingStepIdx, setGroundingStepIdx] = useState<number>(0);
  const [inlineBreathActive, setInlineBreathActive] = useState(false);
  const [inlineBreathElapsed, setInlineBreathElapsed] = useState(0);
  const [isQuietMode, setIsQuietMode] = useState(false);
  const [botFlyInNonce, setBotFlyInNonce] = useState(0);
  const [isBotFlyingOutToDesert, setIsBotFlyingOutToDesert] = useState(false);
  const [companionSignal, setCompanionSignal] = useState<CompanionBotSignal | null>(null);
  const [companionResetNonce, setCompanionResetNonce] = useState(0);
  const replyIndexByPromptRef = useRef<Record<string, number>>({});
  const groundingDeckRef = useRef<GroundingTechnique['id'][]>([]);
  const lastGroundingIdRef = useRef<GroundingTechnique['id'] | null>(null);
  const companionTopicRef = useRef<CompanionTopicId | null>(null);
  const contextStraightTalkDecksRef = useRef<Partial<Record<CompanionTopicId, string[]>>>({});
  const generalStraightTalkDeckRef = useRef<string[]>([]);
  const lastStraightTalkRef = useRef<string>('');
  const contextTalkDrawsRef = useRef<number>(0);
  const companionThinkTimerRef = useRef<number | null>(null);
  const companionStreamTimerRef = useRef<number | null>(null);
  const companionResetTimerRef = useRef<number | null>(null);
  const desertEnterTimerRef = useRef<number | null>(null);
  const companionInitRef = useRef(false);

  // Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Refs for SteadyBot positioning
  const shellRef = useRef<HTMLDivElement | null>(null);
  const breathCircleRef = useRef<HTMLDivElement | null>(null);
  const companionStageRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const cancelCompanionStream = useCallback(() => {
    if (companionThinkTimerRef.current) {
      window.clearTimeout(companionThinkTimerRef.current);
      companionThinkTimerRef.current = null;
    }
    if (companionStreamTimerRef.current) {
      window.clearTimeout(companionStreamTimerRef.current);
      companionStreamTimerRef.current = null;
    }
    if (companionResetTimerRef.current) {
      window.clearTimeout(companionResetTimerRef.current);
      companionResetTimerRef.current = null;
    }
    setIsCompanionTyping(false);
    setStreamingMessageId(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (companionThinkTimerRef.current) window.clearTimeout(companionThinkTimerRef.current);
      if (companionStreamTimerRef.current) window.clearTimeout(companionStreamTimerRef.current);
      if (companionResetTimerRef.current) window.clearTimeout(companionResetTimerRef.current);
      if (desertEnterTimerRef.current) window.clearTimeout(desertEnterTimerRef.current);
    };
  }, []);

  const appendCompanionMessage = useCallback((sender: 'user' | 'assistant', text: string) => {
    setCompanionMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender,
        text,
      },
    ]);
  }, []);

  const streamCompanionReply = useCallback(
    (fullText: string, options?: { thinkMs?: number; onDone?: () => void }) => {
      cancelCompanionStream();
      const thinkDelay = options?.thinkMs ?? 1100 + Math.random() * 380;
      setIsCompanionTyping(true);

      companionThinkTimerRef.current = window.setTimeout(() => {
        companionThinkTimerRef.current = null;
        setIsCompanionTyping(false);

        const msgId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const tokens = fullText.match(/\S+\s*/g) || [fullText];
        let tokenIdx = 0;

        setStreamingMessageId(msgId);
        setCompanionMessages((prev) => [...prev, { id: msgId, sender: 'assistant', text: '' }]);

        const revealNextWord = () => {
          tokenIdx += 1;
          const partial = tokens.slice(0, tokenIdx).join('');
          setCompanionMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, text: partial } : m)),
          );

          if (tokenIdx >= tokens.length) {
            companionStreamTimerRef.current = null;
            setStreamingMessageId(null);
            options?.onDone?.();
            return;
          }

          const lastToken = tokens[tokenIdx - 1];
          const isPausePunctuation = /[.!?—\n]\s*$/.test(lastToken);
          const nextDelay = isPausePunctuation ? 115 : 36 + Math.random() * 18;
          companionStreamTimerRef.current = window.setTimeout(revealNextWord, nextDelay);
        };

        companionStreamTimerRef.current = window.setTimeout(revealNextWord, 30);
      }, thinkDelay);
    },
    [cancelCompanionStream],
  );

  const initCompanionIfNeeded = useCallback(() => {
    if (companionInitRef.current) return;
    companionInitRef.current = true;
    streamCompanionReply(COMPANION_OPENING[0], {
      thinkMs: 520,
      onDone: () => {
        streamCompanionReply(COMPANION_OPENING[1], { thinkMs: 650 });
      },
    });
  }, [streamCompanionReply]);

  const stopBreathTimer = useCallback(() => {
    setBreathRunning(false);
    setBreathSeconds(60);
  }, []);

  // 60-second breathing countdown loop
  useEffect(() => {
    if (!breathRunning) return;
    const interval = window.setInterval(() => {
      setBreathSeconds((prev) => {
        if (prev <= 1) {
          setBreathRunning(false);
          setSoberStep(3);
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [breathRunning]);

  // Inline 4-4-4 breathing loop inside Sit With Me
  useEffect(() => {
    if (!inlineBreathActive) return;
    const interval = window.setInterval(() => {
      setInlineBreathElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [inlineBreathActive]);

  // 15-minute hold countdown loop
  const isActivePact = !!(openSession && openSession.targetTime > Date.now());
  useEffect(() => {
    if (!openSession) return;

    const tick = () => {
      const remaining = Math.max(0, openSession.targetTime - Date.now());
      setHoldRemainingMs(remaining);
      if (remaining <= 0 && !holdCompletedNotified) {
        setHoldCompletedNotified(true);
        showToast('15 minutes complete! You held the line.');
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [openSession, holdCompletedNotified, showToast]);

  const switchMainView = useCallback(
    (view: MainView) => {
      setIsQuietMode(false);
      if (view !== 'circuit') {
        stopBreathTimer();
      }
      if (view !== 'companion') {
        setInlineBreathActive(false);
        setInlineBreathElapsed(0);
      }
      setMainView(view);
      if (view === 'companion') {
        initCompanionIfNeeded();
      }
    },
    [initCompanionIfNeeded, stopBreathTimer],
  );

  const resetToFirstQuestion = useCallback(() => {
    setIsQuietMode(false);
    stopBreathTimer();
    setCircuitSubView('status-gate');
    setMainView('circuit');
    setOpenSession(readOpenSession());
  }, [stopBreathTimer]);

  const incrementWinCount = useCallback(() => {
    setWinCount((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(STORAGE_KEYS.WIN_COUNT, String(next));
      } catch {}
      return next;
    });
  }, []);

  const recordHistoryItem = useCallback((text: string) => {
    const entry: HistoryItem = {
      text,
      date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 15);
      try {
        localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const clearOpenSession = useCallback(() => {
    setOpenSession(null);
    setHoldCompletedNotified(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.OPEN_SESSION);
    } catch {}
  }, []);

  const showWinCelebration = useCallback((title: string, sub: string) => {
    setWinCopy({ title, sub });
    setCircuitSubView('win-celebration');
    setMainView('circuit');
  }, []);

  const handleSelectDrinkingStatus = (status: 'sober' | 'drinking' | 'keeping_going' | 'aftermath') => {
    if (status === 'sober') {
      setSoberStep(1);
      setCircuitSubView('sober-flow');
    } else if (status === 'drinking') {
      setDrinkingStep(1);
      setDrinkingLane('stop_here');
      setDrinkingTakeIdx(0);
      setDrinkingChecks([false, false, false]);
      setCircuitSubView('drinking-flow');
    } else if (status === 'keeping_going') {
      setDrinkingStep(2);
      setDrinkingLane('still_going');
      setDrinkingTakeIdx(0);
      setDrinkingChecks([false, false, false]);
      setCircuitSubView('drinking-flow');
      try {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_DRINKING, 'true');
      } catch {}
      showToast('No lecture. Keeping safe-pace support ready right here.');
    } else if (status === 'aftermath') {
      setCircuitSubView('aftermath-flow');
    }
  };

  const handleSelectDrinkingLane = (lane: DrinkingLaneKey) => {
    setDrinkingLane(lane);
    setDrinkingTakeIdx(0);
    setDrinkingChecks([false, false, false]);
    setDrinkingStep(2);
  };

  const handleCycleDrinkingTake = () => {
    const laneContent = DRINKING_LANE_CONTENT[drinkingLane] || DRINKING_LANE_CONTENT.stop_here;
    setDrinkingTakeIdx((prev) => (prev + 1) % laneContent.takes.length);
  };

  const handleSitWithMeFromDrinking = () => {
    const laneContent = DRINKING_LANE_CONTENT[drinkingLane] || DRINKING_LANE_CONTENT.stop_here;
    switchMainView('companion');
    appendCompanionMessage('assistant', laneContent.companionOpener);
  };

  const handleSelectTrigger = (key: TriggerKey) => {
    setTriggerKey(key);
    setRealityIdx(0);
    setSoberStep(2);
  };

  const handleCycleRealityCheck = () => {
    const checks = REALITY_CHECKS[triggerKey] || REALITY_CHECKS.fuckits;
    setRealityIdx((prev) => (prev + 1) % checks.length);
  };

  const handleSkipToStep3 = () => {
    stopBreathTimer();
    setSoberStep(3);
  };

  const handleStart15MinPact = () => {
    stopBreathTimer();
    const session: OpenSession = {
      type: '15min_pact',
      targetTime: Date.now() + HOLD_TOTAL_MS,
      startedAt: Date.now(),
    };
    try {
      localStorage.setItem(STORAGE_KEYS.OPEN_SESSION, JSON.stringify(session));
    } catch {}
    setOpenSession(session);
    setHoldRemainingMs(HOLD_TOTAL_MS);
    setHoldCompletedNotified(false);
    setHoldDistractionIdx(Math.floor(Math.random() * HOLD_DISTRACTIONS.length));
    setCircuitSubView('15min-hold');
  };

  const handleComplete15MinHoldWin = () => {
    clearOpenSession();
    incrementWinCount();
    recordHistoryItem('Held steady through 15-minute craving hold.');
    showWinCelebration(
      '15-Minute Hold Victory!',
      'You rode out the wave and refused to give in. Every minute you hold out rewires your brain.',
    );
  };

  const handleTalkDuring15MinHold = () => {
    switchMainView('companion');
    appendCompanionMessage(
      'assistant',
      'I’m right here with you while your 15-minute hold runs. You don’t have to fight this in silence—what’s loudest in your head right now?',
    );
  };

  const handleCompleteSoberWin = () => {
    stopBreathTimer();
    clearOpenSession();
    incrementWinCount();
    recordHistoryItem('Held steady through craving wave.');
    showWinCelebration(
      'Win Logged • Protected Your Evening',
      'You rode out the craving wave. That is a massive victory for your nervous system.',
    );
  };

  const handleLogStoppedSpiral = () => {
    const laneContent = DRINKING_LANE_CONTENT[drinkingLane] || DRINKING_LANE_CONTENT.stop_here;
    clearOpenSession();
    try {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_DRINKING);
    } catch {}
    incrementWinCount();
    recordHistoryItem(`Paused & protected the night (${laneContent.winTitle.toLowerCase()}).`);
    showWinCelebration(laneContent.winTitle, laneContent.winSub);
  };

  const handleMarkKeepingGoing = () => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_DRINKING, 'true');
    } catch {}
    setStandbyCopy({
      title: 'Safe Mode Standing By',
      body: 'No lecture. Keep water nearby, stay off angry texts, and tap back in whenever you want to stop.',
    });
    setCircuitSubView('standby-flow');
  };

  const handleResolveOpenSession = (action: 'held' | 'slipped' | 'still_going') => {
    clearOpenSession();
    if (action === 'held') {
      handleComplete15MinHoldWin();
    } else if (action === 'slipped') {
      switchMainView('companion');
      appendCompanionMessage(
        'assistant',
        'I see you slipped. No shame, no lecture—we pick up right here. What happened?',
      );
    } else if (action === 'still_going') {
      handleSelectDrinkingStatus('keeping_going');
    }
  };

  const handleSaveAnchor = (val: string) => {
    setAnchorText(val);
    try {
      localStorage.setItem(STORAGE_KEYS.ANCHOR_TEXT, val);
    } catch {}
    showToast('Anchor saved privately.');
  };

  const shuffleStrings = (items: string[], avoidFirst?: string): string[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (avoidFirst && arr.length > 1 && arr[0] === avoidFirst) {
      const swapIdx = 1 + Math.floor(Math.random() * (arr.length - 1));
      [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
    }
    return arr;
  };

  const drawNextStraightTalk = (): string => {
    const topic = companionTopicRef.current;

    const pullFromTopic = (t: CompanionTopicId): string | null => {
      const source = STRAIGHT_TALK_BY_CONTEXT[t];
      if (!source || source.length === 0) return null;
      let deck = contextStraightTalkDecksRef.current[t];
      if (!deck) {
        deck = shuffleStrings(source, lastStraightTalkRef.current);
        contextStraightTalkDecksRef.current[t] = deck;
      }
      if (deck.length === 0) return null;
      return deck.shift() || null;
    };

    const pullFromGeneral = (): string => {
      if (generalStraightTalkDeckRef.current.length === 0) {
        generalStraightTalkDeckRef.current = shuffleStrings(
          STRAIGHT_TALK_GENERAL,
          lastStraightTalkRef.current,
        );
      }
      return generalStraightTalkDeckRef.current.shift() || STRAIGHT_TALK_GENERAL[0];
    };

    let chosen: string | null = null;
    if (topic) {
      // First 2 taps directly match the feeling/topic they selected,
      // then blend smoothly with the broader peer-wisdom & straight-talk deck.
      const shouldPreferTopic = contextTalkDrawsRef.current < 2 || contextTalkDrawsRef.current % 2 === 0;
      if (shouldPreferTopic) {
        chosen = pullFromTopic(topic);
      }
      contextTalkDrawsRef.current += 1;
    }

    if (!chosen) {
      chosen = pullFromGeneral();
    }

    lastStraightTalkRef.current = chosen;
    return chosen;
  };

  const pickNextPromptReply = (promptId: CompanionPromptId): string => {
    if (promptId === 'straight_talk') {
      return drawNextStraightTalk();
    }
    const pool = COMPANION_REPLIES_BY_PROMPT[promptId];
    if (!pool || pool.length === 0) {
      return 'I’m right here with you. Take a slow breath and tap whatever feels closest next.';
    }
    const currentIdx = replyIndexByPromptRef.current[promptId] ?? 0;
    const chosen = pool[currentIdx % pool.length];
    replyIndexByPromptRef.current[promptId] = (currentIdx + 1) % pool.length;
    return chosen;
  };

  const handleCompleteCompanionWin = () => {
    setInlineBreathActive(false);
    setInlineBreathElapsed(0);
    clearOpenSession();
    incrementWinCount();
    recordHistoryItem('Sat through a hard wave in Sit With Me.');
    showWinCelebration(
      'Steady Pause Victory!',
      'You stayed present through the wave instead of letting it take the wheel. That takes real strength.',
    );
  };

  const pickNextGroundingTechnique = useCallback(
    (excludeId?: GroundingTechnique['id'] | null): GroundingTechnique => {
      const avoidId = excludeId ?? lastGroundingIdRef.current;

      if (groundingDeckRef.current.length === 0) {
        const shuffled = GROUNDING_TECHNIQUES.map((t) => t.id);
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        if (avoidId && shuffled.length > 1 && shuffled[0] === avoidId) {
          const swapIdx = 1 + Math.floor(Math.random() * (shuffled.length - 1));
          [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
        }
        groundingDeckRef.current = shuffled;
      } else if (avoidId && groundingDeckRef.current[0] === avoidId && groundingDeckRef.current.length > 1) {
        const first = groundingDeckRef.current.shift()!;
        groundingDeckRef.current.push(first);
      }

      const nextId = groundingDeckRef.current.shift()!;
      lastGroundingIdRef.current = nextId;
      return GROUNDING_TECHNIQUES.find((t) => t.id === nextId) || GROUNDING_TECHNIQUES[0];
    },
    [],
  );

  const launchRandomGrounding = useCallback(
    (isSwap: boolean) => {
      const technique = pickNextGroundingTechnique(activeGroundingId);
      setInlineBreathActive(false);
      setInlineBreathElapsed(0);
      const introLine = isSwap
        ? `Switching it up — ${technique.title}.\n${technique.steps[0].prompt}`
        : `${technique.intro}\n\n${technique.steps[0].prompt}`;

      streamCompanionReply(introLine, {
        thinkMs: isSwap ? 850 : 1050,
        onDone: () => {
          setActiveGroundingId(technique.id);
          setGroundingStepIdx(0);
        },
      });
    },
    [activeGroundingId, pickNextGroundingTechnique, streamCompanionReply],
  );

  const handleSelectCompanionChoice = (option: CompanionButtonOption) => {
    if (option.id === 'show_start_choices') {
      cancelCompanionStream();
      setActiveGroundingId(null);
      setGroundingStepIdx(0);
      setCompanionBranchId(null);
      return;
    }

    if (option.id === 'start_15min_hold') {
      cancelCompanionStream();
      setInlineBreathActive(false);
      setInlineBreathElapsed(0);
      setMainView('circuit');
      handleStart15MinPact();
      return;
    }

    if (option.id === 'log_pause_win') {
      cancelCompanionStream();
      handleCompleteCompanionWin();
      return;
    }

    if (option.id === 'go_home') {
      cancelCompanionStream();
      setInlineBreathActive(false);
      setInlineBreathElapsed(0);
      resetToFirstQuestion();
      return;
    }

    if (option.id === 'stay_quiet' && option.label === 'Back to outside view') {
      cancelCompanionStream();
      setInlineBreathActive(false);
      setInlineBreathElapsed(0);
      setIsQuietMode(true);
      return;
    }

    appendCompanionMessage('user', option.label);
    setCompanionSignal({ id: Date.now(), userText: option.label });
    setActiveGroundingId(null);
    setGroundingStepIdx(0);

    if (
      option.id === 'heart_racing' ||
      option.id === 'fuck_it' ||
      option.id === 'feel_alone' ||
      option.id === 'heavy_shame' ||
      option.id === 'angry_loud'
    ) {
      companionTopicRef.current = option.id;
      contextTalkDrawsRef.current = 0;
    }

    if (option.id === 'breathe_inline') {
      setInlineBreathElapsed(0);
      setInlineBreathActive(true);
      streamCompanionReply(
        'Follow the pace right above with me—4 seconds in, 4 seconds hold, 4 seconds out. Stay for as many rounds as you want.',
        {
          thinkMs: 900,
          onDone: () => setCompanionBranchId('still_here'),
        },
      );
      return;
    }

    if (option.id === 'ground_random') {
      launchRandomGrounding(false);
      return;
    }

    if (option.id === 'stay_quiet') {
      companionTopicRef.current = 'stay_quiet';
      contextTalkDrawsRef.current = 0;
      cancelCompanionStream();
      setInlineBreathActive(false);
      setInlineBreathElapsed(0);
      appendCompanionMessage('assistant', pickNextPromptReply('stay_quiet'));
      setCompanionBranchId('stay_quiet');
      setIsQuietMode(true);
      return;
    }

    const replyText = pickNextPromptReply(option.id);
    streamCompanionReply(replyText, {
      onDone: () => setCompanionBranchId(option.id),
    });
  };

  const handleSwapGrounding = () => {
    appendCompanionMessage('user', 'Try a different grounding');
    setCompanionSignal({ id: Date.now(), userText: 'Try a different grounding' });
    launchRandomGrounding(true);
  };

  const handleAdvanceGrounding = () => {
    if (!activeGroundingId) return;
    const technique = GROUNDING_TECHNIQUES.find((t) => t.id === activeGroundingId);
    if (!technique) return;
    const currentStep = technique.steps[groundingStepIdx];
    if (!currentStep) return;

    appendCompanionMessage('user', currentStep.doneLabel.replace(/\s*[→✓]$/, ''));
    setCompanionSignal({ id: Date.now(), userText: currentStep.doneLabel });

    const nextIdx = groundingStepIdx + 1;
    if (nextIdx < technique.steps.length) {
      streamCompanionReply(technique.steps[nextIdx].prompt, {
        thinkMs: 850,
        onDone: () => setGroundingStepIdx(nextIdx),
      });
    } else {
      streamCompanionReply(technique.outro, {
        thinkMs: 1050,
        onDone: () => {
          setActiveGroundingId(null);
          setGroundingStepIdx(0);
          setCompanionBranchId('grounding_done');
        },
      });
    }
  };

  const handleResetCompanionChat = () => {
    if (companionResetTimerRef.current) {
      window.clearTimeout(companionResetTimerRef.current);
      companionResetTimerRef.current = null;
    }
    cancelCompanionStream();
    companionInitRef.current = false;
    companionTopicRef.current = null;
    contextTalkDrawsRef.current = 0;
    setCompanionMessages([]);
    setCompanionBranchId(null);
    setActiveGroundingId(null);
    setGroundingStepIdx(0);
    setInlineBreathActive(false);
    setInlineBreathElapsed(0);
    setIsQuietMode(false);
    setCompanionResetNonce((prev) => prev + 1);
    companionResetTimerRef.current = window.setTimeout(() => {
      companionResetTimerRef.current = null;
      initCompanionIfNeeded();
    }, 0);
  };

  // Compute breathing phase & visuals
  let breathPhase: BreathPhase = 'ready';
  let breathPhaseLabel = 'Ready';
  let breathStepCount = 4;
  let breathCircleClass = 'breath-ready';
  let breathAuraClass = 'bg-teal-400/10 blur-md scale-95 opacity-30';

  if (breathRunning) {
    const elapsed = 60 - breathSeconds;
    const cyclePos = elapsed % 12;
    const phaseIndex = Math.floor(cyclePos / 4);
    breathStepCount = 4 - (cyclePos % 4);
    if (phaseIndex === 0) {
      breathPhase = 'inhale';
      breathPhaseLabel = 'Breathe In';
      breathCircleClass = 'breath-inhale';
      breathAuraClass = 'bg-teal-400/25 blur-lg scale-150 opacity-85';
    } else if (phaseIndex === 1) {
      breathPhase = 'hold';
      breathPhaseLabel = 'Hold';
      breathCircleClass = 'breath-hold';
      breathAuraClass = 'bg-teal-300/30 blur-lg scale-150 opacity-95';
    } else {
      breathPhase = 'exhale';
      breathPhaseLabel = 'Breathe Out';
      breathCircleClass = 'breath-exhale';
      breathAuraClass = 'bg-teal-400/10 blur-md scale-75 opacity-25';
    }
  }

  // Compute inline 4-4-4 breathing phase for Sit With Me
  let inlineBreathPhase: BreathPhase = 'inhale';
  let inlineBreathCount = 4;
  if (inlineBreathActive) {
    const inlineCyclePos = inlineBreathElapsed % 12;
    const inlinePhaseIndex = Math.floor(inlineCyclePos / 4);
    inlineBreathCount = 4 - (inlineCyclePos % 4);
    if (inlinePhaseIndex === 0) inlineBreathPhase = 'inhale';
    else if (inlinePhaseIndex === 1) inlineBreathPhase = 'hold';
    else inlineBreathPhase = 'exhale';
  }

  const activeCompanionChoices =
    companionBranchId && COMPANION_NEXT_MOVES[companionBranchId]
      ? COMPANION_NEXT_MOVES[companionBranchId]!
      : COMPANION_START_CHOICES;

  const activeGroundingTechnique = activeGroundingId
    ? GROUNDING_TECHNIQUES.find((t) => t.id === activeGroundingId) || null
    : null;

  // Format 15-min hold countdown
  const holdTotalSec = Math.ceil(holdRemainingMs / 1000);
  const holdMins = Math.floor(holdTotalSec / 60);
  const holdSecs = holdTotalSec % 60;
  const formattedHoldTime = `${String(holdMins).padStart(2, '0')}:${String(holdSecs).padStart(2, '0')}`;
  const holdProgressPct = Math.max(0, Math.min(100, (holdRemainingMs / HOLD_TOTAL_MS) * 100));
  const isHoldComplete = !!openSession && holdRemainingMs <= 0;

  const currentRealityChecks = REALITY_CHECKS[triggerKey] || REALITY_CHECKS.fuckits;
  const currentRealityText = currentRealityChecks[realityIdx % currentRealityChecks.length];
  const currentHoldDistraction = HOLD_DISTRACTIONS[holdDistractionIdx % HOLD_DISTRACTIONS.length];
  const currentDrinkingContent = DRINKING_LANE_CONTENT[drinkingLane] || DRINKING_LANE_CONTENT.stop_here;
  const currentDrinkingTake =
    currentDrinkingContent.takes[drinkingTakeIdx % currentDrinkingContent.takes.length];

  const isSanctuaryHome = mainView === 'circuit' && circuitSubView === 'status-gate';
  const isIn15MinHold = mainView === 'circuit' && circuitSubView === '15min-hold';
  const expiredDiffMin = openSession
    ? Math.max(1, Math.round((Date.now() - openSession.startedAt) / 60000))
    : 1;

  return (
    <div className="min-h-screen bg-midnight text-slate-100 relative overflow-x-hidden">
      {showArrival && (
        <ArrivalOverlay
          onDismiss={() => setShowArrival(false)}
          onOpenSupport={() => setShowSupportDrawer(true)}
        />
      )}

      <NightDesertBackdrop
        isQuietMode={isQuietMode}
        isSanctuaryHome={isSanctuaryHome}
        isCompanionView={mainView === 'companion'}
        onExitQuietMode={() => {
          setIsQuietMode(false);
          setBotFlyInNonce((prev) => prev + 1);
        }}
        onOpenSupport={() => setShowSupportDrawer(true)}
      />

      <div
        id="app-shell"
        ref={shellRef}
        aria-hidden={showArrival}
        className={`min-h-screen flex flex-col max-w-md mx-auto px-5 py-4 relative z-10 transition-all duration-[1300ms] ease-in-out ${
          isQuietMode || showArrival
            ? 'opacity-0 scale-[0.985] pointer-events-none select-none'
            : 'opacity-100 scale-100'
        }`}
      >
          {isSanctuaryHome ? (
            <header className="flex items-center justify-between gap-3 py-1">
              <button
                type="button"
                onClick={resetToFirstQuestion}
                className="text-base font-medium tracking-tight text-slate-200/90 hover:text-teal-200 transition cursor-pointer whitespace-nowrap"
              >
                Steady
              </button>
              <div className="flex items-center gap-3 shrink-0">
                <span
                  id="header-win-badge"
                  className="text-xs text-slate-400/90 tabular-nums whitespace-nowrap"
                >
                  {winCount} win{winCount === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSupportDrawer(true)}
                  className="px-2.5 py-1 rounded-full bg-slate-900/50 hover:bg-slate-800/70 backdrop-blur-md border border-stone-600/45 text-[11px] font-medium text-stone-300 hover:text-teal-200 transition cursor-pointer whitespace-nowrap"
                >
                  Support
                </button>
              </div>
            </header>
          ) : (
            <header className="flex items-center justify-between gap-2 px-3.5 py-2.5 mb-3 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-slate-800/75">
              <button
                type="button"
                onClick={resetToFirstQuestion}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-teal-200 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <span aria-hidden="true">&larr;</span>
                <span>Steady</span>
              </button>
              <nav className="flex items-center gap-3.5 text-xs font-medium">
                <button
                  id="nav-companion"
                  type="button"
                  onClick={() => switchMainView('companion')}
                  className={`transition cursor-pointer whitespace-nowrap ${
                    mainView === 'companion'
                      ? 'text-teal-300'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Sit With Me
                </button>
                <button
                  id="nav-anchor"
                  type="button"
                  onClick={() => switchMainView('anchor')}
                  className={`transition cursor-pointer whitespace-nowrap ${
                    mainView === 'anchor'
                      ? 'text-teal-300'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  My Anchor
                </button>
              </nav>
              <button
                type="button"
                onClick={() => setShowSupportDrawer(true)}
                className="px-2.5 py-1 rounded-full bg-slate-900/65 hover:bg-slate-800/80 border border-stone-600/45 text-[11px] font-medium text-stone-300 hover:text-teal-200 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                Support
              </button>
            </header>
          )}

          {!isSanctuaryHome && (
            <SteadyBot
              shellRef={shellRef}
              breathCircleRef={breathCircleRef}
              companionStageRef={companionStageRef}
              isBreathingActive={mainView === 'companion' ? inlineBreathActive : breathRunning}
              breathPhase={mainView === 'companion' ? inlineBreathPhase : breathPhase}
              isInCompanionView={mainView === 'companion'}
              isIn15MinHold={isIn15MinHold}
              holdDistraction={currentHoldDistraction}
              companionSignal={companionSignal}
              companionResetNonce={companionResetNonce}
              flyInNonce={botFlyInNonce}
              isFlyingOut={isBotFlyingOutToDesert}
              viewKey={`${mainView}-${circuitSubView}-${soberStep}-${drinkingStep}-${drinkingLane}`}
            />
          )}

          {/* CIRCUIT-BREAKER CONTAINER */}
          {mainView === 'circuit' && (
            <div id="view-circuit" className="flex-1 flex flex-col">
              {circuitSubView === 'status-gate' && (
                <section
                  id="view-status-gate"
                  className="pt-5 sm:pt-7 pb-6 flex flex-col items-center text-center space-y-5 max-w-[340px] mx-auto w-full"
                >
                  {openSession && isActivePact && (
                    <div
                      id="active-pact-resume-card"
                      className="w-full px-4 py-3 rounded-2xl bg-teal-950/60 backdrop-blur-md border border-teal-400/45 flex items-center justify-between gap-3 text-left"
                    >
                      <div>
                        <div className="text-[11px] font-semibold text-teal-300">
                          15-Minute Hold In Progress
                        </div>
                        <div
                          id="active-pact-resume-time"
                          className="text-sm font-mono font-semibold text-slate-100 tabular-nums"
                        >
                          {formattedHoldTime} left
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCircuitSubView('15min-hold')}
                        className="px-3.5 py-1.5 rounded-full bg-teal-400 text-slate-950 font-semibold text-xs hover:bg-teal-300 transition shrink-0 cursor-pointer"
                      >
                        Resume &rarr;
                      </button>
                    </div>
                  )}

                  {openSession && !isActivePact && (
                    <div
                      id="returning-session-card"
                      className="w-full p-4 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-teal-500/35 space-y-3 text-left"
                    >
                      <p id="returning-session-text" className="text-xs text-slate-200 leading-relaxed">
                        You started a 15-minute hold about {expiredDiffMin} minute(s) ago. How did it go?
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolveOpenSession('held')}
                          className="px-3 py-1.5 rounded-full bg-teal-400 text-slate-950 font-semibold text-xs hover:bg-teal-300 transition cursor-pointer"
                        >
                          Held steady — log win
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveOpenSession('slipped')}
                          className="px-3 py-1.5 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition cursor-pointer"
                        >
                          I drank — talk
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveOpenSession('still_going')}
                          className="px-3 py-1.5 rounded-full bg-amber-950/60 hover:bg-amber-900/50 border border-amber-500/35 text-amber-200 font-medium text-xs transition cursor-pointer"
                        >
                          Still going
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 px-2">
                    <h1 className="text-[26px] sm:text-[28px] font-semibold text-slate-100 tracking-tight leading-snug text-balance">
                      Have you had a drink yet?
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-400">
                      No judgment. One minute at a time.
                    </p>
                  </div>

                  <div className="w-full space-y-2.5">
                    <button
                      type="button"
                      onClick={() => handleSelectDrinkingStatus('sober')}
                      className="w-full py-3 px-5 rounded-full bg-slate-900/50 hover:bg-teal-950/60 active:scale-[0.985] backdrop-blur-md border border-teal-300/75 text-sm font-medium text-teal-100 shadow-[0_0_24px_rgba(94,234,212,0.18)] transition cursor-pointer"
                    >
                      Not yet — fighting a craving
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectDrinkingStatus('drinking')}
                      className="w-full py-3 px-5 rounded-full bg-slate-900/45 hover:bg-slate-800/65 active:scale-[0.985] backdrop-blur-md border border-slate-500/40 hover:border-amber-400/55 text-sm font-medium text-slate-100 transition cursor-pointer"
                    >
                      I’ve had a few
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectDrinkingStatus('keeping_going')}
                      className="w-full py-3 px-5 rounded-full bg-slate-900/45 hover:bg-slate-800/65 active:scale-[0.985] backdrop-blur-md border border-slate-500/40 hover:border-amber-400/55 text-sm font-medium text-slate-100 transition cursor-pointer"
                    >
                      Still drinking
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectDrinkingStatus('aftermath')}
                      className="w-full py-3 px-5 rounded-full bg-slate-900/45 hover:bg-slate-800/65 active:scale-[0.985] backdrop-blur-md border border-slate-500/40 hover:border-rose-400/55 text-sm font-medium text-slate-100 transition cursor-pointer"
                    >
                      Morning after
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1.5">
                    <button
                      type="button"
                      onClick={() => switchMainView('companion')}
                      className="px-3.5 py-1.5 rounded-full bg-slate-950/65 hover:bg-slate-900/80 active:scale-[0.98] border border-slate-500/45 hover:border-teal-300/60 text-xs font-medium text-slate-100 hover:text-teal-200 shadow-[0_2px_12px_rgba(2,6,14,0.45)] transition cursor-pointer whitespace-nowrap"
                    >
                      Sit with me
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQuietMode(true)}
                      className="px-3.5 py-1.5 rounded-full bg-slate-950/65 hover:bg-slate-900/80 active:scale-[0.98] border border-slate-500/45 hover:border-teal-300/60 text-xs font-medium text-slate-100 hover:text-teal-200 shadow-[0_2px_12px_rgba(2,6,14,0.45)] transition cursor-pointer whitespace-nowrap"
                    >
                      Outside view
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMainView('anchor')}
                      className="px-3.5 py-1.5 rounded-full bg-slate-950/65 hover:bg-slate-900/80 active:scale-[0.98] border border-slate-500/45 hover:border-teal-300/60 text-xs font-medium text-slate-100 hover:text-teal-200 shadow-[0_2px_12px_rgba(2,6,14,0.45)] transition cursor-pointer whitespace-nowrap"
                    >
                      My anchor
                    </button>
                  </div>
                </section>
              )}

              {/* Sober Craving Circuit-Breaker */}
              {circuitSubView === 'sober-flow' && (
                <section id="view-sober-flow" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={resetToFirstQuestion}
                      className="text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer"
                    >
                      &larr; Change starting answer
                    </button>
                    {soberStep > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          stopBreathTimer();
                          setSoberStep(1);
                        }}
                        className="text-xs text-slate-400 hover:text-teal-300 transition cursor-pointer"
                      >
                        Switch pull
                      </button>
                    )}
                  </div>

                  {soberStep === 1 && (
                    <div id="sober-step-1" className="space-y-3.5">
                      <div className="space-y-1">
                        <span className="text-xs uppercase tracking-wider text-teal-400 font-medium">
                          Step 1 &bull; Name the pull
                        </span>
                        <h2 className="text-xl font-bold text-slate-100">What’s pushing on you right now?</h2>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleSelectTrigger('fuckits')}
                          className="p-3.5 rounded-xl bg-slate-950/65 backdrop-blur-md hover:bg-cardhover border border-slate-800 text-left transition cursor-pointer"
                        >
                          <div className="text-sm font-semibold text-slate-100">
                            “Fuck it, I already ruined it / whatever”
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            All-or-nothing wave trying to take the wheel
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectTrigger('stress')}
                          className="p-3.5 rounded-xl bg-slate-950/65 backdrop-blur-md hover:bg-cardhover border border-slate-800 text-left transition cursor-pointer"
                        >
                          <div className="text-sm font-semibold text-slate-100">
                            Stress, anger, or feeling overwhelmed
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">Wanting the volume turned down fast</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectTrigger('lonely')}
                          className="p-3.5 rounded-xl bg-slate-950/65 backdrop-blur-md hover:bg-cardhover border border-slate-800 text-left transition cursor-pointer"
                        >
                          <div className="text-sm font-semibold text-slate-100">Lonely, restless, or wired</div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Quiet room, heavy thoughts, wanting company
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectTrigger('habit')}
                          className="p-3.5 rounded-xl bg-slate-950/65 backdrop-blur-md hover:bg-cardhover border border-slate-800 text-left transition cursor-pointer"
                        >
                          <div className="text-sm font-semibold text-slate-100">Routine / reward reflex</div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Automatics kicking in without a real reason
                          </div>
                        </button>
                      </div>
                    </div>
                  )}

                  {soberStep === 2 && (
                    <div id="sober-step-2" className="space-y-4">
                      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs uppercase tracking-wider text-teal-400 font-semibold">
                            Real talk
                          </span>
                          <button
                            type="button"
                            onClick={handleCycleRealityCheck}
                            className="text-xs text-teal-300 hover:underline cursor-pointer"
                          >
                            Another take
                          </button>
                        </div>
                        <p id="sober-reality-text" className="text-sm text-slate-200 leading-relaxed">
                          {currentRealityText}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/90 space-y-3 text-center">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs uppercase tracking-wider text-slate-400 font-medium">
                            60-Second Reset
                          </span>
                          <span id="breath-timer-display" className="text-xs font-mono font-semibold text-teal-300/90">
                            {breathSeconds}s left
                          </span>
                        </div>
                        <div className="relative flex items-center justify-center w-44 h-44 mx-auto my-2">
                          <div
                            id="breath-aura-visual"
                            className={`absolute w-32 h-32 rounded-full breath-aura pointer-events-none ${breathAuraClass}`}
                          />
                          <div
                            id="breath-circle-visual"
                            ref={breathCircleRef}
                            className={`relative w-32 h-32 rounded-full border-2 breath-orb ${breathCircleClass} flex flex-col items-center justify-center px-3 text-center z-10`}
                          >
                            <div
                              id="breath-phase-label"
                              className="text-sm font-bold tracking-wide text-teal-200 leading-tight"
                            >
                              {breathPhaseLabel}
                            </div>
                            <div
                              id="breath-step-count"
                              className="text-2xl font-mono font-black text-slate-100 mt-1"
                            >
                              {breathStepCount}s
                            </div>
                          </div>
                        </div>
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            id="breath-toggle-btn"
                            onClick={() => {
                              if (breathRunning) {
                                stopBreathTimer();
                              } else {
                                setBreathSeconds(60);
                                setBreathRunning(true);
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-teal-400 text-slate-950 font-semibold text-xs hover:bg-teal-300 transition cursor-pointer"
                          >
                            {breathRunning ? 'Pause breath' : 'Start 60s breath'}
                          </button>
                          <button
                            type="button"
                            onClick={handleSkipToStep3}
                            className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs hover:bg-slate-700 transition cursor-pointer"
                          >
                            Next &rarr;
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {soberStep === 3 && (
                    <div id="sober-step-3" className="space-y-4">
                      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="text-xs uppercase tracking-wider text-teal-400 font-semibold">
                          Pick one tiny move
                        </div>
                        <p id="sober-action-text" className="text-sm text-slate-200 leading-relaxed">
                          {TRIGGER_ACTIONS[triggerKey] || TRIGGER_ACTIONS.fuckits}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5">
                        <button
                          type="button"
                          onClick={handleCompleteSoberWin}
                          className="w-full py-3.5 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-sm transition cursor-pointer"
                        >
                          I’m holding steady — log win
                        </button>
                        <button
                          type="button"
                          onClick={handleStart15MinPact}
                          className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition cursor-pointer"
                        >
                          Still shaky — give me 15 minutes &amp; I’ll check back in
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* LIVE 15-MINUTE HOLD SCREEN */}
              {circuitSubView === '15min-hold' && (
                <section id="view-15min-hold" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={resetToFirstQuestion}
                      className="text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer"
                    >
                      &larr; Home (keeps running)
                    </button>
                    <span className="text-[11px] uppercase tracking-wider text-teal-400 font-semibold">
                      15-Minute Hold Active
                    </span>
                  </div>

                  <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-teal-500/40 text-center space-y-3 shadow-[0_0_30px_rgba(20,184,166,0.15)]">
                    <div
                      id="hold-status-pill"
                      className={
                        isHoldComplete
                          ? 'inline-block px-3 py-1 rounded-full bg-teal-400 text-slate-950 text-[11px] font-bold'
                          : 'inline-block px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-[11px] font-semibold text-teal-300'
                      }
                    >
                      {isHoldComplete ? '15 Minutes Complete!' : 'Holding the line together'}
                    </div>
                    <div
                      id="hold-countdown-display"
                      className="text-5xl font-mono font-black tracking-tight text-slate-100 py-1"
                    >
                      {formattedHoldTime}
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        id="hold-progress-bar"
                        className="h-full bg-teal-400 transition-all duration-1000"
                        style={{ width: `${holdProgressPct}%` }}
                      />
                    </div>
                    <p id="hold-encouragement-sub" className="text-xs text-slate-400 leading-relaxed">
                      {isHoldComplete
                        ? 'You made it all the way through the 15-minute hold. How is the wave feeling now?'
                        : 'Cravings peak and fade like waves. You don’t have to decide forever—just ride out these 15 minutes.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-wider text-teal-400 font-semibold">
                        30-Second Reset Idea
                      </span>
                      <button
                        type="button"
                        onClick={() => setHoldDistractionIdx((prev) => (prev + 1) % HOLD_DISTRACTIONS.length)}
                        className="text-xs font-medium text-teal-300 hover:text-teal-200 underline transition cursor-pointer"
                      >
                        Give me another &rarr;
                      </button>
                    </div>
                    <p id="hold-distraction-text" className="text-sm font-medium text-slate-100 leading-relaxed">
                      {currentHoldDistraction.text}
                    </p>
                  </div>

                  {anchorText && (
                    <div
                      id="hold-anchor-card"
                      className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/90 space-y-1"
                    >
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                        Remember Your Anchor
                      </div>
                      <p
                        id="hold-anchor-text"
                        className="text-xs text-slate-300 leading-relaxed whitespace-pre-line"
                      >
                        {anchorText}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleComplete15MinHoldWin}
                      className="w-full py-3.5 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-sm transition shadow-lg cursor-pointer"
                    >
                      The wave passed — log win
                    </button>
                    <button
                      type="button"
                      onClick={handleTalkDuring15MinHold}
                      className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition cursor-pointer"
                    >
                      Still heavy — let’s talk in Sit With Me
                    </button>
                  </div>
                </section>
              )}

              {/* Already Drinking / "I've had a few" Calm Multi-Lane Check-In */}
              {circuitSubView === 'drinking-flow' && (
                <section id="view-drinking-flow" className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={resetToFirstQuestion}
                      className="text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer"
                    >
                      &larr; Change starting answer
                    </button>
                    {drinkingStep === 2 && (
                      <button
                        type="button"
                        onClick={() => setDrinkingStep(1)}
                        className="text-xs text-slate-400 hover:text-amber-300 transition cursor-pointer"
                      >
                        Switch check-in
                      </button>
                    )}
                  </div>

                  {drinkingStep === 1 && (
                    <div id="drinking-step-1" className="space-y-3.5">
                      <div className="space-y-1">
                        <span className="text-xs uppercase tracking-wider text-amber-300/90 font-medium">
                          No shame &bull; Checking in
                        </span>
                        <h2 className="text-xl font-bold text-slate-100 leading-snug">
                          You paused to check in. Where’s your head right now?
                        </h2>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5">
                        {DRINKING_LANE_CHOICES.map((choice) => (
                          <button
                            key={choice.key}
                            type="button"
                            onClick={() => handleSelectDrinkingLane(choice.key)}
                            className="p-3.5 rounded-2xl bg-slate-950/65 backdrop-blur-md hover:bg-cardhover active:scale-[0.99] border border-slate-800/90 hover:border-amber-400/45 text-left transition cursor-pointer"
                          >
                            <div className="text-sm font-semibold text-slate-100">{choice.title}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{choice.sub}</div>
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center justify-center gap-3 pt-1 text-xs text-slate-400">
                        <button
                          type="button"
                          onClick={handleSitWithMeFromDrinking}
                          className="underline underline-offset-4 decoration-slate-600 hover:text-teal-200 hover:decoration-teal-400/70 transition cursor-pointer"
                        >
                          Just sit with me
                        </button>
                        <span aria-hidden="true" className="text-slate-600">&middot;</span>
                        <button
                          type="button"
                          onClick={() => setIsQuietMode(true)}
                          className="underline underline-offset-4 decoration-slate-600 hover:text-teal-200 hover:decoration-teal-400/70 transition cursor-pointer"
                        >
                          Quiet desert view
                        </button>
                      </div>
                    </div>
                  )}

                  {drinkingStep === 2 && (
                    <div id="drinking-step-2" className="space-y-4">
                      <div className="p-4 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-amber-500/35 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            id="drinking-flow-tag"
                            className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold"
                          >
                            {currentDrinkingContent.tag}
                          </span>
                          <button
                            type="button"
                            onClick={handleCycleDrinkingTake}
                            className="text-xs text-amber-200/90 hover:text-amber-100 hover:underline transition cursor-pointer shrink-0"
                          >
                            Another take
                          </button>
                        </div>
                        <h2
                          id="drinking-flow-title"
                          className="text-lg font-bold text-slate-100 leading-snug"
                        >
                          {currentDrinkingContent.title}
                        </h2>
                        <p
                          id="drinking-flow-body"
                          className="text-sm text-slate-300 leading-relaxed"
                        >
                          {currentDrinkingTake}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold px-1">
                          Tiny grounding moves (tap any that help)
                        </div>
                        {currentDrinkingContent.checks.map((labelText, idx) => (
                          <label
                            key={labelText}
                            className={`flex items-center gap-3 p-3 rounded-xl backdrop-blur-md border transition cursor-pointer ${
                              drinkingChecks[idx]
                                ? 'bg-amber-950/25 border-amber-400/40'
                                : 'bg-slate-950/65 border-slate-800/90 hover:border-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={drinkingChecks[idx]}
                              onChange={(e) => {
                                const next: [boolean, boolean, boolean] = [...drinkingChecks] as [
                                  boolean,
                                  boolean,
                                  boolean,
                                ];
                                next[idx] = e.target.checked;
                                setDrinkingChecks(next);
                              }}
                              className="w-4 h-4 rounded accent-amber-400 cursor-pointer shrink-0"
                            />
                            <span
                              className={`text-xs sm:text-sm leading-snug ${
                                drinkingChecks[idx] ? 'text-amber-100/90 line-through decoration-amber-400/60' : 'text-slate-200'
                              }`}
                            >
                              {labelText}
                            </span>
                          </label>
                        ))}
                      </div>

                      <div className="space-y-2.5 pt-0.5">
                        <button
                          type="button"
                          onClick={handleLogStoppedSpiral}
                          className="w-full py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition cursor-pointer"
                        >
                          I’m calling it here — log win
                        </button>
                        <button
                          type="button"
                          onClick={handleStart15MinPact}
                          className="w-full py-3 px-4 rounded-xl bg-slate-900/80 hover:bg-slate-800/90 backdrop-blur-md border border-teal-500/40 text-teal-200 font-semibold text-xs transition cursor-pointer"
                        >
                          Hold for 15 minutes before deciding
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={handleSitWithMeFromDrinking}
                            className="py-2.5 px-3 rounded-xl bg-slate-900/75 hover:bg-slate-800/85 border border-slate-700/80 text-slate-200 font-medium text-xs transition cursor-pointer"
                          >
                            Sit with me
                          </button>
                          <button
                            type="button"
                            onClick={handleMarkKeepingGoing}
                            className="py-2.5 px-3 rounded-xl bg-slate-900/65 hover:bg-slate-800/80 border border-slate-800 text-slate-400 hover:text-slate-200 font-medium text-xs transition cursor-pointer"
                          >
                            Still going for now
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* WIN CELEBRATION SCREEN */}
              {circuitSubView === 'win-celebration' && (
                <section id="view-win-celebration" className="space-y-4">
                  <div className="p-6 rounded-2xl bg-gradient-to-br from-teal-950/80 via-slate-900 to-slate-900 border border-teal-500/40 text-center space-y-3 shadow-xl">
                    <div className="w-16 h-16 mx-auto rounded-full bg-teal-500/20 border border-teal-400/50 flex items-center justify-center text-teal-300 text-2xl shadow-[0_0_30px_rgba(20,184,166,0.35)]">
                      ✨
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs uppercase tracking-widest text-teal-400 font-bold">
                        Massive Victory
                      </span>
                      <h2
                        id="win-celebration-title"
                        className="text-2xl font-black text-slate-100 tracking-tight"
                      >
                        {winCopy.title}
                      </h2>
                      <p id="win-celebration-sub" className="text-sm text-teal-200/90 leading-relaxed px-2">
                        {winCopy.sub}
                      </p>
                    </div>
                    <div className="pt-2 p-3 rounded-xl bg-slate-950/60 border border-teal-500/20 text-xs text-slate-300 italic">
                      “You didn’t just avoid a worse morning—you proved to your brain that you can break the
                      chain.”
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={resetToFirstQuestion}
                      className="w-full py-3.5 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-sm transition shadow-lg cursor-pointer"
                    >
                      Back to Home &amp; Keep Going
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMainView('anchor')}
                      className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition cursor-pointer"
                    >
                      View My Anchor &amp; History
                    </button>
                  </div>
                </section>
              )}

              {/* Aftermath / Morning After */}
              {circuitSubView === 'aftermath-flow' && (
                <section id="view-aftermath-flow" className="space-y-4">
                  <button
                    type="button"
                    onClick={resetToFirstQuestion}
                    className="text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer"
                  >
                    &larr; Change starting answer
                  </button>

                  <div className="p-4 rounded-2xl bg-rose-950/25 border border-rose-500/30 space-y-2">
                    <span className="text-xs uppercase tracking-wider text-rose-300 font-semibold">
                      Next-step care
                    </span>
                    <h2 className="text-xl font-bold text-slate-100">
                      You don’t have to fix your whole life today.
                    </h2>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Hangxiety and shame make your brain scream that drinking more is the only fix. It’s a
                      trap—your nervous system just needs water, food, and time.
                    </p>
                  </div>

                  <div className="space-y-2 text-sm text-slate-200">
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      1. Sip water or electrolytes slowly—don’t chug if your stomach is turning.
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      2. Hold off on big apologies or heavy texts until your head clears.
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      3. Just get through the next hour without grabbing more.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => switchMainView('companion')}
                    className="w-full py-3.5 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-sm transition cursor-pointer"
                  >
                    Talk through the anxiety with me
                  </button>
                </section>
              )}

              {/* Standby / Check-Back-Soon Acknowledgment */}
              {circuitSubView === 'standby-flow' && (
                <section id="view-standby-flow" className="space-y-4">
                  <div className="p-5 rounded-2xl bg-slate-900 border border-teal-500/35 space-y-2.5">
                    <span id="standby-tag" className="text-xs uppercase tracking-wider text-teal-400 font-semibold">
                      No rush &bull; I’m right here
                    </span>
                    <h2 id="standby-title" className="text-xl font-bold text-slate-100 leading-snug">
                      {standbyCopy.title}
                    </h2>
                    <p id="standby-body" className="text-sm text-slate-300 leading-relaxed">
                      {standbyCopy.body}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={() => switchMainView('companion')}
                      className="w-full py-3.5 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-sm transition cursor-pointer"
                    >
                      Sit with me &amp; chat for a minute
                    </button>
                    <button
                      type="button"
                      onClick={resetToFirstQuestion}
                      className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition cursor-pointer"
                    >
                      Back to home
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* SIT WITH ME COMPANION */}
          {mainView === 'companion' && (
            <CompanionView
              stageRef={companionStageRef}
              messages={companionMessages}
              isTyping={isCompanionTyping}
              streamingMessageId={streamingMessageId}
              choices={activeCompanionChoices}
              isShowingStartChoices={companionBranchId === null}
              activeGroundingTechnique={activeGroundingTechnique}
              groundingStepIdx={groundingStepIdx}
              inlineBreathActive={inlineBreathActive}
              inlineBreathPhase={inlineBreathPhase}
              inlineBreathCount={inlineBreathCount}
              onSelectChoice={handleSelectCompanionChoice}
              onAdvanceGrounding={handleAdvanceGrounding}
              onSwapGrounding={handleSwapGrounding}
              onStopInlineBreath={() => {
                setInlineBreathActive(false);
                setInlineBreathElapsed(0);
              }}
              onShowStartChoices={() => {
                cancelCompanionStream();
                setActiveGroundingId(null);
                setGroundingStepIdx(0);
                setCompanionBranchId(null);
              }}
              onEnterQuietMode={() => {
                cancelCompanionStream();
                setInlineBreathActive(false);
                setInlineBreathElapsed(0);
                if (desertEnterTimerRef.current) {
                  window.clearTimeout(desertEnterTimerRef.current);
                }
                setIsBotFlyingOutToDesert(true);
                desertEnterTimerRef.current = window.setTimeout(() => {
                  desertEnterTimerRef.current = null;
                  setIsBotFlyingOutToDesert(false);
                  setIsQuietMode(true);
                }, 260);
              }}
              onResetChat={handleResetCompanionChat}
            />
          )}

          {/* MY ANCHOR */}
          {mainView === 'anchor' && (
            <AnchorView savedAnchor={anchorText} history={history} onSaveAnchor={handleSaveAnchor} />
          )}

          {/* Subtle low-contrast footer line on main screen */}
          {isSanctuaryHome && (
            <footer className="mt-auto pt-4 pb-1 text-center">
              <p className="text-[11px] text-stone-400/75 leading-relaxed">
                Self-help grounding tool &middot; Not medical advice &middot; Need help?{' '}
                <button
                  type="button"
                  onClick={() => setShowSupportDrawer(true)}
                  className="underline underline-offset-2 decoration-stone-500/70 text-stone-300/90 hover:text-teal-200 hover:decoration-teal-400/70 transition cursor-pointer"
                >
                  Tap Support
                </button>
              </p>
            </footer>
          )}
        </div>

      {/* PERSISTENT SUPPORT & SAFETY DRAWER (non-blocking; opened via Support button or footer) */}
      <SupportDrawer isOpen={showSupportDrawer} onClose={() => setShowSupportDrawer(false)} />

      {/* TOAST MESSAGE */}
      {toastMessage && (
        <div
          id="toast-banner"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[90%] px-4 py-3 rounded-2xl bg-slate-900 border border-teal-400/50 text-xs text-slate-100 shadow-xl text-center"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
